import { readFileSync } from 'node:fs';
import { detect } from '../lib/phonetic.mjs';
const cases = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const onlyMissing of [false, true]) {
  const rows = cases.filter((r) => !onlyMissing || r.missing);
  const scores = rows.map(({ t, i, k, name }) => {
    const pick = detect(t).find((p) => p.i === i && p.k === k);
    return [!!pick, pick?.names[0] === name, pick?.names.includes(name)];
  });
  console.log({
    onlyMissing,
    rows: rows.length,
    detected: scores.filter((x) => x[0]).length,
    first: scores.filter((x) => x[1]).length,
    top3: scores.filter((x) => x[2]).length,
  });
}
