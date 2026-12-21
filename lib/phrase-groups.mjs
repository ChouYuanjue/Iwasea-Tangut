// Spaces mark phrase boundaries. Inside each phrase use ordinary Tangut
// words, including the directional postposition for a goal of motion.
export const grouping = `Translate into Tangut through a compact plan. Split the source in ORIGINAL order into exact contiguous spans, including all small words. Concatenating spans must reproduce the input ignoring spaces and punctuation. One span per noun phrase or predicate. Put every verb in its own predicate phrase separated from the object even when adjacent in Chinese. Include Chinese classifiers and articles in the noun span, never as nouns. Include a possessive pronoun as its own word inside its noun phrase. Use one predicate for auxiliaries with their verb, e.g. use words ["not|不","go|去","can|能"] for inability to go. For possession put the owner in agent, the owned thing in object and have in predicate. For separable verbs keep spans contiguous and in original order, put the whole phrasal verb in the predicate lookup. Do not use name: for descriptive labels of tools. Do not include articles, to before recipients, or conjunctions in lookup words. Keep the preposition from as a final word inside its starting-place phrase. No separate perfective or past marker if the time is already clear. Respect the main predicate and its agent. Separate coordinated objects, including the conjunction in the second span. Keep possessors attached. Each clause has one predicate group. Use goal only for a destination or transfer recipient (the writer adds towards), object for the things affected. Express a circumstance restricting when an action applies as a conditional pair. For each phrase give words in Tangut order as short bilingual dictionary queries "English lemma|中文", one per component. Use elementary words only. Describe unfamiliar nouns by distinctive function, medium and head class as ONE phrase. Retain modifiers, number, tense, mood and negation. Never translate an article or conjunction separately. For a modern device use its standard English noun as ONE query, without decomposing it. A leading eligibility restriction (for cases where, when, 如遇) belongs in a separate condition clause, never attach its negative to the main verb. Do not put and in its own span. Proper names of people or cities MUST use one query "name:romanized spelling|专名" instead of a generic person, place or translation. No glyphs.`;

const owners = new Map(
  Object.entries({
    its: 'it',
    my: 'I',
    your: 'you',
    his: 'he',
    her: 'she',
    our: 'we',
    their: 'they',
    我: 'I',
    你: 'you',
    他: 'he',
    她: 'she',
    我们: 'we',
    我們: 'we',
    他们: 'they',
    他們: 'they',
  }),
);
const classifier = /^(?:classifier(?: for [^|]+)?|measure word)(?:\||$)/iu;
function addOwner(span, words, role, group) {
  if (role === 'predicate' || words.some((w) => /^(?:of|genitive)$/iu.test(w.term))) return;
  const noun = span.trim().replace(/^(?:(?:and|to)\s+|[和与與及])/iu, '');
  const owner = noun.match(/^(?:(my|your|his|her|our|their|its)\s+|([我你他她][们們]?)的)/iu);
  if (!owner || !/^[\p{L}]/u.test(noun.slice(owner[0].length))) return;
  const key = (owner[1] || owner[2]).toLowerCase(),
    term = owners.get(key);
  if (!term) return;
  const first = words[0].term.toLowerCase();
  if (
    owners.get(first) === term ||
    first === key ||
    first === term.toLowerCase() ||
    (first === 'me' && term === 'I')
  ) {
    if (words.length === 1) return;
    words.shift();
  }
  words.unshift({ term, role, group }, { term: 'genitive', role, group });
  return true;
}
const normalize = (s) => s.toLowerCase().replace(/[\s\p{P}]/gu, '');
// Models sometimes pre-order spans as SOV. Realign only within the current
// clause, requiring an unambiguous tiling; never infer or delete content.
function inSourceOrder(phrases, remaining) {
  if (phrases.some((p) => typeof p?.span !== 'string')) return null;
  const parts = phrases.map((p) => normalize(p.span));
  if (remaining.startsWith(parts.join(''))) return phrases;
  if (parts.some((s) => !s)) return null;
  const pending = new Set(phrases.keys()),
    ordered = [];
  while (pending.size) {
    const possible = [...pending].filter((i) => remaining.startsWith(parts[i]));
    if (possible.length !== 1) return null;
    const [i] = possible;
    ordered.push(phrases[i]);
    pending.delete(i);
    remaining = remaining.slice(parts[i].length);
  }
  return ordered;
}
export function expandPlan(source, plan) {
  if (!Array.isArray(plan?.clauses) || !plan.clauses.length || plan.clauses.length > 12) return null;
  let copy = '';
  const clauses = [];
  for (const c of plan.clauses) {
    if (!Array.isArray(c?.phrases) || !c.phrases.length || c.phrases.length > 24) return null;
    const spans = inSourceOrder(c.phrases, normalize(source).slice(normalize(copy).length));
    if (!spans) return null;
    const phrases = [];
    const first = spans[0];
    const restrict =
      plan.clauses.length === 1 &&
      ['other', 'condition', 'time'].includes(first?.role) &&
      /^(?:for (?:an? |the )?(?:un\w+|missing|invalid|unknown|unsupported|incomplete)\b|if\b|when\b|如果|若|如遇|当.+时)/iu.test(
        first.span,
      ) &&
      spans.some((p) => p?.role === 'predicate');
    for (const [group, p] of spans.entries()) {
      if (typeof p?.span !== 'string' || !p.span.trim() || !Array.isArray(p.words)) return null;
      copy += p.span;
      // Punctuation and auxiliary do in a question already have a surface
      // realization. A lexical question or negative auxiliary is not empty.
      if (/^[,，.;；。!?！？]+$/u.test(p.span.trim())) continue;
      if (
        group === 0 &&
        /^(?:does|do|did)$/iu.test(p.span.trim()) &&
        /[?？]$/u.test(source) &&
        spans.slice(1).some((q) => q?.role === 'predicate') &&
        p.words.every((w) => typeof w === 'string' && /^(?:question|do|auxiliary)(?:\||$)/iu.test(w))
      )
        continue;
      if (
        /^(and|和|与|與|及)$/iu.test(p.span.trim()) &&
        ['object', 'agent', 'goal'].includes(phrases.at(-1)?.role) &&
        spans[group + 1]?.role === phrases.at(-1).role
      )
        continue;
      // A classifier may be split off by the planner. Accept only a
      // classifier before a noun, not empty content or a stand-alone numeral.
      if (
        p.words.every((w) => typeof w === 'string' && classifier.test(w)) &&
        /^(?:台|臺|部|辆|輛|架|个|個|本|张|張|件|封|支|枝|朵)$/u.test(p.span.trim()) &&
        spans.slice(group + 1, group + 3).some((q) => ['agent', 'object', 'goal'].includes(q?.role))
      )
        continue;
      if (!p.words.length || p.words.length > 10) return null;
      const words = [];
      for (const w of p.words) {
        if (typeof w !== 'string' || !w.trim()) return null;
        let [term, zh] = w.split('|').map((x) => x.trim());
        if (!term) return null;
        // These functions are already realized by phrase boundaries, links
        // and the directional suffix. Do not look up a second lexical sense.
        if (p.words.length > 1) {
          if (/^(?:the|a|an)$/iu.test(term) || classifier.test(term)) continue;
          if (/^and$/iu.test(term) && /^(?:and\b|[和与與及])/iu.test(p.span)) continue;
          if (p.role === 'goal' && /^(?:to|toward|towards)$/iu.test(term)) continue;
          if (((restrict && !group) || c.link === 'condition') && /^(?:for|if)$/iu.test(term)) continue;
          if (/^(?:genitive|possessive|of|'s)$/iu.test(term)) {
            if (/['’]s\s+|的|\bof\b/iu.test(p.span)) term = 'genitive';
            else if (/\b(?:my|your|his|her|our|their|its)\b/iu.test(p.span)) continue;
          }
        }
        words.push({ term, zh, role: p.role, group, span: p.span });
      }
      if (!words.length) return null;
      if (p.role === 'predicate' && /^被/u.test(p.span) && !words.some((w) => w.term === 'passive'))
        words.push({ term: 'passive', role: p.role, group });
      if (
        p.role === 'predicate' &&
        /了[。！？,，]?$/u.test(p.span) &&
        !words.some((w) => /^(?:already|perfective|past|not)$/iu.test(w.term))
      )
        words.push({ term: 'perfective', role: p.role, group });
      if (
        p.role !== 'predicate' &&
        words.length > 1 &&
        !/\b(?:my|your|his|her|our|their|its)\b/iu.test(p.span) &&
        !/['’]s\s+|的/u.test(p.span)
      ) {
        const modifiers = /^(?:configured|unrecognized|expensive|small|big|new|old)$/iu;
        words.sort((a, b) => Number(modifiers.test(b.term)) - Number(modifiers.test(a.term)));
      }
      // Some plans split the determiner from the noun. Rejoin before
      // moving phrases, but never turn a separate recipient into an owner.
      const prev = phrases.at(-1);
      if (prev?.role === 'other' && prev.words.length === 1 && ['agent', 'object', 'goal'].includes(p.role)) {
        const key = prev.words[0].span?.trim().toLowerCase();
        if (key && /^(?:my|your|his|her|their|our|its|[我你他她][們们]?的)$/u.test(key)) {
          const joined = key + (/的$/u.test(key) ? '' : ' ') + p.span;
          if (addOwner(joined, words, p.role, group)) phrases.pop();
        }
      }
      addOwner(p.span, words, p.role, group);
      // A marked possessor stays inside its noun group, even in a list.
      if (
        words.length > 1 &&
        /(?:['’]s\s+|的)/iu.test(p.span) &&
        !words.some((w) => /^(?:of|genitive)$/iu.test(w.term))
      ) {
        const owner = p.span.split(/['’]s\s+|的/iu)[0].toLowerCase();
        const pos = words.findIndex(
          (w) =>
            !/^(?:big|small|huge|new|old|expensive|configured|unrecognized|built-in)$/iu.test(w.term) &&
            (owner.endsWith(w.term.toLowerCase().replace(/^name:/u, '')) ||
              Boolean(w.zh && owner.endsWith(w.zh))),
        );
        if (pos >= 0 && pos < words.length - 1)
          words.splice(pos + 1, 0, { term: 'genitive', role: p.role, group });
      }
      if (restrict && group === 0) clauses.push({ link: 'condition', units: words, end: '；' });
      else phrases.push({ role: p.role, words });
    }
    if (!phrases.length) return null;
    // A modal is not a second event. Keep it with its verb, allowing the
    // complete predicate to move as a single group after the object.
    for (let j = phrases.length - 2; j >= 0; j--) {
      const modal = phrases[j],
        verb = phrases[j + 1];
      if (
        modal.role !== 'predicate' ||
        verb.role !== 'predicate' ||
        !modal.words.every((w) => /^(?:must|can|will|should|need|not)$/iu.test(w.term))
      )
        continue;
      const group = verb.words[0].group;
      const aux = modal.words.map((w) => ({ ...w, group }));
      verb.words = [
        ...aux.filter((w) => /^not$/iu.test(w.term)),
        ...verb.words,
        ...aux.filter((w) => !/^not$/iu.test(w.term)),
      ];
      phrases.splice(j, 1);
    }
    // Move complete groups only in a simple, single-predicate clause.
    const rank = { time: 0, agent: 1, other: 2, object: 3, goal: 4, predicate: 5 };
    if (phrases.filter((x) => x.role === 'predicate').length === 1)
      phrases.sort((a, b) => rank[a.role] - rank[b.role]);
    const units = phrases.flatMap((p) => p.words);
    if (units.length > 28) return null;
    clauses.push({ link: restrict ? 'conditionalResult' : c.link, end: c.end, units });
  }
  return clauses.length <= 12 && normalize(copy) === normalize(source) ? { clauses } : null;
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
  if (!/〈\p{Script=Tangut}+〉|「\p{Script=Tangut}+」|\p{Script=Tangut}\s+\p{Script=Tangut}/u.test(source))
    return;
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
