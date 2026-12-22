import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseIndex } from '../lib/whole-names.mjs';
import { detect, wholeCandidates } from '../lib/phonetic.mjs';
import { loadTranslator } from '../lib/core.mjs';
const e = await loadTranslator();
for (const dir of process.argv.slice(2)) {
  const read = (n) => fs.readFileSync(dir + '/' + n);
  const m = JSON.parse(gunzipSync(read('ranked.json.gz'))),
    index = parseIndex(gunzipSync(read('whole.gz')));
  const A = JSON.parse(read('masked-names.json'));
  const form = (r) => [...r.t].slice(r.i, r.i + r.k).join('');
  const hidden = new Set(A.map(form));
  const results = new Map();
  function add(label, t, picks) {
    if (!results.has(label)) results.set(label, []);
    for (const x of picks)
      results
        .get(label)
        .push({
          ...x,
          ref: A.find((r) => r.t === t && r.i === x.i && r.k === x.k),
        });
  }
  for (const t of new Set(A.map((r) => r.t))) {
    const all = e.senses.matches(t),
      words = all.filter((w) => !hidden.has(w.form));
    const raw = detect(t, m),
      old = raw.filter((x) => x.p >= 0.68);
    const current = wholeCandidates(t, words, m, index);
    add('old .35', t, raw);
    add('old .68', t, old);
    add('whole', t, current);
    add('combined', t, [
      ...current,
      ...old.filter(
        (x) => !current.some((y) => y.i < x.i + x.k && x.i < y.i + y.k),
      ),
    ]);
  }
  console.log(dir, A.length, A.filter((r) => r.missing).length);
  for (const [label, list] of results) {
    const matched = list.filter((x) => x.ref?.missing);
    console.log(
      label,
      'unmatched',
      list.filter((x) => !x.ref).length,
      'missing span/top1/top3',
      matched.length,
      ...[1, 3].map(
        (k) =>
          matched.filter((x) => x.names.slice(0, k).includes(x.ref.name))
            .length,
      ),
      'all top3',
      list.filter((x) => x.ref && x.names.includes(x.ref.name)).length,
    );
  }
}
