import test from 'node:test';
import assert from 'node:assert/strict';
import { expandPlan, renderGroups } from '../lib/phrase-groups.mjs';
import { phraseWord, description } from '../lib/descriptions.mjs';
import { readPhrases } from '../lib/phrase-reader.mjs';
const p = (span, role, ...words) => ({ span, role, words });
const plan = (s, ...phrases) => expandPlan(s, { clauses: [{ phrases }] });
const show = (x) => renderGroups(x.clauses[0].units, (u) => u.term);

test('align whole reordered spans but not a deletion, duplicate or ambiguous prefix', () => {
  const i = p('I', 'agent', 'I'),
    send = p('sent', 'predicate', 'send'),
    a = p('a', 'object', 'a');
  const food = p('food', 'object', 'food');
  assert.equal(show(plan('I sent food.', i, food, send)), 'I food send');
  assert.equal(plan('I sent food twice.', i, food, send), null);
  assert.equal(plan('I sent food.', i, food, food, send), null);
  assert.equal(plan('I sent apple a', i, a, p('apple', 'object', 'apple'), send), null);
  assert.equal(expandPlan('I sent food.', { clauses: [{ phrases: [i, food] }, { phrases: [send] }] }), null);
});

test('link a leading restriction and mark coordinated goals exactly once', () => {
  const x = plan(
    'For invalid files, we send a copy to Ben and Lou.',
    p('For invalid files', 'condition', 'invalid', 'file', 'for'),
    p('we', 'agent', 'we'),
    p('a copy', 'object', 'a', 'copy'),
    p('to Ben', 'goal', 'name:Ben', 'to'),
    p('and', 'other'),
    p('Lou', 'goal', 'name:Lou'),
    p('send', 'predicate', 'send'),
  );
  assert.deepEqual(
    x.clauses.map((c) => c.link),
    ['condition', 'conditionalResult'],
  );
  assert.equal(show(x), 'invalidfile');
  assert.equal(
    renderGroups(x.clauses[1].units, (w) => w.term),
    'we copy name:Ben、name:Lou𗏣 send',
  );
});

test('separate possessives and interrogative do are not new actions', () => {
  const q = plan(
    'Does Jo see your bag?',
    p('Does', 'other', 'question'),
    p('Jo', 'agent', 'name:Jo'),
    p('see', 'predicate', 'see'),
    p('your', 'other', 'you'),
    p('bag', 'object', 'bag'),
    p('?', 'other', 'question'),
  );
  assert.equal(show(q), 'name:Jo yougenitivebag see');
  const give = plan(
    'I sent her a bag',
    p('I', 'agent', 'I'),
    p('sent', 'predicate', 'send'),
    p('her', 'goal', 'her'),
    p('a bag', 'object', 'bag'),
  );
  assert.equal(show(give), 'I bag her𗏣 send');
});

test('do not turn a classifier into a platform or a quality into possession', () => {
  const x = plan(
    '我的两台巨大的电脑',
    p(
      '我的两台巨大的电脑',
      'object',
      'my|我的',
      '2|两',
      'classifier for machines|台',
      'huge|巨大',
      'computer|电脑',
    ),
  );
  assert.equal(show(x), 'Igenitive2hugecomputer');
  assert.equal(
    show(plan('两台电脑', p('两', 'other', '2'), p('台', 'other'), p('电脑', 'object', 'computer'))),
    '2 computer',
  );
  assert.equal(plan('两台电脑', p('两', 'other'), p('台', 'other'), p('电脑', 'object', 'computer')), null);
  assert.equal(
    show(plan('巨大的电脑', p('巨大的电脑', 'object', 'huge|巨大', 'computer|电脑'))),
    'hugecomputer',
  );
});

test('preserve modality, affected owner and completed action', () => {
  assert.equal(
    show(
      plan(
        '你必须关闭电脑',
        p('你', 'agent', 'you'),
        p('必须', 'predicate', 'must'),
        p('关闭', 'predicate', 'close'),
        p('电脑', 'object', 'computer'),
      ),
    ),
    'you computer closemust',
  );
  assert.equal(
    show(plan('我的车被偷了', p('我的车', 'object', 'my', 'car'), p('被偷了', 'predicate', 'steal'))),
    'Igenitivecar stealpassiveperfective',
  );
});

test('generic phone query is disambiguated locally, never by another device in the sentence', () => {
  const word = (span) => phraseWord({ term: 'phone', zh: '电话', span }, '手机和电话', {});
  assert.equal(word('手机'), '「' + description('mobile phone') + '」');
  assert.equal(word('和电话'), '「' + description('phone') + '」');
  assert.notEqual(word('手机'), word('和电话'));
});

test('a marked owner is inside the object, not a new agent', async () => {
  const senses = { reading: (s) => [...s].map((form) => ({ form, en: ['sense'] })) };
  await readPhrases('𗧓 𗍳𗗙𗬟 𗐵。𘌽𘔼𗧓 𗄻。', senses, 'en', async (_, data) => {
    assert.ok(data.clauses[0].object[0].possessor);
    assert.equal(data.clauses[1].link, 'therefore');
    return { translation: 'ok' };
  });
});
