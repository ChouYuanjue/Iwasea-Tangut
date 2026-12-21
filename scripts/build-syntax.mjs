// Rebuild a compact index from manual UD syntax annotations. Ignore all text
// translations, MISC (glosses/transliterations) and private character resources.
import {readFile,writeFile} from 'node:fs/promises';
const revision='fa3c722fd7cb740038ec6607a3393e6b027572b9';
const source='https://raw.githubusercontent.com/UniversalDependencies/UD_Tangut-MiCA/'+revision+'/txg_mica-ud-test.conllu';
const raw=process.argv[2]?await readFile(process.argv[2],'utf8'):await (async()=>{const r=await fetch(source);if(!r.ok)throw Error('MiCA '+r.status);return r.text()})();
const data=new Map();for(const block of raw.replaceAll('\r','').trim().split(/\n\s*\n/)){
 const rows=block.split('\n').filter(l=>/^\d+\t/.test(l)).map(l=>l.split('\t'));
 for(const [id,form,,pos,,features,head,rel] of rows){
 if(!/^\p{Script=Tangut}+$/u.test(form))continue;
 const headPos=head==='0'?'ROOT':rows.find(r=>r[0]===head)?.[3];if(!headPos)continue;
 const evidence=[pos,rel,headPos,head==='0'?'root':Number(id)<Number(head)?'pre':'post',features.split('|').filter(x=>/^(Polarity|PronType|Reflex)=/.test(x)).join('|')].filter(Boolean).join(':');
 const counts=data.get(form)||new Map();counts.set(evidence,(counts.get(evidence)||0)+1);data.set(form,counts);
 }}
const forms=Object.fromEntries([...data].sort(([a],[b])=>a<b?-1:1).map(([f,c])=>[f,[...c].sort(([a,n],[b,m])=>m-n||(a<b?-1:1)).slice(0,4)]));
if(Object.keys(forms).length<500)throw Error('Incomplete source');
await writeFile(new URL('../lib/mica-syntax.json',import.meta.url),JSON.stringify({revision,forms})+'\n');
