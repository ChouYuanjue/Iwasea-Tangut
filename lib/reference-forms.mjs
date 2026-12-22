export function referenceForms(dictionary) {
  const chars = new Map(
    dictionary.map((r) => [String(r['Li Fanwen Number']), r.Character]),
  );
  const links = new Map();
  for (const row of dictionary) {
    const number = /^see (\d+)\b/iu.exec(row.Meaning)?.[1];
    if (number && chars.has(number))
      links.set(row.Character, chars.get(number));
  }
  return links;
}

export function expand(source, words, engine) {
  const a = [...source],
    alts = new Map();
  if (!engine.referenceForms?.size) return words;
  for (let i = 0; i < a.length; i++) {
    const target = engine.referenceForms.get(a[i]);
    if (!target) continue;
    for (let j = Math.max(0, i - 7); j <= i; j++) {
      const slice = a.slice(j, j + 8);
      slice[i - j] = target;
      for (const match of engine.senses.matches(slice.join(''))) {
        const n = [...match.form].length;
        if (j + n <= i || !slice.join('').startsWith(match.form)) continue;
        const form = a.slice(j, j + n).join('');
        if (!words.some((w) => w.form === form) && match.zh.length)
          alts.set(form, { ...match, form, via: match.form });
      }
    }
  }
  return alts.size ? [...words, ...alts.values()] : words;
}
