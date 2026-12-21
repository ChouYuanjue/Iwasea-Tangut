// stdin: JSON lines {"text":"...","direction":"en-txg"} (or zh-txg).
// Local mode exercises staged assets and the configured provider. Set IWASEA_TEST_URL for the public HTTP path.
import {readFile} from 'node:fs/promises';import {performance} from 'node:perf_hooks';
import {loadTranslator} from '../lib/core.mjs';import {providerChat} from '../lib/draft.mjs';import {readConfig} from '../lib/provider-config.mjs';
import {composeText} from '../public/compose.mjs';import {groundedDraft} from '../lib/grounded-draft.mjs';
const base=process.env.IWASEA_TEST_URL,eng=base?null:await loadTranslator(),cfg=base?null:readConfig(process.env);
async function tr(text,direction){
 if(base){const r=await fetch(new URL('/api/translate',base),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text,direction,generate:true}),signal:AbortSignal.timeout(100000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!j.draft&&!j.translation)throw Error(j.draftStatus||'empty');return j.draft||j.translation;}
 let r=eng.analyze(text,direction);if(r.translation)return r.translation;const chat=providerChat(cfg,fetch,{signal:AbortSignal.timeout(85000)});
 return (await (eng.stats.characterReferenceRows?groundedDraft(text,direction,eng,chat,composeText):composeText(text,direction,eng,chat))).translation;
}
const raw=process.argv[2]?await readFile(process.argv[2],'utf8'):await (async()=>{let s='';process.stdin.setEncoding('utf8');for await(const t of process.stdin)s+=t;return s;})();
const tests=raw.trim().split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l));
for(const {text,direction} of tests){const start=performance.now();try{const forward=await tr(text,direction);const back=await tr(forward,direction.split('-').reverse().join('-'));console.log(JSON.stringify({text,direction,forward,back,seconds:+((performance.now()-start)/1000).toFixed(2)}));}catch(e){console.log(JSON.stringify({text,direction,error:e.code||e.message}));process.exitCode=1;}}
