import { numeral } from '../public/numerals.mjs';
import { spell } from '../public/english.mjs';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
const valid = /^[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]+$/u;
const clean = (s) =>
  String(s ?? '')
    .replace(/\[[^\]]*\]/gu, '')
    .replace(/^\d+\./u, '')
    .trim();
const split = (s, sep, re) => [
  ...new Set(
    clean(s)
      .split(sep)
      .map(clean)
      .filter((t) => re.test(t)),
  ),
];
export function entry([txg, z, e, gx, lf], compound = false) {
  if (typeof txg !== 'string' || !valid.test(txg)) return null;
  const cn = clean(z),
    en = clean(e);
  const names = [...cn.matchAll(/【([^【】]+)】/gu)].map((m) => m[1]);
  const zh = compound
    ? [cn].filter(Boolean)
    : split(cn.replace(/【[^】]*(?:】|$)|】/gu, ''), /[；、/]/u, /\p{Script=Han}/u);
  // Some English entries mislabel Tangut family names as Japanese. Retain the Chinese evidence.
  const english = compound
    ? [en].filter((s) => s && !(/番姓/u.test(cn) && /Japanese surname/iu.test(s)))
    : split(en.replace(/\.(?=[a-z])/gu, ' '), /[/;]/u, /[a-z]{2,}|^I$/u);
  if (!english.length && !zh.length && !names.length) return null;
  return { txg, zh, en: english, gx, lf, names };
}
// Some short entries inherited the two glosses of a longer entry ending in
// the same glyphs. Require the canonical long form AND both matching glosses.
// Only repair cardinal expressions with transparent units; leave idioms alone.
const measures = new Map([
  ['𗤒', ['年', 'year', 'years']],
  ['𗍬', ['兩', 'tael', 'taels']],
  ['𗿳', ['時', "o'clock", "o'clock"]],
]);
export function reconcileQuantity(row, byForm) {
  const [form, zh, en] = row;
  if (typeof form !== 'string' || !zh || !en) return row;
  const last = [...form].at(-1);
  const unit = measures.get(last);
  const suffix = unit ? last : '';
  if (unit && !zh.endsWith(unit[0])) return row;
  const actual = numeral(form.slice(0, form.length - suffix.length), 0);
  const given = numeral(unit ? zh.slice(0, -1) : zh, 1);
  if (!actual || !given || given.number <= actual.number) return row;
  const longer = given.txg + suffix;
  const witness = byForm.get(longer);
  if (!longer.endsWith(form) || !witness || witness[1] !== zh || witness[2] !== en) return row;
  const label = unit ? ' ' + unit[actual.number === 1 ? 1 : 2] : '';
  return [form, actual.zh + (unit?.[0] || ''), spell(actual.number) + label, ...row.slice(3)];
}
export async function bilingual() {
  const { chars, compounds } = JSON.parse(
    gunzipSync(await readFile(new URL('./tangutdata.json.gz', import.meta.url))),
  );
  const byForm = new Map(compounds.map((r) => [r[0], r]));
  const words = compounds.map((raw) => {
    const row = reconcileQuantity(raw, byForm);
    const word = entry(row, true);
    if (word && row !== raw) {
      word.corrected = true;
      // 時 may denote an occasion, not a clock time, in historical prose.
      if (row[1] === '一時') word.en.push('one time');
    }
    return word;
  });
  return [...chars.map((r) => entry(r)), ...words].filter(Boolean);
}
