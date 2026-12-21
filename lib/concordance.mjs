// Retrieve manuscript contexts whose *part* matches a new line. Exact parallels still get
// their normal historical status; concordances are supporting evidence, not translations.
const word=/[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]+/gu;
function runs(text){const seen=new Set();for(const part of String(text).match(word)||[]){const a=[...part];for(let n=2;n<=6;n++)for(let i=0;i+n<=a.length;i++)seen.add(a.slice(i,i+n).join(''));}return seen;}
export function concordance(passages,english={}){
 const postings=new Map();for(const [i,p] of passages.entries())for(const g of runs(p.txg)){if(!postings.has(g))postings.set(g,[]);postings.get(g).push(i);}
 return text=>{const hits=new Map();for(const g of runs(text)){const ids=postings.get(g);if(!ids||ids.length>passages.length*.35)continue;
  const v=Math.log(1+passages.length/ids.length)*Math.sqrt([...g].length-1);
  for(const i of ids){if(!hits.has(i))hits.set(i,[]);hits.get(i).push([g,v]);}}
  const ranked=[...hits].map(([i,grams])=>{let picked=[];for(const [g,v] of grams.sort((a,b)=>b[1]-a[1]))if(!picked.some(([h])=>h.includes(g)||g.includes(h)))picked.push([g,v]);return {p:passages[i],picked,score:picked.reduce((s,[,v])=>s+v,0)};}).sort((a,b)=>b.score-a.score);
  const result=[],covered=new Set();while(result.length<3&&ranked.length){let j=0,best=-Infinity;
   for(let k=0;k<ranked.length;k++){let val=ranked[k].picked.reduce((s,[g,v])=>s+v*(covered.has(g)?0.2:1),0);if(val>best){best=val;j=k;}}
   const {p,picked}=ranked.splice(j,1)[0];if(result.length&&picked.every(([g])=>covered.has(g)))break;
   picked.forEach(([g])=>covered.add(g));result.push({shared: picked.slice(0,5).map(([g])=>g),line:[...p.txg].slice(0,125).join(''),reading:[...p.zh].slice(0,125).join(''),...(english[p.id]?{en:english[p.id].slice(0,180)}:{}),id:p.id});}
  return result;
 };
}
