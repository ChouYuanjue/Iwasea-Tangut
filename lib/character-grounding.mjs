import { nameWriter } from './sound-loans.mjs';
// A read-only sense index, separate from the browser dictionary and its exact-match UI.
const glyphs = /^[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]+$/u;
const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/^(?:to |an? |the )/, '')
    .replace(/[’']/g, '')
    .trim();
const tokens = (s) => normalize(s).match(/[a-z]+|[\u3400-\u9fff]+/gu) || [];
const empty = new Set(
  'a an the or in of to for by and from at onto with as on etc particle word indicator name thing type kind'.split(
    ' ',
  ),
);
const useful = (s) =>
  s.length <= 90 && !/\b(?:transcription|transliteration|phonetic loan|suffix in|component in)\b/i.test(s);
const split = (s) =>
  String(s || '')
    .replace(/\([^)]*\)/g, ' ')
    .split(/[;,，；/|]+/u)
    .map(normalize)
    .filter((x) => x && useful(x));
const cut = (s, n) =>
  String(s || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
export function buildSenseIndex({
  dictionary = [],
  wiki = [],
  zh = [],
  fold = {},
  bilingual = [],
  extra = [],
} = {}) {
  const byForm = new Map(),
    byKey = new Map(),
    byToken = new Map(),
    unsplit = new Map(),
    meta = new Map();
  let longest = 1;
  const norm = (s) => [...normalize(s)].map((c) => fold[c] ?? c).join('');
  const post = (m, k, i) => {
    if (!k) return;
    let v = m.get(k);
    if (!v) m.set(k, (v = new Set()));
    v.add(i);
  };
  const add = (form, en, cn, ref) => {
    if (typeof form !== 'string' || !glyphs.test(form) || (!en.length && !cn.length)) return;
    if ([...form].length > 32) return;
    longest = Math.max(longest, [...form].length);
    let row = byForm.get(form);
    if (!row) {
      row = { form, en: new Map(), zh: new Map(), refs: [] };
      byForm.set(form, row);
    }
    if (!row.refs.includes(ref)) row.refs.push(ref);
    for (const [arr, to] of [
      [en, row.en],
      [cn, row.zh],
    ])
      for (const sense of arr) {
        if (typeof sense !== 'string' || !sense.trim() || !useful(sense) || sense === '?') continue;
        const gloss = cut(sense, 160);
        // A form can have different glosses in different dictionaries. Keep
        // the first source of each gloss, not just the first source of the form.
        if (!to.has(gloss)) to.set(gloss, ref);
        // Some whole terms (e.g. "to the end") lose more than one prefix
        // in the component index. Keep a separate lookup only for those gaps.
        const keys = split(sense);
        const whole = norm(gloss);
        if (keys.length === 1 && keys[0] === whole && norm(whole) !== whole) {
          post(unsplit, whole, row);
        }
        for (const key of keys) {
          const n = norm(key);
          post(byKey, n, row);
          for (const t of new Set(tokens(n))) if (t.length > 1 && !empty.has(t)) post(byToken, t, row);
        }
      }
  };
  for (const x of dictionary) {
    const f = x.Character;
    if (
      typeof f !== 'string' ||
      [...f].length !== 1 ||
      f.codePointAt(0) !== parseInt(x['Unicode Hex Value'], 16)
    )
      continue;
    meta.set(f, { pos: x['Part of Speech'], keyword: x.Keyword });
    const en = x.Meaning ? [x.Meaning] : [],
      cn = x['Chinese Character'] ? [x['Chinese Character']] : [];
    add(f, en, cn, 'L' + x['Li Fanwen Number']);
  }
  for (const x of wiki) add(x.txg, x.en || [], x.zh || [], 'Wiktionary/en');
  for (const x of zh) add(x.txg, [], x.senses || [], 'Wiktionary/zh');
  for (const x of bilingual) {
    add(x.txg, x.en, x.zh, x.corrected ? 'TangutData + numeral composition' : 'tangutdata');
    meta.set(x.txg, { ...meta.get(x.txg), gx: x.gx, names: x.names });
  }
  for (const x of extra) {
    const form = x.word ?? x.character ?? x.txg;
    add(
      form,
      x.explanationEN ? [x.explanationEN] : [],
      Array.isArray(x.senses) ? x.senses : x.explanationCN ? [x.explanationCN] : [],
      'extra',
    );
  }
  const view = (r) => ({
    form: r.form,
    en: [...r.en.keys()].slice(0, 7),
    zh: [...r.zh.keys()].slice(0, 7),
    ref: r.refs[0],
  });
  const sameGloss = (lang, s, q) =>
    lang === 'zh' ? norm(s) === norm(q) : s.toLowerCase() === q.toLowerCase();
  const search = (queries, limit, exactLanguage) => {
    const score = new Map(),
      why = new Map(),
      aligned = new Map();
    for (const [i, q] of queries.entries()) {
      if (typeof q !== 'string') continue;
      const k = norm(q);
      if (!k || k.length > 90 || /^(?:the|a|an)$/u.test(k) || (!bilingual.length && empty.has(k))) continue;
      const hit = (r, s, kind) => {
        if (s > (score.get(r) || 0)) {
          score.set(r, s);
          why.set(r, { key: q, rank: i, kind });
        }
      };
      const direct = byKey.get(k) || [];
      const pool = exactLanguage && unsplit.has(k) ? new Set([...direct, ...unsplit.get(k)]) : direct;
      for (const r of pool) {
        if (exactLanguage) {
          const glosses = r[exactLanguage];
          if (![...glosses.keys()].some((s) => sameGloss(exactLanguage, s, q))) continue;
        }
        const bits = (aligned.get(r) || 0) | (/\p{Script=Han}/u.test(k) ? 1 : 2);
        aligned.set(r, bits);
        const all = [...r.en.keys(), ...r.zh.keys()];
        const full = all.some((s) => norm(s) === k);
        const literal = bilingual.length && all.some((s) => s.toLowerCase() === q.toLowerCase());
        hit(r, 99 - Math.min(i, 8) * 2 + (literal ? 4 : bilingual.length && full ? 3 : 0), 'exact');
      }
      if (exactLanguage || empty.has(k)) continue;
      const terms = [...new Set(tokens(k).filter((t) => t.length > 1 && !empty.has(t)))];
      if (terms.length) {
        const rows = byToken.get(terms[0]);
        if (rows && rows.size < 400)
          for (const r of rows) {
            if (terms.every((t) => byToken.get(t)?.has(r)))
              hit(r, (terms.length > 1 ? 61 : 42) - i, 'partial');
          }
      }
    }
    for (const [r, bits] of aligned) if (bilingual.length && bits === 3) score.set(r, score.get(r) + 10);
    return [...score]
      .sort(
        ([a, sa], [b, sb]) =>
          sb - sa ||
          b.refs.length - a.refs.length ||
          a.en.size - b.en.size ||
          a.form.codePointAt(0) - b.form.codePointAt(0),
      )
      .slice(0, limit)
      .map(([r]) => ({ ...view(r), match: why.get(r) }));
  };
  const find = (queries, limit = 8) => search(queries, limit);
  // Keep the bounded sentence view separate from exact dictionary lookup.
  // Filter the original senses before applying the limit, not the first seven
  // displayed alternatives of the first 24 potentially unrelated candidates.
  const exact = (key, lang = /\p{Script=Han}/u.test(key) ? 'zh' : 'en') => {
    return search([key], 24, lang).map((hit) => {
      const senses = byForm.get(hit.form)[lang];
      const glosses = [...senses.keys()].filter((s) => sameGloss(lang, s, key));
      const refs = [...new Set(glosses.map((s) => senses.get(s)))];
      return { ...hit, [lang]: glosses, ref: refs.join(' / ') };
    });
  };
  const lookup = (form, lang) => {
    const r = byForm.get(form);
    if (!r || !lang) return r && view(r);
    const glosses = [...r[lang].keys()].slice(0, 24);
    const refs = [...new Set(glosses.map((s) => r[lang].get(s)))];
    return { ...view(r), [lang]: glosses, ref: refs.join(' / ') };
  };
  const reading = (text) => {
    let a = [...text],
      out = [];
    for (let i = 0; i < a.length; ) {
      if (!glyphs.test(a[i])) {
        out.push({ form: a[i++] });
        continue;
      }
      let end = i + 1;
      for (let j = i + 2; j <= Math.min(a.length, i + longest); j++)
        if (byForm.has(a.slice(i, j).join(''))) end = j;
      let form = a.slice(i, end).join('');
      const r = byForm.get(form);
      out.push(
        r
          ? {
              ...view(r),
              ...(end > i + 1
                ? { parts: a.slice(i, end).map((c) => (byForm.has(c) ? view(byForm.get(c)) : { form: c })) }
                : {}),
            }
          : { form },
      );
      i = end;
    }
    return out;
  };
  // Keep all plausible segmentations: a collocation may overlap a better one.
  const matches = (text) => {
    const a = [...text],
      out = [];
    for (let i = 0; i < a.length; i++) {
      if (!glyphs.test(a[i])) continue;
      let form = a[i];
      for (let j = i + 1; j < Math.min(a.length, i + longest) && glyphs.test(a[j]); j++) {
        form += a[j];
        const r = byForm.get(form);
        if (r && (r.zh.size || r.en.size)) out.push(view(r));
      }
    }
    return out;
  };
  const nameHints = new Map(
    dictionary
      .filter((x) => /surname|transliterat|phonetic loan|place name/i.test(x.Meaning))
      .map((x) => [x.Character, x.Meaning]),
  );
  const sounds = new Map(dictionary.map((x) => [x.Character, x.Phonetics]));
  for (const x of bilingual)
    if (x.gx && (!sounds.get(x.txg) || sounds.get(x.txg) === '?')) sounds.set(x.txg, x.gx);
  const primitives =
    'person people man woman child friend family father mother hand eye ear mouth voice speech word sound writing written paper scroll name mark tool implement vessel container house room door way road water fire lightning wind sun moon day night morning first previous former near far together separate large small new old long short full empty strong weak power strength light dark hard soft hot cold store hold carry speak say call hear listen see send receive give take read write learn know move go come rise fall turn cross enter leave open close begin finish stop meet make join cut measure count ask help protect work sleep eat drink buy sell keep search find need lack not again behind above before after'
      .split(' ')
      .filter((k) => byKey.has(k));
  return {
    size: byForm.size,
    find,
    exact,
    lookup,
    reading,
    matches,
    details: (f) => meta.get(f),
    primitives,
    nameHint: (c) => nameHints.get(c),
    loan: nameWriter(dictionary),
    sound: (c) => sounds.get(c),
  };
}
