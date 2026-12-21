import {nameWriter} from './sound-loans.mjs';
// A read-only sense index, separate from the browser dictionary and its exact-match UI.
const glyphs=/^[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]+$/u;
const normalize=s=>String(s||'').toLowerCase().normalize('NFKC').replace(/^(?:to |an? |the )/,'').replace(/[’']/g,'').trim();
const tokens=s=>normalize(s).match(/[a-z]+|[\u3400-\u9fff]+/gu)||[];
const empty=new Set('a an the or in of to for by and from at onto with as on etc particle word indicator name thing type kind'.split(' '));
const useful=s=>s.length<=90&&!/\b(?:transcription|transliteration|phonetic loan|suffix in|component in)\b/i.test(s);
const split=s=>String(s||'').replace(/\([^)]*\)/g,' ').split(/[;,，；/|]+/u).map(normalize).filter(x=>x&&useful(x));
const cut=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
export function buildSenseIndex({dictionary=[],wiki=[],zh=[],fold={}}={}){
 const byForm=new Map(),byKey=new Map(),byToken=new Map();
 const norm=s=>[...normalize(s)].map(c=>fold[c]??c).join('');
 const post=(m,k,i)=>{if(!k)return;let v=m.get(k);if(!v)m.set(k,v=new Set());v.add(i);};
 const add=(form,en,cn,ref)=>{
  if(typeof form!=='string'||!glyphs.test(form)||(!en.length&&!cn.length))return;
  let row=byForm.get(form);if(!row){row={form,en:new Set(),zh:new Set(),refs:[]};byForm.set(form,row);}
  if(!row.refs.includes(ref))row.refs.push(ref);
  for(const [arr,to] of [[en,row.en],[cn,row.zh]])for(const sense of arr){
   if(typeof sense!=='string'||!sense.trim()||!useful(sense)||sense==='?')continue;
   to.add(cut(sense,160));for(const key of split(sense)){const n=norm(key);post(byKey,n,row);
    for(const t of new Set(tokens(n)))if(t.length>1&&!empty.has(t))post(byToken,t,row);}
  }
 };
 for(const x of dictionary){const f=x.Character;if(typeof f!=='string'||[...f].length!==1||f.codePointAt(0)!==parseInt(x['Unicode Hex Value'],16))continue;
  const en=x.Meaning?[x.Meaning]:[],cn=x['Chinese Character']?[x['Chinese Character']]:[];add(f,en,cn,'L'+x['Li Fanwen Number']);}
 for(const x of wiki)add(x.txg,x.en||[],x.zh||[],'Wiktionary/en');
 for(const x of zh)add(x.txg,[],x.senses||[],'Wiktionary/zh');
 const view=r=>({form:r.form,en:[...r.en].slice(0,7),zh:[...r.zh].slice(0,7),ref:r.refs[0]});
 const find=(queries,limit=8)=>{const score=new Map(),why=new Map();for(const [i,q] of queries.entries()){
  const k=norm(q);if(!k||k.length>90||empty.has(k))continue;
  const hit=(r,s,kind)=>{if(s>(score.get(r)||0)){score.set(r,s);why.set(r,{key:q,rank:i,kind});}};
  for(const r of byKey.get(k)||[])hit(r,99-Math.min(i,8)*2,'exact');
  const terms=[...new Set(tokens(k).filter(t=>t.length>1&&!empty.has(t)))];
  if(terms.length){const rows=byToken.get(terms[0]);if(rows&&rows.size<400)for(const r of rows){if(terms.every(t=>byToken.get(t)?.has(r)))hit(r,(terms.length>1?61:42)-i,'partial');}}
 }return [...score].sort(([a,sa],[b,sb])=>sb-sa||b.refs.length-a.refs.length||a.en.size-b.en.size||a.form.codePointAt(0)-b.form.codePointAt(0)).slice(0,limit).map(([r])=>({...view(r),match:why.get(r)}));};
 const reading=text=>{let a=[...text],out=[];for(let i=0;i<a.length;){if(!glyphs.test(a[i])){out.push({form:a[i++]});continue;}
 let end=i+1;for(let j=i+2;j<=Math.min(a.length,i+8);j++)if(byForm.has(a.slice(i,j).join('')))end=j;
 let form=a.slice(i,end).join('');const r=byForm.get(form);out.push(r?{...view(r),...(end>i+1?{parts:a.slice(i,end).map(c=>byForm.has(c)?view(byForm.get(c)):{form:c})}:{})}:{form});i=end;}return out;};
 const nameHints=new Map(dictionary.filter(x=>/surname|transliterat|phonetic loan|place name/i.test(x.Meaning)).map(x=>[x.Character,x.Meaning]));
 const sounds=new Map(dictionary.map(x=>[x.Character,x.Phonetics]));
 const primitives='person people man woman child friend family father mother hand eye ear mouth voice speech word sound writing written paper scroll name mark tool implement vessel container house room door way road water fire lightning wind sun moon day night morning first previous former near far together separate large small new old long short full empty strong weak power strength light dark hard soft hot cold store hold carry speak say call hear listen see send receive give take read write learn know move go come rise fall turn cross enter leave open close begin finish stop meet make join cut measure count ask help protect work sleep eat drink buy sell keep search find need lack not again behind above before after'.split(' ').filter(k=>byKey.has(k));
 return {size:byForm.size,find,reading,primitives,nameHint:c=>nameHints.get(c),loan:nameWriter(dictionary),sound:c=>sounds.get(c)};
}
