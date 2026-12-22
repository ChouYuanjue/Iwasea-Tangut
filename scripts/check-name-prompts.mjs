import { loadTranslator } from '../lib/core.mjs';
import { groundedDraft } from '../lib/grounded-draft.mjs';
import { wholeCandidates } from '../lib/phonetic.mjs';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
const e = await loadTranslator(),
  cases = JSON.parse(fs.readFileSync(process.argv[2]));
const hidden = new Set(
  cases.map((r) => [...r.t].slice(r.i, r.i + r.k).join('')),
);
const matches = (t) => e.senses.matches(t).filter((w) => !hidden.has(w.form));
let sent = 0,
  correct = 0,
  protectedCount = 0;
for (const r of cases.filter((r) => r.missing)) {
  const form = [...r.t].slice(r.i, r.i + r.k).join('');
  const full = e.senses.matches(r.t);
  if (
    full.some((w) => w.form === form) &&
    !wholeCandidates(r.t, full).some((x) => x.i === r.i && x.k === r.k)
  )
    protectedCount++;
  // Force the draft path and capture the first request without calling a provider.
  const stop = new Error('captured');
  try {
    await groundedDraft(
      r.t,
      'txg-zh',
      {
        ...e,
        analyze: () => ({ passages: [] }),
        senses: { ...e.senses, matches },
      },
      async (messages) => {
        const p = JSON.parse(messages[1].content).possibleNames?.find(
          (x) => x.form === form && x.position === r.i + 1,
        );
        if (p) {
          sent++;
          if (p.names.includes(r.name)) correct++;
        }
        throw stop;
      },
      async () => {
        throw stop;
      },
    );
  } catch (err) {
    if (err !== stop) throw err;
  }
}
console.log({ sent, correct, protectedCount });
const { compounds } = JSON.parse(
  gunzipSync(
    fs.readFileSync(new URL('../lib/tangutdata.json.gz', import.meta.url)),
  ),
);
const controls = [
  ...new Set(
    compounds
      .filter(([t, z]) => [...t].length === 2 && !/名|姓|音译|音譯/.test(z))
      .map((r) => r[0]),
  ),
].slice(0, 1000);
console.log(
  'dictionary controls',
  controls.length,
  'with entry',
  controls.filter((t) => wholeCandidates(t, e.senses.matches(t)).length).length,
  'without entry',
  controls.filter((t) => wholeCandidates(t, []).length).length,
);
