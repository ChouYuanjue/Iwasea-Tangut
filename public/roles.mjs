// Bounded choices per concept, not an unconstrained list of dictionary indices.
const roleTypes=['subject','time','place','object','recipient','number','negation','verb','modifier','other'];
export const objectSchema=props=>({type:'object',properties:props,required:Object.keys(props),additionalProperties:false});
const string={type:'string'};
export const planSchema=objectSchema({units:{type:'array',minItems:1,maxItems:18,items:objectSchema({source:string,zh:string,en:string,role:{type:'string',enum:roleTypes}})}});
export const naturalSchema=objectSchema({translation:{type:'string'}});
export const orderSchema=objectSchema({order:{type:'array',items:{type:'integer'},minItems:1,maxItems:38}});
const tx=/^[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]+$/u;
const roleOrder={time:0,subject:1,place:2,modifier:3,recipient:4,object:5,number:6,other:7,negation:8,verb:9};
const addr=/^(?:say|speak|tell|report|ask|address|reply|说|告|问|对)/iu;
const stop=/^(?:the|a|an|to|of|is|does|个|的|了|着|和|在|之|于|也)$/iu;
export async function realize(plan,clause,from,engine,ask){
 if(!Array.isArray(plan.units)||!plan.units.length)return null;
 const slots=[];let unresolved=[];
 for(const u of plan.units.filter(v=>v&&typeof v==='object').slice(0,18)){
  if(typeof u.source!=='string'||!u.source.trim())continue;
  const choices=[],seen=new Set();const put=(form,sense)=>{if(tx.test(form)&&!seen.has(form)&&[...form].length<=14){seen.add(form);choices.push({form,sense:String(sense||'').slice(0,100)});}};
  const neg=u.role==='negation'||/^(?:not|never|没有|未|不|没)$/i.test(u.source);if(neg)put('𗅋','preverbal not');
  let queries=[[u.source,from], [u.zh,'zh'],[u.en,'en']];for(const [k,lang] of queries){if(typeof k!=='string'||!k.trim())continue;
   const alternatives=k.split(/[;；；，/|]/u).map(v=>v.trim()).filter(Boolean);for(const word of alternatives){try{const r=engine.analyze(word,lang+'-txg');if(r.kind==='numeral')put(r.translation,word);if(r.kind==='lexeme')for(const c of r.segments.find(v=>v.type==='word').choices.slice(0,3))put(c.value,c.gloss);
   // Split a clearly multiword concept into a compact paraphrase only when every content span has a reading.
   if(r.kind==='segments'&&r.unknown.every(s=>stop.test(s))){const v=r.segments.filter(s=>s.type==='word').map(s=>s.choices[0].value).join('');if(v)put(v,word);}
  }catch{}}}
  if(!choices.length){if(!stop.test(u.source))unresolved.push(u.source);continue;}
  if(!slots.some(s=>s.source===u.source&&s.role===u.role))slots.push({source:u.source,role:neg?'negation':roleTypes.includes(u.role)?u.role:'other',choices:choices.slice(0,5),en:u.en||''});
 }
 if(!slots.length||unresolved.length)return null;
 // Known source negation and quantity are mandatory even when a weak planner missed them.
 if(/(?:不|没|未|\bnot\b|n['’]t\b|\bnever\b)/iu.test(clause)&&!slots.some(s=>s.role==='negation'))slots.push({source:'NOT',en:'not',role:'negation',choices:[{form:'𗅋',sense:'not'}]});
 for(const v of clause.match(/\d{1,4}|[一二三四五六七八九十百千零两兩]{1,12}/gu)||[]){try{const r=engine.analyze(v,'zh-txg');if(r.translation&&!slots.some(s=>s.choices.some(c=>c.form===r.translation)))slots.push({source:v,role:'number',en:v,choices:[{form:r.translation,sense:v}]});}catch{}}
 const amb=slots.map((s,i)=>[s,i]).filter(([s])=>s.choices.length>1);
 let picks={};if(amb.length){const props=Object.fromEntries(amb.map(([s,i])=>['slot'+i,{type:'integer',enum:s.choices.map((c,j)=>j)}]));
  picks=await ask('Choose the sense of each source concept that best fits the full sentence. Do not reorder roles now. Return one integer per named slot.',{source:clause,options:Object.fromEntries(amb.map(([s,i])=>['slot'+i,[s.source,s.choices.map(c=>c.sense)]]))},objectSchema(props));}
 const items=slots.map((s,i)=>({...s,form:s.choices[picks['slot'+i]]?.form??s.choices[0].form}));
 // Keep noun quantities adjacent to their head and before the final verbal group.
 const speech=items.some(x=>x.role==='verb'&&addr.test(x.en||x.source));
 const ordered=items.map((s,i)=>({...s,i})).sort((a,b)=>roleOrder[a.role]-roleOrder[b.role]||a.i-b.i);
 let raw=ordered.map(x=>x.form+(speech&&x.role==='recipient'?'𗗙':'')).join('');
 return raw||null;
}
