from opencc import OpenCC
import json, gzip, re, collections


import sys
from pathlib import Path

out = Path(sys.argv[1])
M = json.load(gzip.open(out / "phonetic.json.gz"))

P = {
    chr(int(a, 16)): b
    for a, b in re.findall(
        r"U\+([A-F0-9]+): ([^ ]+)", open("pinyin.txt", encoding="utf8").read()
    )
}
j = {
    s[0]
    for l in open("nine/jieba.txt", encoding="utf8")
    if len(s := l.split()) == 3 and s[2].startswith("nr")
}
h = {l.split()[0] for l in open("nine/thu.txt", encoding="utf8") if l.strip()}
book = "\n".join(
    r["content"]
    for f in [
        "jinshu",
        "shiji",
        "hanshu",
        "houhanshu",
        "sanguozhi",
        "mengzi",
        "lunyu",
        "xiaojing",
        "gongyang",
        "guliang",
        "zhongyong",
        "daxue",
    ]
    for r in json.load(open(f + ".json", encoding="utf8"))
)
L = {x[0] for a in M["lex"].values() for x in a if len(x) == 2}
z = collections.Counter()
families = collections.Counter(n[0] for n in h | j if len(n) >= 2)
titles = "王帝公侯君伯氏主相子师尹后"
titleset = set(re.findall("[一-龥]{2,3}(?=曰|云|言|问|对曰|字[一-龥]{1,2}，)", book))
for s in re.findall("[一-龥]+", book):
    for k in range(2, 5):
        for i in range(len(s) - k + 1):
            n = s[i : i + k]
            if (
                n in j
                or n in h
                or n in L
                or (
                    n[-1] in "王帝公侯君伯氏主相子师尹后"
                    and (k == 2 or families[n[0]] >= 10)
                )
                or k == 2
                and families[n[0]] >= 20
            ):
                z[n] += 1
V = {
    n: [int(n in L), int(n in j), int(n in h), z[n]]
    for n in sorted(h | L | set(z))
    if 2 <= len(n) <= 4
    and (
        n in h
        or n in L
        or n in j
        or n in titleset
        or (n[-1] in titles and len(n) == 2)
        or z[n] >= 2
    )
    and all(c in P for c in n)
}


# Mine additional independent name and courtesy-name pairs, including
# those without a given name entry in either Chinese or Tangut dictionaries.
bio = collections.Counter()
extra = "\n".join(
    r["content"]
    for f in [
        "beiqishu",
        "beishi",
        "chenshu",
        "liangshu",
        "nanqishu",
        "nanshi",
        "songshu",
        "suishu",
        "weishu",
        "zhoushu",
    ]
    for r in json.load(open(f + ".json", encoding="utf8"))
)
for m in re.finditer(
    r"(?:^|[。！？\n])([一-龥]{2,3})，?字([一-龥]{1,3})[，。]", book + "\n" + extra
):
    name, style = m.groups()
    if families[name[0]] >= 5:
        bio.update([name, style])
for n in re.findall(
    r"(?:^|[。！？\n])([一-龥]{2,3})(?=曰|问曰|对曰)", book + "\n" + extra
):
    if families[n[0]] >= 5:
        bio[n] += 1
for n in bio:
    if 2 <= len(n) <= 4 and all(c in P for c in n):
        V.setdefault(n, [int(n in L), int(n in j), int(n in h), 0])
import math, unicodedata, functools, numpy as np

cc = OpenCC("t2s").convert
D = json.load(gzip.open("../../lib/tangutdata.json.gz"))
gy = json.load(open("nine/gy.json", encoding="utf8"))


def norm(x):
    return "".join(c for c in unicodedata.normalize("NFD", x) if c.isalpha())


P = {
    chr(int(a, 16)): [norm(t) for t in b.split(",")][:3]
    for a, b in re.findall(
        r"U\+([A-F0-9]+): ([^ ]+)", open("pinyin.txt", encoding="utf8").read()
    )
}
G = {r[0]: norm(r[3] or "") for r in D["chars"]}
H = {r[0]: cc(r[1]) for r in D["chars"]}
C = sorted(set("".join(V)))
ix = {c: i for i, c in enumerate(C)}


def split(s):
    i = re.search("[aeiouəɨɛɔæ]", s)
    j = i.start() if i else len(s)
    return s[:j], s[j:]


def index():
    d = collections.defaultdict(list)
    for j, c in enumerate(C):
        for i, p in enumerate(P[c]):
            d["p" + p].append((j, 1 / (1 + 0.25 * i)))
        for b in gy.get(c, []):
            for i in [0, 1, 3]:
                d[str(i) + b[i]].append((j, 1))
    return {
        k: (np.array([j for j, w in v]), np.array([w for j, w in v]))
        for k, v in d.items()
    }


ind = index()
# Smooth missing syllables by learning onset and final correspondences.
joint = collections.defaultdict(collections.Counter)
from collections import defaultdict

ablate = "--unseen" in sys.argv
hidden_glyphs = (
    {
        c
        for r in json.load(open(out / "masked-names.json"))
        for c in r["t"][r["i"] : r["i"] + r["k"]]
    }
    if ablate
    else set()
)
# Reconstruct sound-only evidence from other glyphs, excluding target glyphs.
neighbors = defaultdict(collections.Counter)
for g, row in M["glyph"].items():
    if g in hidden_glyphs:
        continue
    for c in row[4]:
        for phone in P.get(c, [])[:1]:
            neighbors[row[0]][phone] += 1
    if not row[0]:
        continue
    for phone, weight in neighbors[row[0]].items() if ablate else row[3].items():
        for part, (a, b) in enumerate(zip(split(row[0]), split(phone))):
            joint[part, a][b] += weight


def interpolate(sound):
    a, b = split(sound)
    u, v = joint[0, a], joint[1, b]
    if not u or not v:
        return {}
    return {
        x + y: 0.65 * math.sqrt(m * n / (max(u.values()) * max(v.values())))
        for x, m in u.most_common(3)
        for y, n in v.most_common(3)
    }


@functools.lru_cache(None)
def top(g):
    row = M["glyph"].get(g, ["", 0, 0, {}, ""])
    exact = set(row[4])
    zh = set(re.findall("[一-龥]", H.get(g, "")))
    direct = row[3]
    if g in hidden_glyphs:
        exact = set()
        zh = set()
        direct = {}
    score = np.zeros(len(C))
    guesses = {}
    if row[0] and not direct:
        guesses = interpolate(row[0])
        adjacent = neighbors[row[0]]
        for p, n in adjacent.items():
            guesses[p] = max(guesses.get(p, 0), 0.9 * n / max(adjacent.values()))
    for p, w in (guesses | direct).items():
        if "p" + p in ind:
            ids, ws = ind["p" + p]
            score[ids] = np.maximum(score[ids], ws * w)
    score = 2.5 * np.log1p(10 * score)
    for k in [0, 1, 3]:
        sub = np.zeros(len(C))
        for c in exact:
            for b in gy.get(c, [])[:1]:
                key = str(k) + b[k]
                if key in ind:
                    sub[ind[key][0]] = 1 if k != 3 else 0.5
        score += sub
    for c in zh:
        if c in ix:
            score[ix[c]] += 3.1 + 1.5 * (c in exact)
    ids = np.argpartition(-score, 96)[:96]
    return {C[i]: round(float(score[i]), 2) for i in ids if score[i] >= 2.6}


bank = {}
for k in [2, 3, 4]:
    ns = [n for n in V if len(n) == k]
    mat = None
    bias = np.array(
        [
            1.2 * l
            + 2.0 * j
            + 3.7 * h
            + 0.8 * math.log1p(min(f, 100))
            + 3.3 * (n in bio)
            + 1.0 * (n[-1] in titles)
            for n in ns
            for l, j, h, f in [V[n]]
        ]
    )
    bank[k] = ns, mat, bias
import struct


def dump():
    with gzip.open(out / ("unseen.gz" if ablate else "whole.gz"), "wb") as f:
        # Encode character-to-character evidence in sparse source rows.
        for g in G:
            s = top(g)
            if not s:
                continue
            f.write(struct.pack("<IB", ord(g), len(s)))
            for c, w in s.items():
                f.write(struct.pack("<HH", ord(c), round(w * 100)))
        f.write(bytes(5))
        for k, (ns, mat, bias) in bank.items():
            for n, b in zip(ns, bias):
                f.write(
                    struct.pack("<BH" + str(k) + "H", k, round(b * 100), *map(ord, n))
                )


dump()
