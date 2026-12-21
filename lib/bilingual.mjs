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
export async function bilingual() {
  const { chars, compounds } = JSON.parse(
    gunzipSync(await readFile(new URL('./tangutdata.json.gz', import.meta.url))),
  );
  return [...chars.map((r) => entry(r)), ...compounds.map((r) => entry(r, true))].filter(Boolean);
}
