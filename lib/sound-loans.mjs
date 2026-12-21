// Open-syllable approximation of a proper name. Only actual dictionary
// characters leave the writer. The reader looks up their pronunciations.
const roman = (s) =>
  s
    .normalize('NFD')
    .replace(/\p{M}|[12]/gu, '')
    .replaceAll('ɨ', 'i')
    .replaceAll('ǝ', 'e')
    .replaceAll('ŋ', 'ng')
    .toLowerCase();
export function nameWriter(dictionary) {
  const index = new Map();
  for (const r of dictionary) {
    if (typeof r?.Phonetics !== 'string' || !/^\p{Script=Tangut}$/u.test(r.Character)) continue;
    const key = roman(r.Phonetics);
    if (/^[a-z]+$/.test(key) && !index.has(key)) index.set(key, r.Character);
  }
  return (spelling) => {
    const text = roman(spelling).replace(/[- ']/gu, '');
    if (!/^[a-z]{2,24}$/.test(text)) return '';
    let result = '';
    for (let i = 0; i < text.length; ) {
      let n = Math.min(5, text.length - i);
      while (n > 0 && !index.has(text.slice(i, i + n))) n--;
      if (n) {
        result += index.get(text.slice(i, i + n));
        i += n;
        continue;
      }
      const c = text[i++].replace('v', 'b').replace('f', 'ph').replace('c', 'k');
      const fallback = [c, c + 'e', c + 'i', c + 'a', c + 'u'].find((k) => index.has(k));
      if (!fallback) return '';
      result += index.get(fallback);
    }
    return result ? '〈' + result + '〉' : '';
  };
}
