import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
let corpus, texts;
const clean = (s) => s.replace(/[^一-龥]/gu, '');
function load() {
  if (corpus !== undefined) return;
  try {
    corpus = JSON.parse(
      gunzipSync(
        readFileSync(
          new URL('../.resources/contexts.json.gz', import.meta.url),
        ),
      ),
    );
    texts = corpus[1].map(([, t]) => clean(t));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    corpus = null;
  }
}
function grams(t) {
  const keys = new Set();
  for (let i = 0; i + 1 < t.length; i++) keys.add(t.slice(i, i + 2));
  return keys;
}
export function retrieve(rows, draft) {
  load();
  if (!corpus) return;
  const [fold, docs] = corpus,
    signals = new Set(),
    candidates = new Map();
  const norm = (s) => [...s].map((c) => fold[c] || c).join('');
  const gloss = [];
  for (const row of rows) {
    const s =
      typeof row === 'string' ? row.split(':')[0] : row.人物?.join('/') || '';
    const options =
      norm(s)
        .replace(/[（(].*?[）)]/gu, '')
        .match(/[一-龥]{1,6}/gu) || [];
    if (s.startsWith('〔')) continue;
    gloss.push(options[0] || '');
    for (const opt of options) for (const g of grams(opt)) signals.add(g);
  }
  for (const s of [clean(norm(draft)), gloss.join('')])
    for (const g of grams(s)) signals.add(g);
  // Only materialize postings for the current query. Stop at the cutoff
  // for common bigrams rather than retaining a process-wide inverted index.
  if (signals.size < 3) return;
  const postings = new Map();
  const prefix = new Set([...signals].map((g) => g.charCodeAt(0)));
  for (let j = 0; j < texts.length; j++) {
    const text = texts[j];
    for (let i = 0; i + 1 < text.length; i++) {
      if (!prefix.has(text.charCodeAt(i))) continue;
      const g = text.slice(i, i + 2);
      if (!signals.has(g)) continue;
      const list = postings.get(g) || [];
      if (list.length <= 250 && list.at(-1) !== j) list.push(j);
      postings.set(g, list);
    }
  }
  for (const g of signals) {
    const ids = postings.get(g);
    if (!ids || ids.length > 250) continue;
    for (const j of ids) {
      const hits = candidates.get(j) || [];
      hits.push(texts[j].indexOf(g));
      candidates.set(j, hits);
    }
  }
  let best;
  for (const [j, positions] of candidates) {
    if (positions.length < 3) continue;
    positions.sort((a, b) => a - b);
    let n = 0,
      last = -2;
    for (const i of positions)
      if (i >= last + 2) {
        n++;
        last = i;
      }
    const width = positions.at(-1) - positions[0] + 2;
    if (n < 3 || width > Math.max(16, n * 6)) continue;
    const score = positions.length + n - width / 20;
    if (!best || score > best.score)
      best = { work: docs[j][0], text: docs[j][1], score };
  }
  return best;
}
