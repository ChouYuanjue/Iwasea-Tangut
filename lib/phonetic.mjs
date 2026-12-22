import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
// Score spans independently of the Chinese candidate lookup. The two
// tables share features, but a place or a title can also sound like a name.
import { propose } from './whole-names.mjs';
let model;

export function wholeCandidates(source, words, m = loadModel(), index) {
  if (!m?.whole) return [];
  return propose([...source], m, words, index).filter(
    (x) => !words.some((w) => w.form === x.form),
  );
}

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

function onset(phone) {
  return (
    phone
      .toLowerCase()
      .replace(/[0-9]/gu, '')
      .match(/^[^aeiouü]*/u)?.[0] || ''
  );
}

function vowelHead(phone) {
  return (
    phone
      .toLowerCase()
      .replace(/[0-9]/gu, '')
      .match(/[aeiouü]/u)?.[0] || ''
  );
}

function similarity(a, b) {
  if (a === b) return 1;
  const ai = onset(a),
    bi = onset(b),
    av = vowelHead(a),
    bv = vowelHead(b);
  let score = 0;
  if (ai && ai === bi) score += 0.52;
  else if (ai && bi && (ai.startsWith(bi) || bi.startsWith(ai))) score += 0.28;
  if (av && av === bv) score += 0.48;
  else if (av && bv) score += 0.22;
  return score;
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
  const names = new Map();
  const add = (name, score) => {
    if (names.get(name) < score || !names.has(name)) names.set(name, score);
  };
  const exact = new Map();
  for (const [key, p] of a)
    for (const [n, count, weak] of m.lex[key] || []) {
      let score = (weak ? 0.18 : 1) * p * (1 + Math.log(count));
      [...n].forEach((c, i) => {
        if (rows[i][4].includes(c)) score *= 2;
      });
      exact.set(n, score);
      add(n, score);
    }
  if (exact.size)
    return [...names]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 3)
      .map(([n]) => n);

  // Approximate fallback: compare only names in the first-syllable buckets.
  // The index is built lazily once and keeps the request path bounded.
  if (!m._phoneticBuckets) {
    m._phoneticBuckets = new Map();
    for (const key of Object.keys(m.lex)) {
      const first = key.split(' ')[0];
      const bucket = m._phoneticBuckets.get(first) || [];
      bucket.push([key, m.lex[key]]);
      m._phoneticBuckets.set(first, bucket);
    }
  }
  const candidates = new Map();
  for (const [key, probability] of a.sort((x, y) => y[1] - x[1]).slice(0, 8)) {
    const first = key.split(' ')[0];
    const bucket = m._phoneticBuckets.get(first) || [];
    for (const [target, entries] of bucket) {
      const got = target.split(' ');
      const want = key.split(' ');
      if (got.length !== want.length) continue;
      const fit =
        want.reduce((sum, phone, i) => sum + similarity(phone, got[i]), 0) /
        got.length;
      if (fit < 0.46) continue;
      for (const [n, count, weak] of entries)
        add(
          n,
          (weak ? 0.12 : 0.42) * probability * fit * (1 + Math.log(count)),
        );
    }
  }
  return [...names]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .map(([n]) => n);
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
