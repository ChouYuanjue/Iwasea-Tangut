import {referenceForms} from './reference-forms.mjs';
import { bilingual } from './bilingual.mjs';
import { readFile } from 'node:fs/promises';
import { createTranslator } from '../public/translator.mjs';
import { parallelTerms } from './parallel-terms.mjs';
import { concordance } from './concordance.mjs';
import { buildSenseIndex } from './character-grounding.mjs';
export async function loadTranslator(
  extraPath = process.env.TANGUT_DICTIONARY,
  referencePath = process.env.IWASEA_CHARACTER_REFERENCE,
) {
  const read = async (n) =>
    JSON.parse(await readFile(new URL('../public/data/' + n + '.json', import.meta.url), 'utf8'));
  const [passages, lexicon, fold, readings, en, englishReadings, extra] = await Promise.all(
    ['passages', 'lexicon', 'search-fold', 'readings', 'english-lexicon', 'english-readings']
      .map(read)
      .concat(extraPath ? readFile(extraPath, 'utf8').then((t) => JSON.parse(t.replace(/^\uFEFF/, ''))) : []),
  );
  const entries = await bilingual();
  const engine = createTranslator({
    passages,
    lexicon,
    fold,
    readings,
    englishLexicon: en.records,
    englishReadings,
    extra: extra || [],
  });
  let dictionary = [];
  try {
    dictionary = JSON.parse(
      await readFile(
        referencePath || new URL('../.resources/character-reference.json', import.meta.url),
        'utf8',
      ),
    );
  } catch (e) {
    if (referencePath || e.code !== 'ENOENT') throw e;
  }
  try {
    const data = await readFile(new URL('../.resources/context-glosses.json', import.meta.url), 'utf8');
    engine.contextGlosses = JSON.parse(data);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  engine.referenceForms=referenceForms(dictionary);
  engine.parallelTerms = parallelTerms(passages);
  engine.concordance = concordance(passages, englishReadings);
  engine.senses = buildSenseIndex({
    dictionary,
    wiki: en.records,
    zh: lexicon,
    fold,
    bilingual: entries,
    extra: extra || [],
  });
  // Retain the original wording and grammar evidence for the clause repair path.
  const base = buildSenseIndex({ dictionary, wiki: en.records, zh: lexicon, fold, extra: extra || [] });
  engine.senses.base = base;
  const syntax = JSON.parse(await readFile(new URL('./mica-syntax.json', import.meta.url), 'utf8')).forms;
  engine.senses.usage = (form) =>
    syntax[form]?.filter(([pattern]) => /^(ADP|PART|SCONJ|CCONJ|AUX):/.test(pattern)).slice(0, 2);
  base.usage = engine.senses.usage;
  const analyze = engine.analyze;
  engine.analyze = (text, direction) => {
    const result = analyze(text, direction);
    if (result.translation || /[?？!！]/u.test(text)) return result;
    const [from, to] = result.direction.split('-');
    const key = text.trim().replace(/[。.]$/u, '');
    if (from !== 'txg' && /^[a-z]$/iu.test(key)) return result;
    const forms = from === 'txg' ? [engine.senses.lookup(key, to)].filter(Boolean) : engine.senses.exact(key, from);
    const choices = forms.flatMap((r) => {
      const gloss = from === 'txg' ? r[to] : r[from];
      if (!gloss?.length) return [];
      const value = to === 'txg' ? r.form : gloss.join(to === 'zh' ? '；' : '; ');
      const source = { kind: 'reference', ref: r.ref };
      return [{ value, gloss: gloss.join('; '), source }];
    });
    if (!choices.length) return result;
    return {
      ...result,
      kind: 'lexeme',
      translation: choices[0].value,
      alternatives: choices.slice(1).map((c) => c.value),
      segments: [{ text: key, type: 'word', choices }],
      unknown: [],
    };
  };
  engine.stats.compoundRows = entries.filter((x) => [...x.txg].length > 1).length;
  engine.stats.characterReferenceRows = dictionary.length;
  engine.stats.groundedForms = engine.senses.size;
  return engine;
}
