import test from 'node:test';import assert from 'node:assert/strict';
import {buildSenseIndex} from '../lib/character-grounding.mjs';import {groundedDraft} from '../lib/grounded-draft.mjs';
const entry=(f,en,cn)=>({Character:f,Meaning:en,'Unicode Hex Value':f.codePointAt(0).toString(16),'Li Fanwen Number':'1','Chinese Character':cn});
const dict=[entry('𘜁','elder sister'),entry('𘈎','younger brother'),entry('𘓯','give, grant','予'),entry('𗖎','close, shut'),entry('𗉧','door'),entry('𗼮','rain'),entry('𗂥','before')];
const senses=buildSenseIndex({dictionary:dict}),blank=()=>({segments:[],passages:[],unknown:[],translation:''}),engine={senses,analyze:blank};
const legacy=()=>{throw Error('unexpected legacy fallback')};
test('exact gloss before incidental overlap, Mandarin/English share one form, accepts genuine IDs only',()=>{assert.equal(senses.find(['elder sister'])[0].form,'𘜁');assert.equal(senses.find(['予'])[0].form,'𘓯');assert.deepEqual(senses.find(['train']),[]);assert.equal(buildSenseIndex({dictionary:[{...dict[0],'Unicode Hex Value':'17000'}]}).size,0);});
test('an incomplete model selection cannot erase a family member or a second clause',async()=>{
 let plan={clauses:[{units:[{term:'elder sister'},{term:'younger brother'},{term:'give'}],end:'；'},{units:[{term:'door'},{term:'close'}],end:'。'}]};
 let replies=[plan,{choices:[{slot:2,ids:[0]},{slot:1,ids:[99]},{slot:4,ids:[0]}]}];
 const r=await groundedDraft('Sister gave something; then she shut a door.','en-txg',engine,async()=>JSON.stringify(replies.shift()),legacy,{audit:false});
 assert.equal(r.translation,'𘜁𘈎𘓯；𗉧𗖎。');
});
test('a reverse request consumes only the supplied script and independent evidence',async()=>{
 let messages;const r=await groundedDraft('𗉧𗖎。','txg-en',engine,async m=>{messages=m;return '{"translation":"Close the door."}';},legacy);
 assert.equal(r.translation,'Close the door.');const p=JSON.parse(messages[1].content);
 assert.equal(p.source,'𗉧𗖎。');assert.deepEqual(p.senses[0][1],['door']);assert.equal(p.original,undefined);assert.equal(p.history,undefined);
});
test('blind check accepts a paraphrase and optional verification outages preserve a completed draft',async()=>{
 const clauses=[{units:[{term:'elder sister'},{term:'door'},{term:'close'},{term:'before'},{term:'rain'}],end:'。'}];
 for(const fail of [false,true]){
  const seen=[];const chat=async m=>{seen.push(m);if(seen.length===1)return JSON.stringify({clauses});if(seen.length===2)return '{"choices":[]}';
   if(seen.length===3){assert.ok(!m[1].content.includes('A new English source'));if(fail)throw Object.assign(Error('upstream'),{code:'provider-timeout'});return '{"translation":"The sister closes the door before it rains."}';}return '{"faithful":true,"loss":""}';};
  const r=await groundedDraft('A new English source including five concepts.','en-txg',engine,chat,legacy);assert.equal(r.translation,'𘜁𗉧𗖎𗂥𗼮。');assert.equal(seen.length,fail?3:4);
 }
});
import {concordance} from '../lib/concordance.mjs';
test('concordance retrieves a short shared phrase inside a new, mostly unrelated line without pretending an exact match',()=>{
 const rows=['𗼮𗄼𗂥','𗖎𗉧','𗂥𗐺','𘜁𘓯','𘈎𗖎'].map((txg,i)=>({txg,id:'t'+i,zh:'test '+i}));
 const get=concordance(rows);const p=get('𘈎𘜁𗼮𗄼𘜁𘈎');assert.equal(p[0].id,'t0');assert.deepEqual(p[0].shared,['𗼮𗄼']);assert.deepEqual(get('𘜁。𘓯'),[]);
});
