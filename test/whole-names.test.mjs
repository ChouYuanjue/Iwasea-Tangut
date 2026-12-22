import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIndex } from '../lib/whole-names.mjs';
import { wholeCandidates } from '../lib/phonetic.mjs';

test('whole names use code-point offsets, preserve attested words and tolerate missing indexes', () => {
  const data = Buffer.alloc(2 * 9 + 5 + 7);
  for (const [i, c] of [...'𗀀𗀁'].entries()) {
    const p = i * 9;
    data.writeUInt32LE(c.codePointAt(0), p);
    data[p + 4] = 1;
    data.writeUInt16LE('子夏'.charCodeAt(i), p + 5);
    data.writeUInt16LE(350, p + 7);
  }
  data[23] = 2;
  data.write('子夏', 26, 'utf16le');
  const index = parseIndex(data);
  const m = {
    weight: {},
    glyph: {},
    whole: { intercept: 1, weights: Array(19).fill(0) },
  };
  const read = (words = []) => wholeCandidates('𗀂𗀀𗀁', words, m, index);
  assert.deepEqual(
    read().map((x) => [x.i, x.k, x.names]),
    [[1, 2, ['子夏']]],
  );
  assert.deepEqual(read([{ form: '𗀀𗀁', zh: ['ordinary'] }]), []);
  assert.deepEqual(wholeCandidates('𗀀𗀁', [], {}, index), []);
  assert.deepEqual(wholeCandidates('𗀀𗀁', [], m, null), []);
});
