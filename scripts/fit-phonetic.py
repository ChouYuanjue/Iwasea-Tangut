"""Run in .resources/verbs. Inputs and evaluation protocol: docs/phonetic-readings.md."""

import json, gzip, re, csv, collections, unicodedata, math
from opencc import OpenCC

cc = OpenCC("t2s").convert
D = json.load(gzip.open("../../lib/tangutdata.json.gz"))
G = {r[0]: r[3] for r in D["chars"]}
H = {r[0]: cc(r[1]) for r in D["chars"]}
N = {r[0]: cc(re.split("[（(]", r[1])[0]) for r in D["compounds"] if "人名" in r[1]}
P = {
    chr(int(a, 16)): "".join(x for x in unicodedata.normalize("NFD", b) if x.isalpha())
    for a, b in re.findall(
        r"U\+([A-F0-9]+): ([^, ]+)", open("pinyin.txt", encoding="utf8").read()
    )
}
books = [
    r
    for f in ["jinshu", "shiji", "hanshu", "houhanshu", "sanguozhi"]
    for r in json.load(open(f + ".json", encoding="utf8"))
]
names = collections.Counter()
for r in books:
    t = r["content"]
    for m in re.finditer(
        r"(?:^|[。”！？\n])([一-龥]{2,3})[，]?字[一-龥]{1,3}[，。]", t
    ):
        names[m[1]] += 1
rows = [
    r
    for r in csv.DictReader(
        open("../lex2/tdo/segments.tsv", encoding="utf-8-sig"), delimiter="\t"
    )
    if r["category"] == "candidate" and r["shared8"] == "0"
]
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression
import hashlib
import argparse
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--fold", type=int, choices=(0, 1, 2), default=0)
parser.add_argument("--out", type=Path, default=Path("."))
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)

history = "\n".join(r["content"] for r in books)
fam = [
    "类林",
    "孙子兵法",
    "十二国史",
    "新集慈孝传",
    "孟子",
    "论语",
    "经史杂抄",
    "黄石公三略",
    "贞观政要",
    "德行集",
]
pairs = {
    x: n
    for x, n in N.items()
    if len(x) == len(n) and 2 <= len(n) <= 4 and all(c in P for c in n)
}
ordinary = {
    r[0]: cc(re.split("[（(；、，/]", r[1])[0])
    for r in D["compounds"]
    if not re.search("名|姓|音|国|國", r[1])
}


def norm(t):
    return "".join(x for x in unicodedata.normalize("NFD", t) if x.isalpha())


def examples():
    for r in rows:
        if r["family"] not in fam:
            continue
        t = r["tx"]
        z = cc(r["zh"])
        for i in range(len(t)):
            for k in [2, 3, 4]:
                g = t[i : i + k]
                if len(g) < k:
                    continue
                n = pairs.get(g) or ordinary.get(g)
                if n and len(n) >= 2 and n in z:
                    yield (t, i, k, n, int(g in pairs), r["family"])


ex = list(examples())
testnames = {
    n
    for t, i, k, n, y, f in ex
    if y and int(hashlib.md5(n.encode()).hexdigest(), 16) % 3 == args.fold
}
hidden = {x for x, n in pairs.items() if n in testnames}
from pathlib import Path

novel = (
    {r["text"] for r in json.load(open("novel.json", encoding="utf8"))}
    if Path("novel.json").exists()
    else set()
)
train = [
    r
    for r in ex
    if r[0] not in novel
    and r[3] not in testnames
    and not any(x in r[0] for x in hidden)
]
seen = {r[0] for r in train}
test = [r for r in ex if r[0] not in seen and (not r[4] or r[3] in testnames)]
T = {x: n for x, n in pairs.items() if x not in hidden}
freq = collections.Counter(g for x in T for g in x)


def feat(t, i, k):
    g = t[i : i + k]
    a = {
        "bias": 1,
        "length" + str(k): 1,
        "start": int(i == 0),
        "end": int(i + k == len(t)),
    }
    for j, c in enumerate(g):
        a["glyph" + str(j) + c] = 1
        a["sound" + str(j) + norm(G.get(c, ""))] = 1
        a["freq" + str(j)] = round(math.log1p(freq[c]), 4)
        a["loan" + str(j)] = int("【" in H.get(c, ""))
    for p, c in enumerate(
        [t[i - 1] if i else "", t[i + k : i + k + 1], t[i + k + 1 : i + k + 2]]
    ):
        a["ctx" + str(p) + c] = 1
    return a


# Learn boundaries using neighboring windows, not only dictionary words.
train = [
    r
    for r in train
    if r[4] or not re.search("氏|《|帝|侯|将军|太守|王|公|国|城|郡|县", r[3])
]
neg = set()
for t, i, k, n, y, f in train:
    if not y:
        continue
    for a in range(max(0, i - 2), min(i + k, len(t))):
        for b in (2, 3, 4):
            if a + b > len(t) or a + b <= i or t[a : a + b] in pairs:
                continue
            if abs(a - i) + abs(b - k) <= 2:
                neg.add((t, a, b, "", 0, f))
train.extend(sorted(neg))
v = DictVectorizer()
m = LogisticRegression(C=0.6, max_iter=500).fit(
    v.fit_transform([feat(*r[:3]) for r in train]), [r[4] for r in train]
)


def prob(r):
    return m.predict_proba(v.transform([feat(*r[:3])]))[0, 1]


phones = collections.defaultdict(collections.Counter)


def add(g, c, w):
    if c not in P or not G.get(g):
        return
    phones["@" + g][P[c]] += w
    phones[norm(G[g])][P[c]] += w


for x, n in T.items():
    for g, c in zip(x, n):
        add(g, c, 1)
for g, s in H.items():
    for c in re.findall("【([一-龥])】", s):
        add(g, c, 2)


def choices(g):
    a = phones["@" + g]
    b = phones[norm(G.get(g, ""))]
    rank = collections.Counter({y: v / (sum(b.values()) + 1) for y, v in b.items()})
    for y, v in a.items():
        rank[y] += v / (sum(a.values()) + 1)
    return dict(rank.most_common(6))


# Extract candidate strings independently of the Tangut reference translations.
att = collections.Counter(names)
for r in books:
    for z in re.findall(
        r"[。！？\n]([一-龥]{2,3})(?=曰|传曰|者，|字[一-龥]{1,2}，|少有|为[一-龥]{1,2}人也)",
        r["content"],
    ):
        att[z] += 1
    for z in re.findall(
        r"[。！？\n]([一-龥]{2,3})，(?:字|[一-龥]{2,5}人也)", r["content"]
    ):
        att[z] += 2


# Recurrent subjects and biographical headings.
def export():
    lex = collections.defaultdict(list)
    for n in sorted(set(N.values())):
        if n not in testnames and n in history and len(n) <= 4:
            att[n] += 2
    for z, f in att.items():
        if not all(c in P for c in z):
            continue
        lex[" ".join(P[c] for c in z)].append([z, min(f, 12)])
    # Index recurrent bigrams and longer phrases found adjacent to speech markers.
    counts = collections.Counter()
    for run in re.findall("[一-龥]{2,}", history):
        for i in range(len(run) - 1):
            if (
                run[i]
                in "之有而不为以于也其乃者曰且则故所是与无可在将已自从令当如至此日月年后前为上下中军"
            ):
                continue
            counts[run[i : i + 2]] += 1
    for n, f in counts.items():
        if (
            f < 2
            or n in att
            or not all(c in P for c in n)
            or n[-1]
            in "之有而不为以于也其乃者曰且则故所是与无可在将已自从令当如至此日月年后前为上下中"
        ):
            continue
        lex[" ".join(P[c] for c in n)].append([n, min(12, f), 1])
    data = dict(
        weight=dict(zip(v.get_feature_names_out(), m.coef_[0].round(6))),
        bias=float(m.intercept_[0]),
        lex=lex,
        glyph={
            g: [
                norm(G[g]),
                int("【" in H[g]),
                round(math.log1p(freq[g]), 4),
                choices(g),
                "".join(re.findall("【([一-龥])】", H[g])),
            ]
            for g in G
            if G[g]
        },
    )
    print("bank", len(att), len(lex))
    with gzip.open(args.out / "phonetic.json.gz", "wt", encoding="utf8") as fh:
        json.dump(data, fh, ensure_ascii=False)


export()

mask = []
for t, i, k, n, y, f in test:
    if not y:
        continue
    mask.append(
        dict(
            t=t,
            i=i,
            k=k,
            name=n,
            missing=any(
                "【" + c + "】" not in H.get(g, "") for g, c in zip(t[i : i + k], n)
            ),
        )
    )
json.dump(mask, open(args.out / "masked-names.json", "w"))
print(len(mask), len(train))
by_text = {}
for text, i, k, name, positive, _ in train:
    if positive:
        by_text.setdefault(text, []).append([i, k, name])
(args.out / "windows.json").write_text(json.dumps(by_text), encoding="utf8")

records = []
for f in [
    "lunyu",
    "mengzi",
    "daxue",
    "zhongyong",
    "xiaojing",
    "gongyang",
    "guliang",
    "shiji",
    "jinshu",
    "hanshu",
    "houhanshu",
    "sanguozhi",
]:
    for r in json.load(open(f + ".json", encoding="utf8")):
        for t in re.split("[\n]|(?<=。”)|(?<=？”)", r["content"]):
            if len(t) > 170:
                pieces = re.split("(?<=。)", t)
            else:
                pieces = [t]
            for z in pieces:
                if len(z) < 7 or len(z) > 180:
                    continue
                if f in [
                    "shiji",
                    "jinshu",
                    "hanshu",
                    "houhanshu",
                    "sanguozhi",
                ] and not re.search("曰|云|言|字.{1,3}，", z):
                    continue
                records.append([r["source"], z])
D = json.load(gzip.open("../../lib/tangutdata.json.gz"))
han = set(re.findall("[一-龥]", "".join(r[1] for r in D["compounds"] + D["chars"])))
fold = {g: cc(g) for g in han if cc(g) != g}
print(len(records), len(fold))
with gzip.open(args.out / "contexts.json.gz", "wt", encoding="utf8") as f:
    json.dump([fold, records], f, ensure_ascii=False)
