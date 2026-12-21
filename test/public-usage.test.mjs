import test from 'node:test';import assert from 'node:assert/strict';
import {request} from 'node:http';import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {bootstrap} from '../server.js';import {clientNetwork,openPublicUsage,publicLimits} from '../lib/public-usage.mjs';
const host='iwasea.example.test',env={HOST:'127.0.0.1',IWASEA_PUBLIC_READING:'1',IWASEA_PUBLIC_MODEL:'1',IWASEA_HTTPS_HOST:host,TANGUT_LLM_BASE_URL:'https://api.example.invalid/v1',TANGUT_LLM_MODEL:'fixture',TANGUT_LLM_API_KEY:'synthetic-not-real'};
const fixture='𘌽𗍊𗔘𗧓：';const composed='𗴺𘆝𗅋𗍰。';
const day=86400000,windowMs=900000;
const dir=(t)=>mkdtemp(join(tmpdir(),'iwasea-usage-testing-')).then(d=>{t.after(()=>rm(d,{recursive:true,force:true}));return d;});
const fakeAnswer=()=>Response.json({choices:[{finish_reason:'stop',message:{content:'{"translation":"Thus have I heard:"}'}}]});
async function serve(config,fn){const app=await bootstrap(config);await new Promise(r=>app.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.address().port;
 function get(path,{ip='203.0.113.4',site=host,protocol='https',post,extra={}}={}){
  const body=post&&JSON.stringify({text:post,direction:'txg-en',generate:true});
  return new Promise((resolve,reject)=>{const req=request(base+path,{method:post?'POST':'GET',headers:{...(site?{Host:site}:{}),...(protocol?{'X-Forwarded-Proto':protocol}:{}),...(ip?{'CF-Connecting-IP':ip}:{}),...(body?{'Content-Type':'application/json'}:{}),...extra}},async res=>{const parts=[];for await(const c of res)parts.push(c);const raw=Buffer.concat(parts).toString();resolve({status:res.statusCode,headers:res.headers,raw,json:()=>JSON.parse(raw)});});
   req.on('error',reject);req.end(body);
  });
 }try{return await fn(get);}finally{app.closeAllConnections();await new Promise(r=>app.close(r));}
}
test('client buckets ignore IPv6 spelling and addresses within a /64, and normalize IPv4-mapped input',()=>{assert.equal(clientNetwork('2001:0DB8:1::4'),clientNetwork('2001:db8:1:0:ffff:eeee:ffff:1234'));assert.notEqual(clientNetwork('2001:db8:1::4'),clientNetwork('2001:db8:2::4'));assert.equal(clientNetwork('::ffff:192.0.2.5'),'192.0.2.5');assert.equal(clientNetwork('192.0.2.5, 192.0.2.6'),null);});
test('the absolute 60-call limit survives restart, no raw client IP is persisted, and UTC reset is explicit',async t=>{
 const file=join(await dir(t),'state.json');let now=2*day+windowMs;const args={clock:()=>now};let ledger=openPublicUsage(file,args);
 for(let i=0;i<60;i++){if(i===41)ledger=openPublicUsage(file,args);ledger.reserve(ledger.key('203.0.113.'+i),'call');}
 assert.throws(()=>ledger.reserve(ledger.key('203.0.113.200'),'call'),{code:'public-site-limit'});
 const text=await readFile(file,'utf8');assert.ok(!text.includes('203.0.113.'));assert.equal(JSON.parse(text).site.calls,60);
 now=3*day;ledger=openPublicUsage(file,args);ledger.reserve(ledger.key('203.0.113.200'),'call');assert.equal(JSON.parse(await readFile(file,'utf8')).site.calls,1);
});
test('public draft bursts are capped per-client and globally but refresh independently of call budgets',async t=>{
 const file=join(await dir(t),'state.json');let now=2*day+windowMs;const l=openPublicUsage(file,{clock:()=>now});
 const a=l.key('192.0.2.1');for(let i=0;i<3;i++)l.reserve(a,'start');
 assert.throws(()=>l.reserve(a,'start'),{code:'public-client-limit',retryAfter:900});
 for(let i=2;i<=8;i++)l.reserve(l.key('192.0.2.'+i),'start');
 assert.throws(()=>l.reserve(l.key('192.0.2.30'),'start'),{code:'public-site-limit',retryAfter:900});
 now+=windowMs;l.reserve(a,'start');
});
test('anonymous app has no sign-in, verifies the public edge, and counts even failed upstream call attempts',async t=>{
 const usagePath=join(await dir(t),'state.json');const limits={...publicLimits,siteCalls:3,clientCalls:2};let calls=0;
 const opts={env:{...env,IWASEA_PREVIEW_PASSWORD:'obsolete'},usagePath,publicLimits:limits,fetcher:async(url,args)=>{
   assert.equal(url,'https://api.example.invalid/v1/chat/completions');
   assert.equal(args.headers.Authorization,'Bearer synthetic-not-real');
   calls++;return calls===1?new Response('response_format is unsupported',{status:400}):fakeAnswer();
 }};
 await serve(opts,async get=>{
  const status=(await get('/api/status')).json();assert.equal(status.modelNeedsLogin,false);assert.equal(status.modelAvailable,true);assert.equal(status.publicModel,true);
  assert.equal((await get('/api/model-access')).status,404);
  assert.ok(!(await get('/')).raw.includes('Sign in for model translations'));
  const noEdge=await get('/api/translate',{post:fixture,ip:null,extra:{'X-Forwarded-For':'203.0.113.4'}});assert.equal(noEdge.json().draftStatus,'public-client-unverified');
  assert.equal((await get('/api/translate',{post:fixture,site:'localhost'})).json().draftStatus,'public-client-unverified');
  assert.equal(calls,0);
  assert.equal((await get('/api/translate',{post:fixture})).json().draft,'Thus have I heard:');assert.equal(calls,2);
  const perClient=await get('/api/translate',{post:fixture});assert.equal(perClient.json().draftStatus,'public-client-limit');assert.ok(+perClient.headers['retry-after']>0);
  assert.equal((await get('/api/translate',{post:fixture,ip:'203.0.113.5'})).json().draft,'Thus have I heard:');
  assert.equal((await get('/api/translate',{post:fixture,ip:'203.0.113.6'})).json().draftStatus,'public-site-limit');
  assert.equal((await get('/api/translate',{post:composed,ip:'203.0.113.6'})).json().translation,'The mother does not ride the horse.');
  assert.equal(calls,3);
 });
 await serve(opts,async get=>{assert.equal((await get('/api/translate',{post:fixture,ip:'203.0.113.7'})).json().draftStatus,'public-site-limit');});assert.equal(calls,3);
});
test('missing or damaged accounting disables anonymous calls and leaves offline translation working',async t=>{
 const usagePath=join(await dir(t),'damaged.json');await writeFile(usagePath,'{not valid');
 await serve({env,usagePath,fetcher:async()=>{throw Error('must not access gateway');}},async get=>{
  assert.equal((await get('/api/translate',{post:fixture})).json().draftStatus,'public-limits-unavailable');
  assert.equal((await get('/api/translate',{post:composed})).json().translation,'The mother does not ride the horse.');
 });
 await assert.rejects(bootstrap({env:{...env,IWASEA_HTTPS_HOST:''}}),/trusted loopback HTTPS proxy/);
});
