import {numeral} from '../public/numerals.mjs';

// A lattice may read ABC as AB + BC, e.g. 三十、十二 for 三十二.
export function joinOverlaps(source,draft,senses){
 const runs=[...source.matchAll(/[𘈩𗍫𘕕𗥃𗏁𗤁𗒹𘉋𗢭𗰗𘊝𗡞]+/gu)];
 const counts=runs.map(m=>numeral(m[0].replace(/^𘈩(?=[𗡞𘊝𗰗])/u,''),0)?.number);
 if(counts.includes(undefined))return draft;
 return draft.replace(/(?<![零〇一二两兩三四五六七八九十百千万亿第])([二三四五六七八九])十[，、又]十([一二三四五六七八九])(?![零〇一二三四五六七八九十百千万亿])/gu,(raw,a,b)=>{
  const zh=a+'十'+b, n=numeral(zh,1).number;
  const i=counts.indexOf(n);
  if(i<0||counts.lastIndexOf(n)!==i||counts.includes(n-n%10)||counts.includes(10+n%10))return raw;
  const m=runs[i],end=m.index+m[0].length;
  if([source.slice(Math.max(0,m.index-2),m.index),source.slice(end,end+2)].some(c=>c&&senses.details(c)?.pos==='NUM'))return raw;
  if(draft.includes(zh)||draft.includes(String(n))||draft.match(new RegExp(a+'十[，、又]十'+b,'gu')).length!==1)return raw;
  return zh;
 });
}
