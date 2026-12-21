// Node 22+. This regenerates only the selected fields; raw source dumps are never bundled.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root = new URL('../public/data/',import.meta.url);
const save = (name,v) => writeFile(new URL(name, root),typeof v === 'string' ? v : JSON.stringify(v,null,0)+'\n');
const get = async url => {const r=await fetch(url,{headers:{'User-Agent':'TangutChineseTranslator/2.0 (https://github.com/ChouYuanjue/Tangut_Chinese_Translator)'},signal:AbortSignal.timeout(45000)}); if(!r.ok)throw Error(r.status+' '+url);return r.text()};
const ud='fa3c722fd7cb740038ec6607a3393e6b027572b9', cc='f1b731286914cacc4cd0c3ce636feaa8f186929a';
await mkdir(root,{recursive:true});
const src=await get('https://raw.githubusercontent.com/UniversalDependencies/UD_Tangut-MiCA/'+ud+'/txg_mica-ud-test.conllu');
const pairs=[];
for(const block of src.trim().replaceAll('\r','').split(/\n\s*\n/)){
  const fields=Object.fromEntries([...block.matchAll(/^# (sent_id|text|text_lzh) = (.+)$/gm)].map(([,k,v])=>[k,v.trim()]));
  if(fields.sent_id && /\p{Script=Tangut}/u.test(fields.text) && /\p{Script=Han}/u.test(fields.text_lzh))pairs.push({id:fields.sent_id,txg:fields.text,zh:fields.text_lzh});
}
if(pairs.length<100)throw Error('Unexpected aligned corpus size: '+pairs.length);
await save('passages.json',pairs);
const wiki='https://zh.wiktionary.org/w/api.php';
const request=async params=>{const b=JSON.parse(await get(wiki+'?'+new URLSearchParams({...params,format:'json',formatversion:'2',action:'query'})));if(b.error)throw Error(JSON.stringify(b.error));return b};
let revs;
try {revs=JSON.parse(await readFile(new URL('./wiktionary-revisions.json',import.meta.url),'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
if(!revs || process.argv.includes('--refresh-wiki')){
  const titles=new Set();
  for(const p of [{list:'embeddedin',eititle:'Template:txg-char',einamespace:'0',eilimit:'500'},{list:'embeddedin',eititle:'Template:txg-pron',einamespace:'0',eilimit:'500'},{list:'categorymembers',cmtitle:'Category:西夏語詞元',cmnamespace:'0',cmlimit:'500'}]){
    let c={}; do {const b=await request({...p,...c});for(const row of b.query[p.list]) if(/^\p{Script=Tangut}+$/u.test(row.title))titles.add(row.title);c=b.continue}while(c)
  }
  const names=[...titles].sort(),out=[];
  for(let i=0;i<names.length;i+=40){const b=await request({titles:names.slice(i,i+40).join('|'),prop:'revisions',rvprop:'ids'});out.push(...b.query.pages.flatMap(p=>p.revisions?[p.revisions[0].revid]:[]))}
  revs=out.sort((a,b)=>a-b);await writeFile(new URL('./wiktionary-revisions.json',import.meta.url),JSON.stringify(revs)+'\n');
}
const lex=[];
for(let i=0;i<revs.length;i+=32){
  const b=await request({revids:revs.slice(i,i+32).join('|'),prop:'revisions',rvprop:'ids|content',rvslots:'main'});
  for(const p of b.query.pages) for(const r of p.revisions??[]){
    const section=r.slots.main.content.split(/^==\s*(?:西夏語|西夏语)\s*==\s*$/m)[1]?.split(/^==[^=\n]+==\s*$/m)[0]??'';
    const senses=[...section.matchAll(/^# (.+)$/gm)].flatMap(([,line])=>{
      const s=line.replace(/<!--.*?-->/g,'').replace(/<ref\b[^>]*\/>|<ref\b[^>]*>.*?<\/ref>/g,'').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g,'$2').replace(/\[\[([^\]]+)\]\]/g,'$1').replace(/\{\{(?:l|link|m)\|zh\|([^|}]+)\}\}/g,'$1').replace(/'{2,}/g,'').trim();
      return /\p{Script=Han}/u.test(s) && !/[{}<>\[\]|]/.test(s) && s.length<=180?[s]:[];
    });
    if(senses.length)lex.push({txg:p.title,senses:[...new Set(senses)],rev:r.revid});
  }
}
lex.sort((a,b)=>a.txg<b.txg?-1:1);if(lex.length<70)throw Error('Unexpected lexical coverage: '+lex.length);
await save('lexicon.json',lex);
const base='https://raw.githubusercontent.com/BYVoid/OpenCC/'+cc+'/';
const dict=await get(base+'data/dictionary/TSCharacters.txt');
const simp=Object.fromEntries(dict.split('\n').filter(l=>l.includes('\t')&&!l.startsWith('#')).map(l=>{const [from,v]=l.trim().split('\t');return [from,v.split(' ')[0]]}));
await save('search-fold.json',simp);await save('OPENCC-LICENSE.txt',await get(base+'LICENSE'));
console.log(JSON.stringify({passages:pairs.length,lexemes:lex.length,foldCharacters:Object.keys(simp).length}));
