import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTranslator } from '../lib/core.mjs';
import { entry } from '../lib/bilingual.mjs';
import { buildSenseIndex } from '../lib/character-grounding.mjs';
import { groundedDraft } from '../lib/grounded-draft.mjs';

const engine = await loadTranslator();

test('compound lookup works in both directions without a model, with traditional folding', () => {
  assert.equal(engine.stats.compoundRows, 18228);
  for (const [source, direction, expected] of [
    ['治国', 'zh-txg', '𗂧𘇚'],
    ['𗂧𘇚', 'txg-zh', '治國'],
    ['govern', 'en-txg', '𗂧𘇚'],
    ['𗂧𘇚', 'txg-en', 'govern'],
    ['buy', 'en-txg', '𗗣𗟨'],
    ['book', 'en-txg', '𗺉𗹳'],
    ['昨日', 'zh-txg', '𘁇𗾞'],
  ]) {
    const r = engine.analyze(source, direction);
    assert.equal(r.translation, expected);
    assert.equal(r.kind, 'lexeme');
    assert.equal(r.segments[0].choices[0].source.ref, 'tangutdata');
  }
  assert.equal(engine.analyze('buy?', 'en-txg').translation, '');
  assert.equal(engine.analyze('the', 'en-txg').translation, '');
});

test('phonetic candidates do not become literal dictionary senses', () => {
  const r = entry(['𗌃', '1.冬【董】【东】', 'winter']);
  assert.deepEqual(r.zh, ['冬']);
  assert.deepEqual(r.names, ['董', '东']);
  assert.equal(entry(['𗓱～𗌭', '', ''], true), null);
  assert.deepEqual(entry(['𗁗𘀄', '明玉(番姓)', 'Mingyu (Japanese surname)'], true).en, []);
});

test('overlapping alternatives survive, but not across whitespace or punctuation', () => {
  const s = engine.senses;
  assert.deepEqual(
    s.matches('𗂧𘇚𘞂').map((r) => r.form),
    ['𗂧𘇚', '𘇚𘞂'],
  );
  assert.deepEqual(s.matches('𗂧 𘇚，𘞂'), []);
});

test('bilingual agreement outranks homonyms; extra words reach the sentence index', () => {
  const rows = [entry(['𗇝', '光', 'light']), entry(['𗕬', '轻', 'light'])];
  const s = buildSenseIndex({
    bilingual: rows,
    extra: [{ word: '𘝶𗦜', explanationCN: '自定义词', explanationEN: 'local entry' }],
  });
  assert.equal(s.find(['light', '轻'])[0].form, '𗕬');
  assert.equal(s.find(['自定义词'])[0].form, '𘝶𗦜');
  assert.deepEqual(s.reading('𘝶𗦜')[0].en, ['local entry']);
});

test('English rereading sees only the actual glyphs and independent Chinese evidence', async () => {
  const source = '𗂧𘇚𘞂𘝦𗫦 𘟙𗂸𗣫𗿒𗏴';
  const seen = [];
  const r = await groundedDraft(
    source,
    'txg-en',
    engine,
    async (m) => {
      const q = JSON.parse(m[1].content);
      seen.push(q);
      assert.equal(q.source, source);
      assert.ok(q.compounds.some((x) => x[0] === '𗂧𘇚'));
      assert.ok(q.compounds.some((x) => x[0] === '𘇚𘞂'));
      assert.equal(q.original, undefined);
      return JSON.stringify({ translation: seen.length === 1 ? '治国与学业。' : 'Government and learning.' });
    },
    () => assert.fail('unexpected fallback'),
  );
  assert.equal(seen[1].provisional, '治国与学业。');
  assert.equal(r.translation, 'Government and learning.');
});
