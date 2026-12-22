import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderError } from '../lib/draft.mjs';
import { readPhrases } from '../lib/phrase-reader.mjs';

const senses = {
  reading: (s) => [{ en: [`word:${s}`] }],
  base: { reading: (c) => [{ en: [`part:${c}`] }] },
  sound: (c) => `sound:${c}`,
};
const components = ['part:𗜐', 'part:𗕂'];

async function read(source, identify) {
  const calls = [];
  const text = await readPhrases(source, senses, 'en', (_, data) => {
    calls.push(JSON.parse(JSON.stringify(data)));
    return data.descriptions ? identify() : { translation: 'ok' };
  });
  assert.equal(text, 'ok');
  return calls;
}

test('only marked occurrences use a shared identification, even beside an identical word', async () => {
  const calls = await read('𗜐𗕂 「𗜐𗕂」𗜐𗕂「𗜐𗕂」？', () => ({ names: ['device'] }));
  const noun = { noun: 'device', components };
  const plain = ['word:𗜐𗕂'];
  assert.deepEqual(calls, [
    { descriptions: [components] },
    { clauses: [{ link: '', fields: [[plain], [noun, plain, noun]] }], question: true },
  ]);
});

test('only external markers bind owners, coordinated objects and recipients', async () => {
  const [request, { clauses: [clause] }] = await read(
    '𗧓 〈𗗙𗏣〉𗗙「𗜐𗗙𗏣」、𗬟 〈𗏣𗗙〉𗏣 𗹓。',
    () => ({ names: ['device'] }),
  );
  const parts = ['part:𗜐', 'part:𗗙', 'part:𗏣'];
  assert.deepEqual(request, { descriptions: [parts] });
  assert.deepEqual(clause.objects.coordinated, [
    [{ possessor: [{ properNameSounds: ['sound:𗗙', 'sound:𗏣'] }], head: [{ noun: 'device', components: parts }] }],
    [['word:𗬟']],
  ]);
  assert.deepEqual(clause.recipient, [{ properNameSounds: ['sound:𗏣', 'sound:𗗙'] }]);
});

test('a marker inside a name or compound cannot complete a conditional pair', async () => {
  const [, { clauses }] = await read('𗓱𗉵；〈𗌭〉 「𗌭𗏣」。', () => ({ names: ['device'] }));
  assert.deepEqual(clauses[0], { link: '', fields: [[['word:𗓱𗉵']]] });
});

test('invalid names lose only their own label, never their component evidence', async () => {
  const [, { clauses: [clause] }] = await read('「𗜐𗕂」 「𗜐𗬟」 「𗜐𗹓」', () => ({ names: ['  ', {}, 'device'] }));
  assert.deepEqual(clause.fields, [
    [{ components }],
    [{ components: ['part:𗜐', 'part:𗬟'] }],
    [{ noun: 'device', components: ['part:𗜐', 'part:𗹓'] }],
  ]);
});

test('failed or misaligned identification still allows the passage request', async () => {
  for (const identify of [() => Promise.reject(new ProviderError('provider-output')), () => ({ names: [] })]) {
    const [, { clauses: [clause] }] = await read('「𗜐𗕂」', identify);
    assert.deepEqual(clause.fields, [[{ components }]]);
  }
});

test('passage failures still propagate', async () => {
  await assert.rejects(readPhrases('「𗜐𗕂」', senses, 'en', async (_, data) => {
    if (data.descriptions) return { names: ['device'] };
    throw new Error('passage failed');
  }), /passage failed/);
});

test('external possessors remain left-associated around a marked head', async () => {
  const [{ clauses: [clause] }] = await read('𗧓𗗙〈𗗙〉𗗙𗬟');
  assert.deepEqual(clause.fields[0], [{
    possessor: [{ possessor: [['word:𗧓']], head: [{ properNameSounds: ['sound:𗗙'] }] }],
    head: [['word:𗬟']],
  }]);
});

test('above the identification limit all compounds keep their components', async () => {
  const chars = Array.from({ length: 33 }, (_, i) => String.fromCodePoint(0x17000 + i));
  const calls = await read(chars.map((c) => `「𗜐${c}」`).join(' '));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].clauses[0].fields, chars.map((c) => [{ components: ['part:𗜐', `part:${c}`] }]));
});

test('terminal identification errors do not trigger another provider call', async () => {
  for (const code of ['provider-auth','provider-quota','provider-timeout','provider-unavailable']) {
    let calls=0;
    const error=new ProviderError(code);
    await assert.rejects(readPhrases('「𗜐𗕂」',senses,'en',async()=>{calls++;throw error;}), e=>e===error);
    assert.equal(calls,1);
  }
});
