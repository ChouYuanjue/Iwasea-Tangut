// Offline candidate experiment, never a source of dictionary translations.
import { readFile } from 'node:fs/promises';
import { bilingual } from '../lib/bilingual.mjs';
import assert from 'node:assert/strict';
const entries = await bilingual();
const chars = entries.filter((r) => [...r.txg].length === 1);

const foldMap = JSON.parse(
  await readFile(new URL('../public/data/search-fold.json', import.meta.url), 'utf8'),
);
const canonical = (s) => [...s].map((x) => foldMap[x] ?? x).join('');
const two = /^\p{Script=Han}{2}$/u;
const rows = entries.filter((r) => [...r.txg].length === 2 && two.test(r.zh[0]));
const pairs = [...new Set(rows.map((r) => canonical(r.zh[0]) + ' ' + r.txg))].sort().map((s) => s.split(' '));
const seeds = new Map();
function add(map, k, n) {
  map.set(k, (map.get(k) || 0) + n);
}
function put(map, z, x, n) {
  if (!map.has(z)) map.set(z, new Map());
  add(map.get(z), x, n);
}
for (const r of chars)
  for (const z of r.zh) if (/^\p{Script=Han}$/u.test(z)) put(seeds, canonical(z), r.txg, 2);
// Join both sides before splitting. No held-out spelling or gloss in training pairs.
const parent = new Map();
function root(x) {
  if (!parent.has(x)) parent.set(x, x);
  if (parent.get(x) !== x) parent.set(x, root(parent.get(x)));
  return parent.get(x);
}
for (const [z, t] of pairs) parent.set(root(t), root(z));
function fold(z) {
  let n = 2166136261;
  for (const c of root(z)) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  return (n >>> 0) % 5;
}
const order = (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
// Initialize both alignments equally. Re-estimate fractional counts from
// the character evidence and a smoothed, position-specific order prior.
function train(data, mode = 'aligned') {
  let lex, prior;
  const observed = new Map();
  for (const [, t] of data) for (const [i, x] of [...t].entries()) put(observed, x, i, 1);
  const direction = (x) => {
    const m = observed.get(x);
    const f = m?.get(0) || 0,
      b = m?.get(1) || 0;
    return (f + 2) / (f + b + 4);
  };
  const rounds = mode === 'aligned' ? 5 : 0;
  for (let i = 0; i <= rounds; i++) {
    const counts = new Map([...seeds].map(([z, m]) => [z, new Map(m)]));
    const slots = new Map();
    let total = 0;
    if (mode !== 'literal')
      for (const [z, t] of data) {
        const [a, b] = [...z],
          [x, y] = [...t];
        let w = 0.5;
        if (i) {
          const p = prior(a, b),
            A = lex.get(a),
            B = lex.get(b);
          const f = p * A.get(x) * B.get(y),
            r = (1 - p) * A.get(y) * B.get(x);
          w = 0.01 + (0.98 * f) / (f + r);
        }
        put(counts, a, x, w);
        put(counts, b, y, w);
        put(counts, a, y, 1 - w);
        put(counts, b, x, 1 - w);
        for (const k of ['0' + a, '1' + b]) {
          if (!slots.has(k)) slots.set(k, [0, 0]);
          const s = slots.get(k);
          s[0] += w;
          s[1]++;
        }
        total += w;
      }
    lex = counts;
    const base = total / (data.length || 1);
    function rate(k) {
      const [f, n] = slots.get(k) || [0, 0];
      return (f + 5 * base) / (n + 5);
    }
    prior = mode === 'literal' ? () => 1 : (a, b) => (rate('0' + a) + rate('1' + b)) / 2;
  }
  function choices(z) {
    const v = [...(lex.get(z) || [])].sort(order),
      sum = v.reduce((s, [, n]) => s + n, 0);
    return v.slice(0, 12).map(([x, n]) => [x, n / sum]);
  }
  return (z, straight = false, adaptive = false) => {
    const [first, last] = [...z],
      A = choices(first),
      B = choices(last),
      p = straight ? 1 : prior(first, last),
      scores = new Map();
    for (const [x, u] of A)
      for (const [y, v] of B) {
        // Optional target-side positional evidence. Normalize within each
        // character pair; this must not change the available forms.
        const a = adaptive ? direction(x) : 0.5,
          b = adaptive ? direction(y) : 0.5;
        const fw = p * a * (1 - b),
          bw = (1 - p) * b * (1 - a),
          w = fw / (fw + bw);
        add(scores, x + y, w * u * v);
        if (w < 1) add(scores, y + x, (1 - w) * u * v);
      }
    return { p, ranked: [...scores].sort(order), A, B };
  };
}
// Strong simple baseline: directly count the character in the same slot.
function positional(data) {
  const maps = [0, 1].map(() => new Map([...seeds].map(([z, m]) => [z, new Map(m)])));
  for (const [z, t] of data) for (const i of [0, 1]) put(maps[i], [...z][i], [...t][i], 1);
  return (z) => {
    const [A, B] = [...z].map((a, i) => [...(maps[i].get(a) || [])].sort(order).slice(0, 12));
    return { ranked: A.flatMap(([x, u]) => B.map(([y, v]) => [x + y, u * v])).sort(order) };
  };
}
// Fixed bonus, never a filter or a source of new candidates.
function rerank(ranked, forms) {
  return ranked.map(([t, score]) => [t, forms.has(t) ? 2 * score : score]).sort(order);
}
function evaluate(external, evidence) {
  assert(!(external && evidence));
  const methods = ['literal', 'positional', 'bag', 'forward', 'aligned', 'adaptive'];
  if (evidence) methods.push('real', 'shuffled');
  const audit = [],
    sizes = [];
  for (let k = 0; k < (external ? 1 : 5); k++) {
    const tr = external ? pairs : pairs.filter(([z]) => fold(z) !== k),
      test = new Map();
    for (const [z, t] of external || pairs)
      if (external || fold(z) === k) {
        if (!test.has(z)) test.set(z, new Set());
        test.get(z).add(t);
      }
    const held = new Set([...test.values()].flatMap((set) => [...set]));
    assert(tr.every(([z, t]) => !test.has(z) && !held.has(t)));
    sizes.push(test.size);
    const pos = positional(tr),
      literal = train(tr, 'literal'),
      bag = train(tr, 'bag'),
      model = train(tr);
    for (const [z, gold] of test) {
      const M = model(z),
        L = literal(z),
        B = bag(z),
        F = model(z, true);
      const record = { fold: k },
        adaptive = model(z, false, true);
      for (const [name, { ranked }] of Object.entries({
        literal: L,
        positional: pos(z),
        bag: B,
        forward: F,
        aligned: M,
        adaptive,
        ...(evidence && {
          real: { ranked: rerank(adaptive.ranked, evidence.real) },
          shuffled: { ranked: rerank(adaptive.ranked, evidence.shuffled) },
        }),
      })) {
        const i = ranked.findIndex(([t]) => gold.has(t));
        record[name] = { top: ranked.length > 0, rank: i < 0 ? null : i + 1 };
        if (evidence?.[name]) {
          assert.equal(ranked.length, adaptive.ranked.length);
          assert.equal(i < 0, record.adaptive.rank === null);
          record[name].supported = ranked.some(([t]) => evidence[name].has(t));
        }
      }

      audit.push(record);
    }
  }
  function stats(d) {
    return Object.fromEntries(
      methods.map((m) => {
        const n = (f) => d.filter((r) => f(r[m])).length;
        return [
          m,
          {
            N: d.length,
            answered: n((v) => v.top),
            hit1: n((v) => v.rank === 1),
            hit5: n((v) => v.rank && v.rank <= 5),
            inPool: n((v) => v.rank !== null),
          },
        ];
      }),
    );
  }
  const summary = {
    source: {
      mode: external ? 'external' : 'five-fold',
      eligible: rows.length,
      pairs: pairs.length,
      glosses: audit.length,
      forms: new Set(pairs.map((r) => r[1])).size,
      foldSizes: sizes,
    },
    all: stats(audit),
    bothLiteral: stats(audit.filter((r) => r.literal.top)),
    perFold: sizes.map((_, i) => {
      const { aligned, adaptive, real, shuffled } = stats(audit.filter((r) => r.fold === i));
      return evidence ? { adaptive, real, shuffled } : aligned;
    }),
  };
  if (evidence) {
    summary.pairedVsAdaptive = {};
    for (const m of ['real', 'shuffled']) {
      const changes = (k) => {
        const hit = (v) => v.rank !== null && v.rank <= k;
        return {
          gained: audit.filter((r) => hit(r[m]) && !hit(r.adaptive)).length,
          lost: audit.filter((r) => !hit(r[m]) && hit(r.adaptive)).length,
        };
      };
      summary.pairedVsAdaptive[m] = {
        supportedQueries: audit.filter((r) => r[m].supported).length,
        hit1: changes(1),
        hit5: changes(5),
      };
    }
  }
  console.log(JSON.stringify(summary, null, 2));
}
const args = process.argv.slice(2);
if (args[0] === '--forms') {
  if (args.length !== 2) throw Error('Expected --forms forms.json (dictionary folds only)');
  const { real, shuffled } = JSON.parse(await readFile(args[1], 'utf8'));
  for (const list of [real, shuffled]) {
    assert(Array.isArray(list));
    for (const t of list) assert(typeof t === 'string' && /^\p{Script=Tangut}{2}$/u.test(t));
  }
  evaluate(null, { real: new Set(real), shuffled: new Set(shuffled) });
} else if (args[0] === '--external') {
  if (args.length !== 2) throw Error('Expected --external path/to/candidates.tsv only');
  // For example: two columns of candidate alignments from a separate corpus.
  const known = new Set(entries.flatMap((r) => [r.txg, ...r.zh.map(canonical)]));
  const external = [];
  for (const line of (await readFile(args[1], 'utf8')).replace(/^\uFEFF/u, '').split(/\r?\n/u)) {
    const [t, z] = line.split('\t');
    if (!z || !two.test(z) || !/^\p{Script=Tangut}{2}$/u.test(t)) continue;
    if (!known.has(t) && !known.has(canonical(z))) external.push([canonical(z), t]);
  }
  if (!external.length) throw Error('No unseen pairs (expected Tangut TAB Chinese)');
  evaluate(external);
} else if (args.length) {
  const predict = train(pairs);
  for (const input of args) {
    if (!two.test(input)) throw Error('Expected exactly two Han characters');
    const z = canonical(input),
      { p, ranked } = predict(z);
    console.log(
      JSON.stringify({
        input,
        dictionaryForms: pairs.filter(([a]) => a === z).map((r) => r[1]),
        forwardPrior: p,
        hypotheses: ranked.slice(0, 5).map(([form, score]) => ({ form, score })),
        targetPositionVariant: predict(z, false, true)
          .ranked.slice(0, 5)
          .map(([form, score]) => ({ form, score })),
      }),
    );
  }
} else evaluate();
