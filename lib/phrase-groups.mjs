// Spaces mark phrase boundaries. Inside each phrase use ordinary Tangut
// words, including the directional postposition for a goal of motion.
export const grouping = `Translate into Tangut through a compact plan. Split the source in ORIGINAL order into exact contiguous spans, including all small words. Concatenating spans must reproduce the input ignoring spaces and punctuation. One span per noun phrase or predicate. Put every verb in its own predicate phrase separated from the object even when adjacent in Chinese. Do not translate Chinese classifiers or articles as nouns. No separate perfective or past marker if the time is already clear. Respect the main predicate and its agent. Separate coordinated objects, including the conjunction in the second span. Keep possessors attached. Each clause has one predicate group. Use goal only for a destination or transfer recipient (the writer adds towards), object for the things affected. Express a circumstance restricting when an action applies as a conditional pair. For each phrase give words in Tangut order as short bilingual dictionary queries "English lemma|中文", one per component. Use elementary words only. Describe unfamiliar nouns by distinctive function, medium and head class as ONE phrase. Retain modifiers, number, tense, mood and negation. Never translate an article or conjunction separately. For a modern device use its standard English noun as ONE query, without decomposing it. A leading eligibility restriction (for cases where, when, 如遇) belongs in a separate condition clause, never attach its negative to the main verb. Do not put and in its own span. Proper names of people or cities MUST use one query "name:romanized spelling|专名" instead of a generic person, place or translation. No glyphs.`;

const normalize = (s) => s.toLowerCase().replace(/[\s\p{P}]/gu, '');
export function expandPlan(source, plan) {
  if (!Array.isArray(plan?.clauses) || !plan.clauses.length || plan.clauses.length > 12) return null;
  let copy = '';
  const clauses = [];
  for (const c of plan.clauses) {
    if (!Array.isArray(c?.phrases) || !c.phrases.length || c.phrases.length > 24) return null;
    const phrases = [];
    const first = c.phrases[0];
    const restrict =
      plan.clauses.length === 1 &&
      first?.role === 'other' &&
      /^(?:for (?:an? |the )?(?:un\w+|missing|invalid|unknown|unsupported|incomplete)\b|if\b|when\b|如果|若|如遇|当.+时)/iu.test(
        first.span,
      ) &&
      c.phrases.some((p) => p?.role === 'predicate');
    for (const [group, p] of c.phrases.entries()) {
      if (typeof p?.span !== 'string' || !p.span.trim() || !Array.isArray(p.words)) return null;
      copy += p.span;
      if (
        /^(and|和|与|與|及)$/iu.test(p.span.trim()) &&
        phrases.at(-1)?.role === 'object' &&
        c.phrases[group + 1]?.role === 'object'
      )
        continue;
      if (!p.words.length || p.words.length > 10) return null;
      const words = [];
      for (const w of p.words) {
        if (typeof w !== 'string' || !w.trim()) return null;
        const [term, zh] = w.split('|').map((x) => x.trim());
        if (!term) return null;
        words.push({ term, zh, role: p.role, group });
      }
      if (p.role !== 'predicate' && words.length > 1) {
        const modifiers = /^(?:configured|unrecognized|expensive|small|big|new|old)$/iu;
        words.sort((a, b) => Number(modifiers.test(b.term)) - Number(modifiers.test(a.term)));
      }
      // A marked possessor stays inside its noun group, even in a list.
      if (
        words.length > 1 &&
        /(?:['’]s\s+|的)/iu.test(p.span) &&
        !words.some((w) => /^(?:of|genitive)$/iu.test(w.term))
      ) {
        const owner = p.span.split(/['’]s\s+|的/iu)[0].toLowerCase();
        const pos = words.findIndex(
          (w) => owner.endsWith(w.term.toLowerCase()) || Boolean(w.zh && owner.endsWith(w.zh)),
        );
        if (pos >= 0 && pos < words.length - 1)
          words.splice(pos + 1, 0, { term: 'genitive', role: p.role, group });
      }
      if (restrict && group === 0) clauses.push({ link: 'condition', units: words, end: '；' });
      else phrases.push({ role: p.role, words });
    }
    // Move complete groups only in a simple, single-predicate clause.
    const rank = { time: 0, agent: 1, other: 2, object: 3, goal: 4, predicate: 5 };
    if (phrases.filter((x) => x.role === 'predicate').length === 1)
      phrases.sort((a, b) => rank[a.role] - rank[b.role]);
    const units = phrases.flatMap((p) => p.words);
    if (units.length > 28) return null;
    clauses.push({ link: restrict ? 'conditionalResult' : c.link, end: c.end, units });
  }
  return normalize(copy) === normalize(source) ? { clauses } : null;
}

export function renderGroups(slots, word) {
  const phrases = [];
  for (const slot of slots) {
    const prev = phrases.at(-1);
    if (!prev || !Number.isInteger(slot.group) || prev.group !== slot.group || prev.role !== slot.role)
      phrases.push({ group: slot.group, role: slot.role, text: '' });
    phrases.at(-1).text += word(slot);
  }
  return phrases
    .map((p, i) => {
      const goal = p.role === 'goal' && phrases[i + 1]?.role !== 'goal' && !p.text.endsWith('𗏣');
      const list = i > 0 && ['goal', 'object', 'agent'].includes(p.role) && phrases[i - 1].role === p.role;
      return (i ? (list ? '、' : ' ') : '') + p.text + (goal ? '𗏣' : '');
    })
    .join('');
}

export function phraseEvidence(source, senses) {
  if (!/[〈「、𗏣]/u.test(source) && !/^.*\s.*\s/u.test(source)) return;
  if (!/[〈「]|\p{Script=Tangut}\s+\p{Script=Tangut}/u.test(source)) return;
  return source
    .match(/\p{Script=Tangut}+|[^\s\p{Script=Tangut}]+/gu)
    .map((x) =>
      /\p{Script=Tangut}/u.test(x)
        ? [
            x,
            senses.reading(x).map((w) => [w.form, ...(w.en || []).slice(0, 4), ...(w.zh || []).slice(0, 4)]),
          ]
        : x,
    );
}
