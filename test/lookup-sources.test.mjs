import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSenseIndex } from '../lib/character-grounding.mjs';
import { loadTranslator } from '../lib/core.mjs';

test('keep exact glosses beyond the sentence prompt budget and attribute by sense', () => {
  const en = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
  const s = buildSenseIndex({
    wiki: [{ txg: '𗬟', en }],
    extra: [{ word: '𗬟', explanationEN: 'parasol', explanationCN: '纸伞' }],
  });
  assert.equal(s.reading('𗬟')[0].en.length, 7);
  assert.equal(s.find(['parasol'])[0].en.length, 7);
  assert.deepEqual(s.exact('parasol')[0].en, ['parasol']);
  assert.equal(s.exact('parasol')[0].ref, 'extra');
  assert.equal(s.lookup('𗬟', 'zh').ref, 'extra');
  assert.equal(s.lookup('𗬟', 'en').ref, 'Wiktionary/en / extra');
  assert.equal(s.exact('a1')[0].ref, 'Wiktionary/en');
  assert.deepEqual(s.exact('parasol', 'zh'), []);
});

test('a complete term can have two removable prefixes but a fragment is not a term', () => {
  const s = buildSenseIndex({ wiki: [{ txg: '𗫡𘃪', en: ['to the end'] }] });
  assert.equal(s.exact('To the end')[0].form, '𗫡𘃪');
  for (const q of ['end', 'the end', 'to the', 'to']) assert.deepEqual(s.exact(q), []);
});

test('real terms can be looked up independently of other senses on their glyphs', async () => {
  const e = await loadTranslator();
  for (const [query, lang, expected] of [
    ['庚', 'zh', '𗯝'],
    ['临', 'zh', '𗀎'],
    ['to the end', 'en', '𗫡𘃪'],
  ]) {
    const r = e.analyze(query, lang + '-txg');
    assert.equal(r.translation, expected);
    assert.equal(r.segments[0].choices[0].source.ref, 'tangutdata');
    assert.equal(r.segments[0].choices[0].gloss.toLowerCase(), query);
  }
  assert.equal(e.analyze('𗘬', 'txg-zh').segments[0].choices[0].source.ref, 'tangutdata');
  assert.equal(e.analyze('to the end?', 'en-txg').translation, '');
});
