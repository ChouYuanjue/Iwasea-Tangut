import {numeral,numeralSource} from './numerals.mjs';
const T=/[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]/u,ishan=/\p{Script=Han}/u;
const words=s=>s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+(?:[’'][\p{L}\p{M}]+)*/gu)??[];
const txkey=s=>[...s.normalize('NFC')].filter(c=>!/[\p{P}\p{Z}\s\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u.test(c)).join('');
const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), tens='- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export function spell(n){return n<20?small[n]:n<100?tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:''):n<1000?small[Math.floor(n/100)]+' hundred'+(n%100?' '+spell(n%100):''):small[Math.floor(n/1000)]+' thousand'+(n%1000?' '+spell(n%1000):'');}
const nums=new Map();for(let i=1;i<10000;i++)nums.set(spell(i),i);
const append=(m,k,v)=>{if(!k)return;if(!m.has(k))m.set(k,[]);m.get(k).push(v);};
const enKey=s=>words(s).join(' ');
function normSense(s){const whole=s.replace(/[.]$/u,'').trim();return [...new Set([whole,...whole.split(/[;,]/u)].flatMap(k=>[k.trim(),k.trim().replace(/^to /i,'')]).map(enKey).filter(k=>k.length>0&&k.split(' ').length<=10))];}
export function createEnglish({passages,englishReadings={},englishLexicon=[],extra=[]}){
 const lex=[new Map(),new Map()],exact=[new Map(),new Map()];const examples=[];
 for(const row of passages){const en=englishReadings[row.id];if(!en)continue;const p={...row,en,editorial:true};examples.push(p);append(exact[0],txkey(p.txg),p);append(exact[1],enKey(en),p);}
 let count=0;function add(txg,senses,source){if(!txg||!T.test(txg)||!senses.length)return;const e={txg,en:senses,source};append(lex[0],txkey(txg),e);for(const k of new Set(senses.flatMap(normSense)))append(lex[1],k,e);count++}
 for(const e of englishLexicon)add(e.txg,e.en,{kind:'enwiki',title:e.txg});
 for(const e of extra)if(typeof e.explanationEN==='string'&&e.explanationEN.trim())add(e.word??e.character,[e.explanationEN.trim()],{kind:'user'});
 return {count,examples:examples.length,analyze(text,direction){if(typeof text!=='string'||!text.trim()||[...text].length>2000)throw Error('Enter 1–2,000 characters.');
  const reverse=direction==='en-txg',d=Number(reverse),k=reverse?enKey(text):txkey(text);
  if(!k || (reverse?(!/[a-zA-Z0-9]/u.test(k)||T.test(k)||ishan.test(k)):!T.test(k)))throw Error('The text does not match the selected source language.');
  const ref=exact[d].get(k);if(ref){const opts=[...new Set(ref.map(p=>reverse?p.txg:p.en))];return {kind:'passage',match:'editorial-reading',direction,translation:opts[0],alternatives:opts.slice(1),passages:ref,segments:[],unknown:[]};}
  const num=reverse?numeral(String(nums.get(k.replace(/\band\b\s*/g,'').trim())??text.trim()),1):numeral(text,0);if(num&&(num.number>9||/^[0-9]+$/.test(text.trim())))return {direction,kind:'numeral',translation:reverse?num.txg:spell(num.number),number:num.number,source:numeralSource,segments:[],passages:[],unknown:[],alternatives:[]};
  // Tokens, not substrings: 'rain' is never looked up inside 'train'.
  const a=reverse?Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+(?:[’'][\p{L}\p{M}]+)*|[^\p{L}\p{M}\p{N}\s]/gu),m=>m[0]):[...text.trim().normalize('NFC')];
  const best=new Array(a.length+1);best[a.length]={score:0};for(let i=a.length-1;i>=0;i--){const punct=/^[\p{P}\s]$/u.test(a[i]);best[i]={next:i+1,score:best[i+1].score,type:punct?'punct':'unknown'};for(let j=i;j<a.length&&j-i<12;j++){if(/^[\p{P}\s]$/u.test(a[j]))break;
   const key=reverse?a.slice(i,j+1).map(v=>v.toLowerCase()).join(' '):a.slice(i,j+1).join('');const list=lex[d].get(key);if(!list)continue;const n=j-i+1,score=n*100000+n*n+best[j+1].score;if(score>best[i].score)best[i]={next:j+1,type:'word',list,score};}}
  const segments=[];for(let i=0;i<a.length;){const b=best[i],text=a.slice(i,b.next).join(reverse?' ':'');const choices=[],seen=new Set();for(const e of b.list??[]){const value=reverse?e.txg:e.en.join('; ');if(!seen.has(value)){seen.add(value);choices.push({value,source:e.source,gloss:e.en.join('; ')});}}
   if(b.type==='unknown'&&segments.at(-1)?.type==='unknown')segments.at(-1).text+=(reverse?' ':'')+text;else segments.push({text,type:b.type,choices});i=b.next;}
  const recognized=segments.filter(x=>x.type==='word'),unknown=segments.filter(x=>x.type==='unknown').map(s=>s.text),single=recognized.length===1&&!unknown.length;
  const query=reverse?k.split(' '):[...k];const q=new Set(query.filter(t=>!reverse||!['a','an','the','is','of','in','and','to'].includes(t)));
  const related=examples.map(p=>{const t=reverse?enKey(p.en):txkey(p.txg),ts=new Set(reverse?t.split(' '):[...t]);const overlap=[...q].filter(v=>ts.has(v)).length;return {p,score:(reverse?(' '+t+' ').includes(' '+k+' '):t.includes(k))?2+k.length/t.length:overlap>=2&&overlap/q.size>=.5?overlap/(ts.size+q.size-overlap):0};}).filter(e=>e.score>0).sort((a,b)=>b.score-a.score).slice(0,4).map(e=>e.p);
  return {direction,kind:single?'lexeme':recognized.length?'segments':'none',translation:single?recognized[0].choices[0].value:'',alternatives:single?recognized[0].choices.slice(1).map(c=>c.value):[],segments,unknown,passages:related};
 }};
}
