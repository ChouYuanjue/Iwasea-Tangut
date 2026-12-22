import test from 'node:test';
import assert from 'node:assert/strict';
import {sketch, relevant} from '../lib/context-read.mjs';

test('keep compound boundaries and alternate name readings in source order',()=>{
 const engine={contextGlosses:{'𘋨':['帝']},senses:{
  reading:()=>[{zh:['君']}], details:()=>({names:['甲']})
 }};
 const words=[{form:'𘋨𘛃',zh:['帝位']},{form:'𘛃𗹦',zh:['乙']}];
 assert.equal(sketch('𘋨𘛃𗹦',words,engine),'2字:帝位/帝 2字:乙/君/甲 君/甲');
});

test('limit revision to narrative evidence and leave measurements untouched',()=>{
 assert.ok(relevant('2字:太守 告','太守告诉他'));
 assert.ok(!relevant('帝位 山林','山林'));
 assert.ok(!relevant('受 令','三斤半'));
 assert.ok(!relevant('受 告','诉讼'));
});

import {loadTranslator} from '../lib/core.mjs';
import {groundedDraft} from '../lib/grounded-draft.mjs';

test('review receives ordered evidence and falls back to the original draft',async()=>{
 const engine=await loadTranslator();
 const text='𘝗𘋨𘛃𘙡𗹦𗼓';
 engine.contextGlosses={'𘝗':['尧'],'𘙡':['让']};
 for(const response of ['尧让出帝位。','□',null]){
  const requests=[];
  const chat=async messages=>{
   requests.push(JSON.parse(messages[1].content));
   if(requests.length===2&&response===null)throw Error('provider failed');
   return JSON.stringify({translation:requests.length===1?'天子让位。':response});
  };
  const answer=await groundedDraft(text,'txg-zh',engine,chat);
  assert.equal(answer.calls,2);
  assert.equal(requests[1].draft,'天子让位。');
  assert.match(requests[1].hints,/尧.*让/u);
  assert.equal(answer.translation,response==='尧让出帝位。'?response:'天子让位。');
 }
});

import {preservesNames} from '../lib/context-read.mjs';
test('do not silently swap competing names for one transliteration',()=>{
 const words=[{zh:['李青(人名)音李清（人名）']}];
 assert.equal(preservesNames(words,'李青答。','李清回答。'),false);
 assert.equal(preservesNames(words,'李青答。','李青回答。'),true);
 assert.equal(preservesNames(words,'有人答。','李清回答。'),true);
});
