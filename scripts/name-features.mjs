import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { evidence, features, parseIndex } from '../lib/whole-names.mjs';
const dir = process.argv[2],
  read = (n) => fs.readFileSync(dir + '/' + n);
const M = JSON.parse(gunzipSync(read('phonetic.json.gz'))),
  index = parseIndex(gunzipSync(read('whole.gz')));
const data = [];
for (const [s, spans] of Object.entries(JSON.parse(read('windows.json')))) {
  const t = [...s],
    score = evidence(t, index);
  for (let i = 0; i < t.length; i++)
    for (let k = 2; k <= 4 && i + k <= t.length; k++) {
      const a = score(i, k);
      if (!a?.length) continue;
      data.push([
        +spans.some(([j, b]) => i === j && k === b),
        features(t, i, k, a, M),
      ]);
    }
}
fs.writeFileSync(dir + '/features.json', JSON.stringify(data));
