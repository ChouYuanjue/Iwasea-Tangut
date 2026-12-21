import test from 'node:test';import assert from 'node:assert/strict';import {request} from 'node:http';
import {bootstrap} from '../server.js';import {clientIp,ipRateLimit} from '../lib/ip-rate-limit.mjs';
const host='iwasea.example.test',env={HOST:'127.0.0.1',IWASEA_PUBLIC_READING:'1',IWASEA_PUBLIC_MODEL:'1',IWASEA_HTTPS_HOST:host,TANGUT_LLM_BASE_URL:'https://api.example.invalid/v1',TANGUT_LLM_MODEL:'fixture',TANGUT_LLM_API_KEY:'synthetic-not-real',IWASEA_PREVIEW_PASSWORD:'obsolete'};
const fixture='𘌽𗍊𗔘𗧓：',composed='𗴺𘆝𗅋𗍰。';
const answer=()=>Response.json({choices:[{finish_reason:'stop',message:{content:'{"translation":"Thus have I heard:"}'}}]});
async function serve(opts,fn){
 const app=await bootstrap({env,...opts});await new Promise(r=>app.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.address().port;
 function get(path,{ip='203.0.113.4',site=host,protocol='https',post,extra={}}={}){
  const body=post&&JSON.stringify({text:post,direction:'txg-en',generate:true});
  return new Promise((resolve,reject)=>{const req=request(base+path,{method:post?'POST':'GET',headers:{...(site?{Host:site}:{}),...(protocol?{'X-Forwarded-Proto':protocol}:{}),...(ip?{'CF-Connecting-IP':ip}:{}),...(body?{'Content-Type':'application/json'}:{}),...extra}},async res=>{const parts=[];for await(const c of res)parts.push(c);const raw=Buffer.concat(parts).toString();resolve({status:res.statusCode,headers:res.headers,raw,json:()=>JSON.parse(raw)});});
   req.on('error',reject);req.end(body);
  });
 }
 try{return await fn(get);}finally{app.closeAllConnections();await new Promise(r=>app.close(r));}
}
test('rolling 60-second window counts only each exact IP and expires automatically',()=>{
 assert.equal(clientIp('2001:0DB8::1'),clientIp('2001:db8:0:0::1'));
 assert.notEqual(clientIp('2001:db8::1'),clientIp('2001:db8::2'));
 assert.equal(clientIp('::ffff:192.0.2.5'),'192.0.2.5');
 assert.equal(clientIp('192.0.2.5, 192.0.2.6'),null);
 let now=0;const wait=ipRateLimit(()=>now);
 for(let j=0;j<12;j++)assert.equal(wait('203.0.113.1'),0);
 assert.equal(wait('203.0.113.1'),60);assert.equal(wait('203.0.113.2'),0);
 now=59_900;assert.equal(wait('203.0.113.1'),1);now=60_000;assert.equal(wait('203.0.113.1'),0);
});
test('ordinary public translations and provider fallback share one click; only the 13th click from one IP gets 429',async()=>{
 let calls=0,now=1000;
 await serve({clock:()=>now,fetcher:async(url,args)=>{
   assert.equal(url,'https://api.example.invalid/v1/chat/completions');
   assert.equal(args.headers.Authorization,'Bearer synthetic-not-real');
   calls++;return calls===1?new Response('response_format is unsupported',{status:400}):answer();
 }},async get=>{
  const status=(await get('/api/status')).json();assert.equal(status.publicModel,true);assert.equal(status.modelNeedsLogin,false);
  assert.equal((await get('/api/model-access')).status,404);
  assert.equal((await get('/api/translate',{post:fixture,ip:null,extra:{'X-Forwarded-For':'203.0.113.4'}})).json().draftStatus,'public-client-unverified');
  assert.equal((await get('/api/translate',{post:fixture,site:'localhost'})).json().draftStatus,'public-client-unverified');
  assert.equal(calls,0);
  for(let i=0;i<12;i++)assert.equal((await get('/api/translate',{post:fixture})).json().draft,'Thus have I heard:');
  assert.equal(calls,13);
  const blocked=await get('/api/translate',{post:fixture});assert.equal(blocked.status,429);assert.equal(blocked.headers['retry-after'],'60');assert.equal(blocked.json().draftStatus,'rate-limit');assert.equal(calls,13);
  assert.equal((await get('/api/translate',{post:composed})).json().translation,'The mother does not ride the horse.');assert.equal(calls,13);
  assert.equal((await get('/api/translate',{post:fixture,ip:'203.0.113.5'})).json().draft,'Thus have I heard:');
  now+=60_000;assert.equal((await get('/api/translate',{post:fixture})).json().draft,'Thus have I heard:');
 });
});
test('no site-wide cap or shared concurrency queue across visitors',async()=>{
 let count=0;await serve({fetcher:async()=>{count++;await new Promise(r=>setTimeout(r,4));return answer();}},async get=>{
  for(let group=0;group<6;group++){
   const results=await Promise.all(Array.from({length:11},(_,i)=>get('/api/translate',{post:fixture,ip:'203.0.113.'+(1+group*11+i)})));
   assert.ok(results.every(r=>r.status===200&&r.json().draft==='Thus have I heard:'));
  }
 });assert.equal(count,66);
});
