import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
// Score spans independently of the Chinese candidate lookup. The two
// tables share features, but a place or a title can also sound like a name.
let model;
function loadModel() {
  if (model !== undefined) return model;
  try {
    model = JSON.parse(
      gunzipSync(
        readFileSync(
          new URL('../.resources/phonetic.json.gz', import.meta.url),
        ),
      ),
    );
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    model = null;
  }
  return model;
}

function rank(rows, m) {
  let a = [['', 1]];
  for (const row of rows)
    a = a.flatMap(([s, p]) =>
      Object.entries(row[3]).map(([phone, w]) => [
        (s + ' ' + phone).trim(),
        p * w,
      ]),
    );
  const names = [];
  for (const [key, p] of a)
    for (const [n, count, weak] of m.lex[key] || []) {
      let score = (weak ? 0.18 : 1) * p * (1 + Math.log(count));
      [...n].forEach((c, i) => {
        if (rows[i][4].includes(c)) score *= 2;
      });
      names.push([n, score]);
    }
  return names
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name);
}

export function detect(source, m = loadModel()) {
  if (!m) return [];
  const t = [...source],
    out = [],
    w = (x) => m.weight[x] || 0;
  for (let i = 0; i < t.length; i++)
    for (let k = 2; k <= 4 && i + k <= t.length; k++) {
      const g = t.slice(i, i + k),
        rows = g.map((c) => m.glyph[c]);
      if (!rows.every((r) => r && Object.keys(r[3]).length)) continue;
      let s =
        m.bias +
        w('bias') +
        w('length' + k) +
        (i === 0 ? w('start') : 0) +
        (i + k === t.length ? w('end') : 0);
      rows.forEach(([sound, loan, freq], j) => {
        s +=
          w('glyph' + j + g[j]) +
          w('sound' + j + sound) +
          w('freq' + j) * freq +
          w('loan' + j) * loan;
      });
      [t[i - 1], t[i + k], t[i + k + 1]].forEach((c, j) => {
        s += w('ctx' + j + (c || ''));
      });
      const p = 1 / (1 + Math.exp(-s));
      if (p >= 0.35)
        out.push({
          i,
          k,
          p,
          form: g.join(''),
          names: rank(rows, m),
          sounds: rows.map((r) => r[0]),
        });
    }
  return out.sort((a, b) => b.p - a.p);
}
