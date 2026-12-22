import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceForms, expand } from '../lib/reference-forms.mjs';
import { readingPlan } from '../lib/ordered-reading.mjs';
import { detect } from '../lib/phonetic.mjs';
import { resolveReading } from '../lib/resolve-reading.mjs';

function fixture() {
  const reference = referenceForms([
    {
      Character: '𗴩',
      'Li Fanwen Number': '1505',
      Meaning: 'See 1493 (to die)',
    },
    { Character: '𗴨', 'Li Fanwen Number': '1493', Meaning: 'die' },
  ]);
  const senses = {
    base: {},
    details: () => ({}),
    reading: () => [{ zh: ['字'], en: [] }],
    matches: (text) =>
      text.includes('𗴨𘐩') ? [{ form: '𗴨𘐩', zh: ['喪葬'] }] : [],
  };
  return { referenceForms: reference, senses };
}
test('resolve cross references inside compounds, keeping the original span', () => {
  const e = fixture();
  assert.equal(expand('𗴩', [], e).length, 0);
  const alt = expand('𗔀𗴩𘐩', [], e);
  assert.deepEqual(alt, [{ form: '𗴩𘐩', via: '𗴨𘐩', zh: ['喪葬'] }]);
  const existing = [{ form: '𗴩𘐩', zh: ['旧义'] }];
  assert.equal(expand('𗴩𘐩', existing, e), existing);
});
test('a full name consumes its syllables once', () => {
  const e = fixture();
  const rows = readingPlan(
    '𗭴𘏞𗔀𗴩𘐩',
    expand('𗭴𘏞𗔀𗴩𘐩', [{ form: '𗭴𘏞', zh: ['王褒(人名)音楊寶(人名)'] }], e),
    e,
  ).rows;
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].人物, ['王褒', '楊寶']);
  assert.equal(rows[2], '喪葬');
});
test('context distinguishes identical phonetic spans without a character name table', () => {
  const model = {
    weight: { 'ctx1𘒣': 5 },
    bias: -3,
    glyph: {
      '𘕘': ['a', 0, 0, { zi: 1 }, ''],
      '𘒂': ['b', 0, 0, { xia: 1 }, ''],
    },
    lex: { 'zi xia': [['子夏', 2]] },
  };
  assert.deepEqual(detect('𘕘𘒂𘒣', model)[0].names, ['子夏']);
  assert.deepEqual(detect('𘕘𘒂𗔀', model), []);
});
test('failed review or unsupported book title keeps initial reading', async () => {
  for (const ask of [
    async () => {
      throw Error('provider');
    },
    async () => ({ translation: '《逸书》曰' }),
  ])
    assert.equal(
      await resolveReading('𗴩𘐩', fixture(), '原译', ask, {}),
      undefined,
    );
});
