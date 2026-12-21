import test from 'node:test';
import assert from 'node:assert/strict';
import { expandPlan, renderGroups, phraseEvidence } from '../lib/phrase-groups.mjs';
import { readPhrases } from '../lib/phrase-reader.mjs';
import { nameWriter } from '../lib/sound-loans.mjs';

const p = (span, role, ...words) => ({ span, role, words });
const source = 'We sent food and water to them.';
const plan = {
  clauses: [
    {
      phrases: [
        p('We', 'agent', 'we'),
        p('sent', 'predicate', 'send'),
        p('food', 'object', 'food'),
        p('and water', 'object', 'water'),
        p('to them', 'goal', 'them'),
      ],
    },
  ],
};
test('group movement keeps both objects under one predicate and marks only the goal', () => {
  const result = expandPlan(source, plan);
  assert.equal(
    renderGroups(result.clauses[0].units, (s) => s.term),
    'we food、water them𗏣 send',
  );
  assert.equal(expandPlan(source + ' Someone left.', plan), null);
  assert.equal(expandPlan(source, { clauses: [{ phrases: [null] }] }), null);
  assert.equal(phraseEvidence('𘄱𗶩𗳷𗁬𗣭 𗩇𘈫𗵸𗤩𗶃', {}), undefined);
});
test('phonetic loans use known syllables only', () => {
  const loan = nameWriter([
    { Character: '𘟇', Phonetics: 'lo1' },
    { Character: '𘜼', Phonetics: 'ri2' },
  ]);
  assert.equal(loan('Lori'), '〈𘟇𘜼〉');
  assert.equal(loan('123'), '');
});
test('independent reading resolves compounds with no original labels', async () => {
  const calls = [];
  const senses = { reading: (x) => [...x].map((c) => ({ en: [c === '𗕂' ? 'tool' : 'sense'] })) };
  const ask = async (_, data) => {
    calls.push(data);
    return calls.length === 1 ? { names: ['device'] } : { translation: 'output' };
  };
  await readPhrases('𗓱𗉵；𗌭𗧓 𗜐、「𗜐𗕂」𘅡 𗍳𗏣 𗹓。', senses, 'en', ask);
  assert.deepEqual(calls[0], { descriptions: [['sense', 'tool']] });
  const [a, b] = calls[1].clauses;
  assert.equal(a.link, 'if');
  assert.equal(b.link, 'then');
  assert.equal(b.objects.coordinated.length, 2);
  assert.equal(b.objects.coordinated[1][0].noun, 'device');
  assert.ok(b.recipient && b.verb);
});
