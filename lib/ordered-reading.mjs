import { detect, wholeCandidates } from './phonetic.mjs';
import { readFileSync } from 'node:fs';
const syntax = JSON.parse(
  readFileSync(new URL('./mica-syntax.json', import.meta.url)),
).forms;
// Prefer longer, non-overlapping compounds. A speculative sound loan
// may replace isolated characters but cannot displace an attested word.
export function readingPlan(source, words, engine) {
  const chars = [...source],
    heads = new Map(words.map((w) => [w.form, w.zh]));
  const picks = new Map(
      [...detect(source), ...wholeCandidates(source, words)].map((p) => [
        p.i + ':' + p.k,
        p,
      ]),
    ),
    best = [{ score: 0 }];
  for (let i = 0; i < chars.length; i++) {
    const g = chars[i],
      sense = engine.senses.reading(g)[0],
      d = engine.senses.details(g);
    const en = sense.en?.[0] || '',
      xref = en.match(/^see \d+\s*(?:\((.+)\)|-\s*(.+))$/iu);
    const roles = [
      ...new Set((syntax[g] || []).map(([key]) => key.split(':')[0])),
    ].slice(0, 2);
    const meanings = xref
      ? [xref[1] || xref[2]]
      : [
          ...(engine.contextGlosses?.[g] || []),
          ...(sense.zh || []).slice(0, 2),
          en,
        ];
    const marker = /pluperfect marker|perfective marker/i.test(en)
      ? '〔动作已完成，之前的成分到此为止〕'
      : /verb prefix/i.test(en)
        ? '〔后接动词〕'
        : /^conjunction/i.test(en)
          ? '〔连接下一分句〕'
          : '';
    const single =
      marker ||
      [...new Set(meanings.filter(Boolean))].join('/') +
        ':' +
        (roles.join('|') || d?.pos || '');
    for (let k = 1; k <= Math.min(8, chars.length - i); k++) {
      const form = chars.slice(i, i + k).join(''),
        whole = heads.get(form);
      const pick = picks.get(i + ':' + k);
      const person = k > 1 && whole?.some((z) => /人名/.test(z));
      const unlisted =
        !whole && pick && (pick.whole || pick.p >= 0.68) && pick.names.length;
      if (k > 1 && !whole && !unlisted) continue;
      let label = k === 1 ? single : whole?.slice(0, 2).join('/');
      if (person) {
        const names = label
          .split(/音(?=[^音]*[（(]人名)/u)
          .map((s) => s.replace(/[（(]人名[）)]/gu, ''));
        label = { 人物: names, 候选: pick?.names };
      } else if (unlisted) {
        label = {
          疑似音译: pick.sounds,
          史籍同音候选: pick.names,
          也可能表意: [...form].map(
            (c) =>
              engine.senses.reading(c)[0].zh?.[0] ||
              engine.senses.details(c)?.keyword,
          ),
        };
      }
      const score =
        best[i].score +
        (k === 1 ? 0 : unlisted ? 0.6 : k - 1 + (person ? 0.4 : 0));
      if (!best[i + k] || best[i + k].score < score)
        best[i + k] = { score, previous: i, label };
    }
  }
  const rows = [];
  for (let i = chars.length; i > 0; i = best[i].previous)
    rows.push(best[i].label);
  return { rows: rows.reverse() };
}
