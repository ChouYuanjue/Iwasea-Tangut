import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const source='https://kaikki.org/dictionary/Tangut/kaikki.org-dictionary-Tangut.jsonl', file=process.argv[2];
const data=file?await readFile(file,'utf8'):await(async()=>{const r=await fetch(source);if(!r.ok)throw Error(r.status);return r.text()})();
const glossKeys=new Map((await readFile(new URL('english-sense-key.tsv',import.meta.url),'utf8')).trim().split(/\r?\n/).filter(l=>!l.startsWith('#')).map(l=>l.split('\t')));
const map=new Map();for(const line of data.trim().split('\n')){const e=JSON.parse(line);if(e.lang_code!=='txg'||!/^\p{Script=Tangut}+$/u.test(e.word))continue;
  const senses=e.senses?.flatMap(s=>(s.tags||[]).includes('no-gloss')?[]:s.glosses||[]).filter(s=>s&&s.length<300&&!/^\(This term needs a translation/.test(s))||[];
  if(!senses.length)continue;const old=map.get(e.word)??new Set();senses.forEach(s=>old.add(s));map.set(e.word,old);}
const records=[...map].map(([txg,ss])=>{const en=[...ss];const zh=[...new Set(en.map(s=>glossKeys.get(s.replace(/^to /,'').replace(/\.$/,''))).filter(Boolean))];return {txg,en,...(zh.length?{zh}:{})}}).sort((a,b)=>a.txg<b.txg?-1:1);
if(records.length<250)throw Error('Unexpected usable lexicon size');const tag=createHash('sha256').update(data).digest('hex');
await writeFile(new URL('../public/data/english-lexicon.json',import.meta.url),JSON.stringify({snapshotSha256:tag,records})+'\n');
console.log({words:records.length,senses:records.reduce((n,r)=>n+r.en.length,0),zhEntries:records.filter(r=>r.zh).length,sourceSha:tag});