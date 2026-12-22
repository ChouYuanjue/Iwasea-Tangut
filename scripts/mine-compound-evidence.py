"""Extract weak 2x2 alignments from a local wjhuah/tdo docs/data directory.
Usage: python scripts/mine-compound-evidence.py path/to/docs/data output.tsv
       python scripts/mine-compound-evidence.py --forms path/to/docs/data forms.json
No example text or automatic translation is added to the application.
"""
import csv
import gzip
import json
import random
import re
import sys
from collections import defaultdict
from pathlib import Path


def grams(text, n):
    return {text[i:i + n] for i in range(len(text) - n + 1)}


# Merge related editions before counting cross-work support.
family = {
    '大方廣佛華嚴經': '大方广佛华严经', '月月樂詩': '月月乐诗',
    '孟子传': '孟子', '孟子章句': '孟子', '孝经传': '孝经', '孝经注': '孝经',
    '天盛革故鼎新律令名略': '天盛革故鼎新律令',
    '妙法蓮華經普門品': '法华', '添品妙法莲华经': '法华',
}
excluded = set(('文海宝韵 同音 同音文海宝韵合编 五音切韵 三才杂字 番汉合时掌中珠 '
                '课程作业 西夏文语法讲义 散见资料 （出处未识别） 西夏官阶封号表 '
                '天盛革故鼎新律令名略 圣立义海').split())
han = re.compile(r'[㐀-䶿一-鿿]')
tangut = re.compile(r'[\U00017000-\U000187ff\U00018d00-\U00018d7f]')


def examples(directory):
    for i in range(32):
        with gzip.open(directory / f'examples-{i:02x}.json.gz', 'rt', encoding='utf8') as f:
            yield from json.load(f).items()


def repeated_forms(rows):
    # Separate from collect(): even eligibility must not depend on translations.
    runs = re.compile(tangut.pattern + '+')
    pool, shared = {}, defaultdict(set)
    for _, row in rows:
        work = row['work']
        if work in excluded or work == '新集掌上碎金' or not row['location']:
            continue
        text = tuple(runs.findall(row['text']))
        if sum(map(len, text)) < 6:
            continue
        pool.setdefault(text, []).append(family.get(work, work))
        for run in text:
            for fragment in grams(run, 8):
                shared[fragment].add(text)
    for texts in shared.values():
        if len(texts) > 1:
            for text in texts:
                pool.pop(text, None)

    rng = random.Random(42)
    support = {'real': defaultdict(set), 'shuffled': defaultdict(set)}
    kept = 0
    for text, works in sorted(pool.items()):
        if len(works) != 1:
            continue
        kept += 1
        for run in text:
            chars = list(run)
            rng.shuffle(chars)
            for name, sequence in [('real', run), ('shuffled', ''.join(chars))]:
                for form in grams(sequence, 2):
                    support[name][form].add(works[0])
    print(f'{kept} segments')
    return {name: sorted(s for s, works in counts.items() if len(works) >= 2)
            for name, counts in support.items()}


def collect(directory):
    seen, shared, pool = set(), defaultdict(set), {}
    for key, row in examples(directory):
        tx = ''.join(tangut.findall(row['text']))
        for fragment in grams(tx, 8):
            shared[fragment].add(key)
        zh = next((r['text'] for r in row['translations'] if r['lang'] == 'zh'), '')
        size = len(han.findall(zh))
        work = row['work']
        if work in excluded or not row['location'] or tx in seen:
            continue
        if len(tx) < 6 or size < 4 or not 0.45 <= size / len(tx) <= 1.8:
            continue
        if re.search(r'□|…|\?|〔|\[|—|�|之谓|之謂', zh):
            continue
        seen.add(tx)
        pool[key] = (tx, zh, family.get(work, work))
    for ids in shared.values():
        if len(ids) > 1:
            for key in ids:
                pool.pop(key, None)
    return pool


def candidates(pool):
    left, right, targets = defaultdict(set), defaultdict(set), {}
    for key, (tx, zh, _) in pool.items():
        targets[key] = {s for s in grams(zh, 2) if all(han.fullmatch(c) for c in s)}
        for s in grams(tx, 2):
            left[s].add(key)
        for t in targets[key]:
            right[t].add(key)
    for s, ids in sorted(left.items()):
        if len(ids) < 3:
            continue
        for t in sorted(set().union(*(targets[k] for k in ids))):
            both = ids & right[t]
            if len(both) < 3 or 2 * len(both) < max(len(ids), len(right[t])):
                continue
            works = {pool[k][2] for k in both}
            if len(works) >= 2:
                yield s, t, len(both), len(works), ','.join(sorted(both))


if __name__ == '__main__':
    if sys.argv[1] == '--forms':
        forms = repeated_forms(examples(Path(sys.argv[2])))
        Path(sys.argv[3]).write_text(json.dumps(forms, ensure_ascii=False), encoding='utf8')
        print({name: len(values) for name, values in forms.items()})
        sys.exit()
    pool = collect(Path(sys.argv[1]))
    pairs = list(candidates(pool))
    with open(sys.argv[2], 'w', encoding='utf8', newline='') as output:
        writer = csv.writer(output, delimiter='\t')
        writer.writerow(['txg', 'zh', 'support', 'families', 'example_ids'])
        writer.writerows(pairs)
    print(f'{len(pool)} segments; {len(pairs)} weak candidate pairs')
