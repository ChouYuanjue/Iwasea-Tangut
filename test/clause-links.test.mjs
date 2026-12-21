import test from 'node:test';import assert from 'node:assert/strict';import {clauseLinks,readingLinks,clausePair,realizePair,pairedReading} from '../lib/clause-links.mjs';import {groundedDraft} from '../lib/grounded-draft.mjs';
test('productive conditional/cause construction pairs never complete an orphaned link',()=>{
 assert.deepEqual(clauseLinks(['conditionalResult','none','condition']),['','','']);
 assert.deepEqual(clauseLinks(['consequence','consequence','condition','conditionalResult']),['','𘌽𘔼','𗓱','𗌭']);
 assert.equal(readingLinks('𗓱𘝶。').length,0);assert.equal(readingLinks('𗓱𘝶，𗌭𘔼。').length,1);
});
test('unrelated clause payloads can share a productive link; the reader only sees rendered material',async()=>{
 const rows={wind:'𗧓',rise:'𘜼',door:'𗉧',shut:'𗖎'};const e={analyze:()=>({translation:'',passages:[]}),senses:{find:([q])=>rows[q]?[{form:rows[q],en:[q],zh:[],match:{kind:'exact',rank:0}}]:[],reading:t=>[...t].map(f=>({form:f})),usage:()=>[]}};
 const attempt={clauses:[{link:'condition',units:[{term:'wind'},{term:'rise'}],end:'；'},{link:'conditionalResult',units:[{term:'door'},{term:'shut'}],end:'。'}]};let seq=[{clauses:[{units:[{term:'wind'},{term:'rise'},{term:'door'},{term:'shut'}],end:'。'}]},{choices:[]},{translation:'The wind rose and a door shut.'},{faithful:false,loss:'The warning became a report of two events'},attempt,{choices:[]},{translation:'If the wind rises, close the door.'},{better:'B'}];const never=()=>{throw Error('not a lexical substitution')};
 const r=await groundedDraft('If the wind rises, close the door.','en-txg',e,async()=>JSON.stringify(seq.shift()),never,{audit:true});assert.equal(r.translation,'𗓱𗧓𘜼；𗌭𗉧𗖎。');
 let seen;await groundedDraft(r.translation,'txg-en',e,async m=>{seen=JSON.parse(m[1].content);return '{"translation":"The wind rose, so the door was closed."}'},never);
 assert.equal(seen.constructionEvidence[0][0],'𗓱 … 𗌭 …');assert.ok(!JSON.stringify(seen).includes('If the wind rises'));
});
test('local repairs can reorder cause and effect, but never regenerate their people or predicates',()=>{
 const p=clausePair('𗸩𗋽𗟞𗉅𗟻，𘙉𗟜𗀐。');assert.equal(realizePair(p,{kind:'cause',first:1}),'𘙉𗟜𗀐，𘌽𘔼𗸩𗋽𗟞𗉅𗟻。');
 assert.equal(realizePair(['𗉃𘄛','𗅋𗉧'],{kind:'condition',first:0,prohibitResult:true}),'𗓱𗉃𘄛，𗌭𗷙𗉧。');
 assert.equal(realizePair(['𗉃𘄛','𗅋𗉧'],{kind:'condition',first:0,prohibitResult:false}),'𗓱𗉃𘄛，𗌭𗅋𗉧。');assert.equal(realizePair(p,{kind:'none',first:1}),null);
 assert.equal(clausePair('𗉧。𗉧。𗉧。'),null);
});
test('reverse clause scope comes from the observed Tangut positions, not text remembered from a forward request',()=>{
 assert.deepEqual(pairedReading('𗸩𗋽，𘌽𘔼𘈎。'),{relation:'causal',because:'𗸩𗋽',therefore:'𘈎'});
 assert.deepEqual(pairedReading('𗓱𗸩，𗌭𘈎。'),{relation:'conditional',when:'𗸩',then:'𘈎'});
 assert.equal(pairedReading('𗸩𘌽𘔼，𘈎。'),null);
});
test('a causal prototype cannot replace ordinary translations until its production evidence supports it',async()=>{
 const {explicitRelation}=await import('../lib/clause-links.mjs');assert.equal(explicitRelation('I shut the door because it was windy.'),false);assert.equal(explicitRelation('如果天黑了，请回家。'),true);
});

test('normalizing an already postposed conditional marker does not double it',()=>{
 assert.equal(realizePair(['𗉧𗓱','𘈎'],{kind:'condition',first:0}),'𗓱𗉧，𗌭𘈎。');
});

test('inability is not an instruction: test the source mood and surface evidence together',async()=>{
const {possibleProhibitionLoss:f}=await import('../lib/clause-links.mjs');const target='𗉧𗖎，𗅋𗊝𗊧。';assert.equal(f('If it is closed, do not cross.',target,'One cannot cross if it is closed.'),true);
assert.equal(f('If it is closed, you cannot cross.',target,'You cannot cross.'),false);assert.equal(f('If it is closed, do not cross.',target,'Do not cross if it is closed.'),false);
});
