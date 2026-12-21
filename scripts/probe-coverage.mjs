import {readFile,appendFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const [dir,pool,version,out,concurrency='3']=process.argv.slice(2);
const get=n=>import(pathToFileURL(resolve(dir,n)));
const {loadTranslator}=await get('lib/core.mjs'),{providerChat}=await get('lib/draft.mjs'),{groundedDraft}=await get('lib/grounded-draft.mjs'),{composeText}=await get('public/compose.mjs'),{readConfig}=await get('lib/provider-config.mjs');
const engine=await loadTranslator(),all=JSON.parse(await readFile(pool,'utf8')),config=readConfig();
const trials=all.filter(r=>version!=='literal'||['phone','computing','transport','equipment'].includes(r.group));
let next=0;
const run=async()=>{while(next<trials.length){const r=trials[next++],start=Date.now(),chat=providerChat(config,fetch,{signal:AbortSignal.timeout(95000)});
 let calls=0;const ask=(...a)=>{calls++;return chat(...a)};
 try{
 const l=r.language,opt={lexicalGap:version};
 const hist=r.group.startsWith('historical-');
 const a=hist?null:await groundedDraft(r.text,l+'-txg',engine,ask,composeText,opt);
 const b=await groundedDraft(hist?r.text:a.translation,'txg-'+l,engine,ask,composeText,opt);
 const result={id:r.id,back:b.translation,calls,elapsed:Date.now()-start,...(a?{txg:a.translation,terms:a.coined||[]}:{})};
 await appendFile(out,JSON.stringify(result)+'\n');
 }catch(e){await appendFile(out,JSON.stringify({id:r.id,error:e.code||e.message,calls,elapsed:Date.now()-start})+'\n');}
}};
await Promise.all(Array.from({length:Number(concurrency)},run));
