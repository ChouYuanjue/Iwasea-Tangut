// Approximate open syllables, not a reversible spelling. A reconstruction may
// start with a glottal onset (.) or contain a medial glide (j) before a vowel.
const roman = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const onset = { c: 'k', h: 'x', f: 'ph', v: 'b', q: 'kh', x: 's', j: 'dzj', y: 'j', sh: 'sj', ch: 'tsh' };
const vowel = { i: 'ji', y: 'ji', e: 'je', a: 'ja', o: 'jo', u: 'ju' };

export function nameWriter(dictionary) {
  const index = new Map();
  // Use the same reading as the independent index for polyphonic characters.
  const rows = new Map(dictionary.map((r) => [r.Character, r]));
  for (const r of rows.values()) {
    if (typeof r?.Phonetics !== 'string' || !/^\p{Script=Tangut}$/u.test(r.Character)) continue;
    const key = roman(r.Phonetics)
      .replace(/^\./u, '')
      .replace(/[12]$/u, '')
      .replaceAll('ɨ', 'i')
      .replaceAll('ǝ', 'e')
      .replaceAll('ŋ', 'ng');
    if (/^[a-z]+$/.test(key) && !index.has(key)) index.set(key, r.Character);
  }
  return (spelling) => {
    const text = roman(spelling).replace(/[- '’]/gu, '');
    if (!/^[a-z]{2,24}$/.test(text)) return '';
    // Minimize substitutions over the whole name: a greedy coda can swallow
    // the onset of the next syllable. Never drop an unrenderable syllable.
    const best = [];
    best[text.length] = { cost: 0, form: '' };
    for (let i = text.length - 1; i >= 0; i--) {
      const tryKey = (key, n, penalty) => {
        const tail = best[i + n],
          glyph = index.get(key);
        if (!tail || !glyph) return;
        const cost = 1 + penalty + tail.cost;
        if (!best[i] || cost < best[i].cost) best[i] = { cost, form: glyph + tail.form };
      };
      for (let n = 1; n <= Math.min(6, text.length - i); n++) {
        const chunk = text.slice(i, i + n);
        tryKey(chunk, n, 0);
        if (chunk.startsWith('y')) tryKey('j' + chunk.slice(1), n, 0.1);
        const m = chunk.match(/^([^aeiouy]*)([aeiouy])$/u);
        if (m) {
          const c = onset[m[1]] || m[1],
            v = m[2] === 'y' ? 'i' : m[2];
          tryKey(c + v, n, 0.2);
          tryKey(c + vowel[v], n, 0.4);
          tryKey(c + v + 'r', n, 0.6);
          tryKey(c + vowel[v] + 'r', n, 0.8);
          if (!c && v === 'e') tryKey('jer', n, 1);
        }
      }
      if (!/[aeiou]/u.test(text[i])) {
        const c = onset[text[i]] || text[i];
        for (const v of ['e', 'i', 'a', 'u', 'er']) tryKey(c + v, 1, 2);
      }
    }
    return best[0] ? '〈' + best[0].form + '〉' : '';
  };
}
