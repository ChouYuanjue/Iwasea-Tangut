"""Learn optional Chinese gloss hints from local aligned text. No sentences are exported."""
import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path
import re


def fit(rows):
    # IBM Model 1 on sentence-level presence. Repeated tokens contribute once.
    pairs = [(sorted(set(r['tx'])), sorted(set(re.findall('[一-龥]', r['zh'])))) for r in rows]
    prob = defaultdict(lambda: defaultdict(lambda: 1.0))
    for _ in range(9):
        mass = defaultdict(lambda: defaultdict(float))
        for source, target in pairs:
            for y in target:
                total = sum(prob[x][y] for x in source)
                for x in source:
                    mass[x][y] += prob[x][y] / total
        for x, counts in mass.items():
            total = sum(counts.values())
            for y, value in counts.items():
                prob[x][y] = value / total
    hints = {}
    for x, counts in mass.items():
        ranked = sorted(counts, key=counts.get, reverse=True)
        keep = [y for y in ranked[:3] if counts[y] >= 1.52
                and counts[y] >= .23 * counts[ranked[0]] and prob[x][y] > .044]
        if keep:
            hints[x] = keep
    return hints


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('segments', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--exclude', type=Path, action='append', default=[],
                        help='JSON array of evaluation records with id fields')
    parser.add_argument('--exclude-family', action='append', default=[])
    args = parser.parse_args()
    excluded = {r['id'] for p in args.exclude for r in json.loads(p.read_text(encoding='utf8'))}
    with args.segments.open(encoding='utf-8-sig', newline='') as f:
        rows = [r for r in csv.DictReader(f, delimiter='\t')
                if r['category'] == 'candidate' and r['source'] == 'parallel_tsv'
                and r['shared8'] == '0' and r['key'] not in excluded
                and r['family'] not in args.exclude_family]
    hints = fit(rows)
    args.output.write_text(json.dumps(hints, ensure_ascii=False, sort_keys=True), encoding='utf8')
    print(f'{len(rows)} pairs, {len(hints)} glyphs')
