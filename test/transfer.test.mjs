import test from 'node:test';
import assert from 'node:assert/strict';
import { expandPlan, renderGroups } from '../lib/phrase-groups.mjs';
import { groundedDraft } from '../lib/grounded-draft.mjs';

const group = (span, role, ...words) => ({ span, role, words });
test('coordinations can have empty conjunction tokens without dropping or duplicating the goal', () => {
  const source = 'I sent her book and his bag to A and B';
  const p = {
    clauses: [
      {
        phrases: [
          group('I', 'agent', 'I'),
          group('sent', 'predicate', 'send'),
          group('her book', 'object', 'her', 'book'),
          group('and', 'other'),
          group('his bag', 'object', 'his', 'bag'),
          group('to A', 'goal', 'A'),
          group('and B', 'goal', 'B'),
        ],
      },
    ],
  };
  assert.equal(
    renderGroups(expandPlan(source, p).clauses[0].units, (x) => x.term),
    'I shegenitivebook、hegenitivebag A、B𗏣 send',
  );
  p.clauses[0].phrases[2].words = [];
  assert.equal(expandPlan(source, p), null);
});
test('a possessive stays attached when the predicate moves', () => {
  const source = "We sent the child's coat to you";
  const p = {
    clauses: [
      {
        phrases: [
          group('We', 'agent', 'we'),
          group('sent', 'predicate', 'send'),
          group("the child's coat", 'object', 'child', 'coat'),
          group('to you', 'goal', 'you'),
        ],
      },
    ],
  };
  assert.deepEqual(
    expandPlan(source, p).clauses[0].units.map((x) => x.term),
    ['we', 'child', 'genitive', 'coat', 'you', 'send'],
  );
});
test('a failed competing planner cannot erase the surviving text; reader receives no source spans', async () => {
  const source = 'I sent it to you.';
  const engine = {
    analyze: () => ({ passages: [] }),
    senses: { reading: (s) => [...s].map((form) => ({ form, en: ['meaning'] })) },
  };
  let reads = 0;
  const chat = async (messages) => {
    const q = JSON.parse(messages[1].content);
    if (q.source === source) {
      if (!messages[0].content.includes('compact plan')) throw Error('planner unavailable');
      return JSON.stringify({
        clauses: [
          {
            phrases: [
              group('I', 'agent', 'I'),
              group('sent', 'predicate', 'send'),
              group('it', 'object', 'it'),
              group('to you', 'goal', 'you'),
            ],
          },
        ],
      });
    }
    assert.ok(q.clauses[0].recipient);
    assert.ok(!JSON.stringify(q).includes('sent'));
    reads++;
    return '{"translation":"I dispatched it to you."}';
  };
  const result = await groundedDraft(source, 'en-txg', engine, chat, () => assert.fail('legacy'));
  assert.equal(reads, 1);
  assert.equal(result.translation, '𗧓 𗳺 𗍳𗏣 𗹓。');
});

test('an ordinary conjunction is not a transfer trigger; prohibitions retain the established path', async () => {
  const engine = { analyze: () => ({}), senses: { find: () => [{form:'𗧓',en:['I'],zh:[]}] } };
  for (const [source, dir] of [['Good work gives joy and hope.', 'en-txg'], ['不要把电脑给他和她。','zh-txg']]) {
    const systems = [];
    const chat = async ([m]) => {
      systems.push(m.content);
      return JSON.stringify({clauses:[{units:[{term:'I'}]}], choices:[]});
    };
    await groundedDraft(source, dir, engine, chat, () => assert.fail('legacy'));
    assert.ok(systems.length && !systems.some(s => s.includes('compact plan')));
  }
});
