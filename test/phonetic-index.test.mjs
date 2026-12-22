import test from 'node:test';
import assert from 'node:assert/strict';
import { detect } from '../lib/phonetic.mjs';

test('an exact reading takes precedence over nearby names', () => {
  const glyph = { A: ['zi', 1, 1, {zi: 1}, []], B: ['xia', 1, 1, {xia: 1}, []] };
  const model = { glyph, bias: 1, weight: {}, lex: {
    'zi xia': [['子夏', 1, false]],
    'zi xi': [['子西', 100, false]],
    'li xia': [['李夏', 100, false]],
    'zi': [['子', 100, false]]
  }};
  const read = () => detect('AB', model)[0].names;
  assert.deepEqual(read(), ['子夏']);
  delete model.lex['zi xia'];
  assert.deepEqual(read(), ['子西']);
  assert.deepEqual(read(), ['子西']);
});
