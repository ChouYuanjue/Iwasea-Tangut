import test from 'node:test';
import assert from 'node:assert/strict';
import { parallelTerms } from '../lib/parallel-terms.mjs';

const rows = [...'𘓯𗖎𗉧𗼮'].map((c, i) => ({
  txg: c + '𗱕𘝦',
  zh: '甲乙丙丁'[i] + '諸行',
}));

test('a recurring term requires distinct parallels, not repeated copies or boilerplate', () => {
  assert.deepEqual(parallelTerms(rows)('𗱕𘝦𗅋'), [{ form: '𗱕𘝦', parallel: '諸行', lines: 4 }]);
  assert.deepEqual(parallelTerms([...rows.slice(1), rows[1]])('𗱕𘝦'), []);
  const others = [...'𘓯𗖎𗉧𗼮'].map((txg) => ({ txg, zh: '諸行' }));
  assert.deepEqual(parallelTerms([...rows, ...others])('𗱕𘝦'), []);
  assert.deepEqual(parallelTerms(rows)('𗱕，𘝦'), []);
  assert.deepEqual(parallelTerms(rows.map((r) => ({ ...r, zh: r.zh + '、一切' })))('𗱕𘝦'), []);
});
