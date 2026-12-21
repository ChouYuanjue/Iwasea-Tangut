import test from 'node:test';
import assert from 'node:assert/strict';
import { nameWriter } from '../lib/sound-loans.mjs';

test('loans allow glottal onset, glide and a final consonant with a weak vowel', () => {
  const loan = nameWriter([
    { Character: '𗪻', Phonetics: 'mar1' },
    { Character: '𗖛', Phonetics: '.ji1' },
    { Character: '𘄕', Phonetics: 'sǝ2' },
    { Character: '𗗶', Phonetics: 'nǝ' },
    { Character: '𗗶', Phonetics: 'ta1' },
  ]);
  assert.equal(loan('Mary'), '〈𗪻𗖛〉');
  assert.equal(loan('Maris'), '〈𗪻𗖛𘄕〉');
  assert.equal(loan('ne'), '');
  assert.equal(loan('Mary4'), '');
});
