import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTranslator } from '../lib/core.mjs';
import { entry, reconcileQuantity } from '../lib/bilingual.mjs';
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

test('short quantities do not inherit the gloss or reverse key of a longer form', () => {
  for (const [short, zh, en, long, longZh, longEn] of [
    ['𘕕𗤒', '三年', 'three years', '𗰗𘕕𗤒', '十三年', 'thirteen years'],
    ['𘈩𗤒', '一年', 'one year', '𗰗𘈩𗤒', '十一年', 'eleven years'],
    ['𗤁𗍬', '六兩', 'six taels', '𗰗𗤁𗍬', '十六兩', 'sixteen taels'],
    ['𘈩𗿳', '一時', "one o'clock", '𗰗𘈩𗿳', '十一時', "eleven o'clock"],
    ['𗰗𗥃', '十四', 'fourteen', '𗍫𗰗𗥃', '二十四', 'twenty four'],
    ['𗰗𘉋', '十八', 'eighteen', '𗍫𗰗𘉋', '二十八', 'twenty eight'],
    ['𗰗𘈩', '十一', 'eleven', '𗍫𗰗𘈩', '二十一', 'twenty one'],
  ]) {
    for (const [lang, gloss, other] of [
      ['zh', zh, longZh],
      ['en', en, longEn],
    ]) {
      assert.equal(engine.analyze(short, 'txg-' + lang).translation.toLowerCase().split('; ')[0], gloss);
      assert.equal(engine.analyze(long, 'txg-' + lang).translation.toLowerCase(), other);
      assert.ok(engine.senses.lookup(short)[lang].includes(gloss));
      assert.ok(!engine.senses.exact(other).some((r) => r.form === short));
      assert.ok(engine.senses.exact(gloss).some((r) => r.form === short));
    }
  }
  assert.equal(engine.analyze('三年', 'zh-txg').translation, '𘕕𗤒');
  assert.equal(engine.analyze('three years', 'en-txg').translation, '𘕕𗤒');
  assert.equal(engine.analyze('十三年', 'zh-txg').translation, '𗰗𘕕𗤒');
  assert.equal(engine.analyze('thirteen years', 'en-txg').translation, '𗰗𘕕𗤒');
});

test('require a matching longer dictionary witness; leave unrelated words and raw data alone', () => {
  const row = ['𗍫𗤒', '十二年', 'Twelve years', 'reading'];
  const byForm = new Map();
  assert.equal(reconcileQuantity(row, byForm), row);
  byForm.set('𗰗𗍫𗤒', ['𗰗𗍫𗤒', '十二年', 'a dozen years']);
  assert.equal(reconcileQuantity(row, byForm), row);
  byForm.set('𗰗𗍫𗤒', ['𗰗𗍫𗤒', '十二年', 'Twelve years']);
  assert.deepEqual(reconcileQuantity(row, byForm), ['𗍫𗤒', '二年', 'two years', 'reading']);
  assert.equal(row[1], '十二年');
  assert.deepEqual(engine.senses.lookup('𘊝𗤳').zh, ['百姓']);
});
