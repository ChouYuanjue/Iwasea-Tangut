import test from 'node:test';
import assert from 'node:assert/strict';
import {joinOverlaps} from '../lib/cardinal-overlap.mjs';
import {numeral} from '../public/numerals.mjs';
const senses={details:c=>c==='甲'?{pos:'NUM'}:null};
test('join overlapping tens without rewriting units or clauses',()=>{
 assert.equal(joinOverlaps('𘈩𘊝𗍬𗒹𗰗𗏁𗍬','一百两，七十，十五两',senses),'一百两，七十五两');
 for(let i=21;i<100;i++){
  if(i%10===0)continue;
  const {zh,txg}=numeral(String(i),1);
  assert.equal(joinOverlaps(txg,zh.slice(0,2)+'、十'+zh[2]+'两',senses),zh+'两');
 }
 assert.equal(joinOverlaps('𗤁𗰗𗏁𗁞𗋪𗹰𘕕𗰗𘉋','高六十又十五尺，周围三十又十八丈',senses),'高六十五尺，周围三十八丈');
});
test('leave ambiguous and unrelated quantities intact',()=>{
 const g='𗒹𗰗𗏁',d='七十，十五两';
 for(const src of ['𗒹𗰗。𗰗𗏁',g+'。𗒹𗰗',g+'。𗰗𗏁',g+'。'+g,'甲'+g,g+'甲','𘊝'+g])
  assert.equal(joinOverlaps(src,d,senses),d);
 for(const t of [d+'。七十、十五两','七十五人，'+d,'三百'+d,'七十两，十五两','第'+d,'七十，十五万'])
  assert.equal(joinOverlaps(g,t,senses),t);
});
