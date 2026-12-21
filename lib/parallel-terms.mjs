// Derive short concordance hints from repeated co-occurrence across different
// manuscript lines. No user text, model output, or evaluation data is indexed.
const terms = (text, script) => {
  const keys = new Set();
  for (const run of text.match(script) || []) {
    const chars = [...run];
    for (let i = 0; i < chars.length; i++)
      for (let j = i + 2; j <= Math.min(i + 6, chars.length); j++) keys.add(chars.slice(i, j).join(''));
  }
  return keys;
};
const sourceTerms = (text) => terms(text, /\p{Script=Tangut}+/gu);
const glossTerms = (text) => terms(text, /\p{Script=Han}+/gu);

export function parallelTerms(passages) {
  const index = new Map(),
    frequency = new Map(),
    seen = new Set(),
    targets = [];
  for (const { txg, zh } of passages) {
    if (!zh || !txg || seen.has(txg)) continue;
    seen.add(txg);
    const glosses = glossTerms(zh);
    for (const key of glosses) frequency.set(key, (frequency.get(key) || 0) + 1);
    for (const key of sourceTerms(txg)) {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(targets.length);
    }
    targets.push(glosses);
  }
  const hints = [];
  for (const [form, ids] of index) {
    if (ids.length < 4) continue;
    // Require near-bidirectional agreement. A boilerplate phrase occurring
    // with many unrelated words does not identify any one of them.
    const options = [...targets[ids[0]]].filter(
      (term) => frequency.get(term) <= ids.length * 1.5 && ids.every((i) => targets[i].has(term)),
    );
    const maximal = options.filter((t) => !options.some((other) => other !== t && other.includes(t)));
    if (maximal.length !== 1) continue;
    const [parallel] = maximal;
    if ([...form].length !== parallel.length) continue;
    hints.push({ form, parallel, lines: ids.length });
  }
  return (text) => {
    const matches = hints.filter((h) => text.includes(h.form));
    return matches
      .filter((h) => !matches.some((k) => k !== h && k.form.includes(h.form)))
      .sort((a, b) => b.form.length - a.form.length)
      .slice(0, 8);
  };
}
