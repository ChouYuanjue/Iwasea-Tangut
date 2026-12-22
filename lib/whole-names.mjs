import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
let index;
function load() {
  if (index !== undefined) return index;
  let data;
  try {
    data = gunzipSync(
      fs.readFileSync(new URL('../.resources/whole.gz', import.meta.url)),
    );
  } catch (error) {
    if (error.code === 'ENOENT') return (index = null);
    throw error;
  }
  return (index = parseIndex(data));
}
export function parseIndex(data) {
  const offsets = new Map(),
    initial = new Map();
  let p = 0;
  while (data.readUInt32LE(p)) {
    offsets.set(data.readUInt32LE(p), p + 4);
    p += 5 + 4 * data[p + 4];
  }
  p += 5;
  while (p < data.length) {
    const k = data[p],
      id = k * 65536 + data.readUInt16LE(p + 3);
    if (!initial.has(id)) initial.set(id, []);
    initial.get(id).push(p);
    p += 3 + 2 * k;
  }
  return { data, offsets, initial };
}
export function evidence(chars, m = load()) {
  if (!m) return;
  const { data, offsets, initial } = m;
  const rows = chars.map((g) => {
    const p = offsets.get(g.codePointAt(0)),
      row = new Map();
    if (p)
      for (let j = p + 1; j < p + 1 + 4 * data[p]; j += 4)
        row.set(data.readUInt16LE(j), data.readUInt16LE(j + 2) / 100);
    return row;
  });
  return (i, k) => {
    if (rows.slice(i, i + k).some((r) => !r.size)) return;
    const results = [];
    for (const [c, s] of rows[i]) {
      const ids = initial.get(65536 * k + c);
      if (!ids) continue;
      outer: for (const p of ids) {
        let sum = s,
          min = s;
        for (let j = 1; j < k; j++) {
          const w = rows[i + j].get(data.readUInt16LE(p + 3 + 2 * j));
          if (!w) continue outer;
          sum += w;
          min = Math.min(min, w);
        }
        const prior = data.readUInt16LE(p + 1) / 100;
        const score = sum + prior;
        if (results.length === 3 && results[2].score >= score) continue;
        results.push({
          name: data.toString('utf16le', p + 3, p + 3 + 2 * k),
          score,
          min,
          prior,
        });
        results.sort((a, b) => b.score - a.score);
        results.length = Math.min(3, results.length);
      }
    }
    return results;
  };
}
export function features(t, i, k, a, m) {
  const g = t.slice(i, i + k),
    rows = g.map((c) => m.glyph[c] || ['', 0, 0, {}, '']);
  const z = a[0],
    next = m.glyph[t[i + k]],
    prev = m.glyph[t[i - 1]];
  const w = (x) => m.weight[x] || 0;
  const ctx = [t[i - 1], t[i + k], t[i + k + 1]].map((c, j) =>
    w('ctx' + j + (c || '')),
  );
  return [
    k,
    +!i,
    +(i + k === t.length),
    z.score / k,
    z.prior,
    z.min,
    z.score - (a[1]?.score || 0),
    rows[0][1],
    rows.at(-1)[1],
    rows.reduce((v, r) => v + r[1], 0) / k,
    prev?.[1] || 0,
    next?.[1] || 0,
    ...ctx,
    +g.every((c, j) => rows[j][4].includes(z.name[j])),
    rows.filter((r, j) => r[4].includes(z.name[j])).length / k,
    +t
      .slice(i + k)
      .join('')
      .includes(g.join('')),
    rows.reduce((s, r) => s + Object.keys(r[3]).length, 0) / k,
  ];
}

// Penalize windows crossing a known word. Prefer one well-supported full
// name to its fragments and use every source position at most once.
export function propose(t, m, words, index) {
  const lookup = evidence(t, index);
  if (!lookup || !m?.whole) return [];
  const cost = new Float32Array(t.length);
  for (const w of words) {
    const len = [...w.form].length;
    for (let i = 0; i <= t.length - len; i++) {
      if (
        t[i] !== w.form.slice(0, t[i].length) ||
        t.slice(i, i + len).join('') !== w.form
      )
        continue;
      const weight = w.zh?.some((s) => s.includes('人名'))
        ? 3
        : len >= 3
          ? 1.8
          : 1;
      for (let j = i; j < i + len; j++) cost[j] = Math.max(cost[j], weight);
    }
  }
  const out = [];
  for (let i = 0; i < t.length; i++)
    for (let k = 2; k <= 4 && i + k <= t.length; k++) {
      const a = lookup(i, k);
      if (!a?.length) continue;
      const f = features(t, i, k, a, m);
      const penalty = Math.max(...cost.slice(i, i + k));
      const logit =
        f.reduce((s, x, j) => s + x * m.whole.weights[j], m.whole.intercept) -
        2.5 * penalty +
        0.8 * k;
      if (logit < 0) continue;
      out.push({
        i,
        k,
        form: t.slice(i, i + k).join(''),
        p: 1 / (1 + Math.exp(-logit)),
        names: a.map((r) => r.name),
        sounds: t.slice(i, i + k).map((x) => m.glyph[x]?.[0] || ''),
        whole: true,
      });
    }
  const taken = new Set();
  return out
    .sort((a, b) => b.p - a.p)
    .filter(({ i, k }) => {
      for (let j = i; j < i + k; j++) if (taken.has(j)) return false;
      for (let j = i; j < i + k; j++) taken.add(j);
      return true;
    });
}
