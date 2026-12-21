import test from 'node:test';import {createServer,request as httpRequest} from 'node:http';import assert from 'node:assert/strict';import {bootstrap} from '../server.js';import {listProviderModels} from '../lib/draft.mjs';import {readConfig} from '../lib/provider-config.mjs';
const base='https://gateway.example.invalid/openai/v1';
const env={TANGUT_LLM_BASE_URL:base+'/',TANGUT_LLM_MODEL:'deepseek/deepseek-v4.1-flash',TANGUT_LLM_API_KEY:'example-unit-test-fixture',IWASEA_PREVIEW_PASSWORD:'preview password fixture only',HOST:'0.0.0.0'};
const authorization='Basic '+Buffer.from('iwasea:'+env.IWASEA_PREVIEW_PASSWORD).toString('base64');
async function use(opts,fn){const app=await bootstrap({env,...opts});await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+app.address().port;try{return await fn(origin,async(text,direction='txg-en')=>{const r=await fetch(origin+'/api/translate',{method:'POST',headers:{authorization,'Content-Type':'application/json'},body:JSON.stringify({text,direction,generate:true})});assert.equal(r.status,200);return [await r.json(),r.headers]});}finally{app.closeAllConnections();await new Promise(resolve=>app.close(resolve));}}
test('normalize a compatible base URL and fail closed without preview access control',async()=>{assert.throws(()=>readConfig({...env,TANGUT_LLM_MODEL:''}),/TANGUT_LLM_MODEL/);assert.throws(()=>readConfig({...env,TANGUT_LLM_BASE_URL:base+'/chat/completions'}),/without/);assert.throws(()=>readConfig({...env,TANGUT_LLM_BASE_URL:'http://example.invalid/v1'}),/HTTPS/);assert.throws(()=>readConfig({...env,TANGUT_LLM_BASE_URL:base+'?key='+env.TANGUT_LLM_API_KEY}),/must not contain/);assert.equal(readConfig(env).url,base);assert.ok(!readConfig({}).url);
 await assert.rejects(bootstrap({env:{...env,IWASEA_PREVIEW_PASSWORD:''}}),/IWASEA_PREVIEW_PASSWORD/);
 let network=0;await use({fetcher:async()=>{network++;throw Error('not expected');}},async(base,post)=>{
  for(const route of ['/','/api/status','/script.js','/api/translate']){const r=await fetch(base+route);assert.equal(r.status,401);assert.match(r.headers.get('www-authenticate'),/Iwasea preview/);}
  assert.deepEqual(await(await fetch(base+'/healthz')).json(),{ok:true});
  for(const file of ['/.env','/Dockerfile','/lib/provider-config.mjs'])assert.equal((await fetch(base+file,{headers:{authorization}})).status,404);
  const s=await(await fetch(base+'/api/status',{headers:{authorization}})).text();assert.ok(JSON.parse(s).modelAvailable);assert.ok(!s.includes(env.TANGUT_LLM_API_KEY));
  const [r]=await post('母亲不骑马。','zh-txg');assert.equal(r.kind,'composed');assert.equal(r.translation,'𗴺𘆝𗅋𗍰。');assert.equal(network,0);
 });});
test('DeepSeek-shaped chat returns final content, not reasoning or tools, from a generic gateway',async()=>{let calls=0;await use({fetcher:async(url,opts)=>{calls++;assert.equal(url,base+'/chat/completions');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer '+env.TANGUT_LLM_API_KEY);const args=JSON.parse(opts.body);assert.equal(args.model,env.TANGUT_LLM_MODEL);assert.equal(args.stream,false);assert.deepEqual(args.response_format,{type:'json_object'});assert.ok(!('thinking'in args)&&!('tools'in args)&&!('reasoning_effort'in args));assert.equal(args.messages.filter(v=>v.role==='system').length,1);assert.match(args.messages[0].content,/one JSON object/);assert.ok(args.messages.at(-1).content.includes('𘌽'));return Response.json({choices:[{finish_reason:'stop',message:{reasoning_content:'ignore this',content:'{"translation":"Thus have I heard:"}'}}]});}},async(_,post)=>{const [r]=await post('𘌽𗍊𗔘𗧓：');assert.equal(r.draftStatus,'generated');assert.equal(r.draft,'Thus have I heard:');assert.equal(calls,1);assert.ok(!JSON.stringify(r).includes(env.TANGUT_LLM_API_KEY));});});
test('upstream limits/auth/unknown model are distinguished and not retried',async()=>{for(const [code,name] of [[401,'provider-auth'],[403,'provider-auth'],[404,'provider-model'],[429,'provider-quota'],[503,'provider-unavailable']]){let calls=0;await use({fetcher:async()=>{calls++;return new Response('private upstream diagnostic '+env.TANGUT_LLM_API_KEY,{status:code});}},async(_,post)=>{const [r]=await post('𘌽𗍊𗔘𗧓：');assert.equal(r.draftStatus,name);assert.ok(!JSON.stringify(r).includes(env.TANGUT_LLM_API_KEY));assert.equal(calls,1);});}});
test('model budget limits uncertain text only, and model catalogue sends no text',async()=>{let now=1,calls=0;await use({quota:1,clock:()=>now,fetcher:async()=>{calls++;return new Response('rate limited',{status:429});}},async(_,post)=>{assert.equal((await post('𘌽𗍊𗔘𗧓：'))[0].draftStatus,'provider-quota');const [r,h]=await post('𘌽𗍊𗔘𗧓：');assert.equal(r.draftStatus,'rate-limit');assert.equal(h.get('retry-after'),'900');assert.equal((await post('母亲不骑马。','zh-txg'))[0].kind,'composed');assert.equal(calls,1);now+=900000;assert.equal((await post('𘌽𗍊𗔘𗧓：'))[0].draftStatus,'provider-quota');assert.equal(calls,2);});
 const list=await listProviderModels(readConfig(env),async(url,opts)=>{assert.equal(url,base+'/models');assert.equal(opts.body,undefined);assert.equal(opts.redirect,'error');return Response.json({data:[{id:env.TANGUT_LLM_MODEL}]});});assert.deepEqual(list,[env.TANGUT_LLM_MODEL]);});
test('end-to-end Node HTTP sends bearer auth and uses the returned translation through a local generic mock',async()=>{
 let hit=0;const gateway=createServer(async(req,res)=>{
  const chunks=[];for await(const c of req)chunks.push(c);
  if(req.headers.authorization!=='Bearer '+env.TANGUT_LLM_API_KEY){res.writeHead(401);return res.end();}
  const data=JSON.parse(Buffer.concat(chunks));if(req.url!=='/v1/chat/completions'||data.model!==env.TANGUT_LLM_MODEL||data.stream!==false||data.response_format?.type!=='json_object'){res.writeHead(400);return res.end();}
  hit++;res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{reasoning_content:'not part of the translation',content:'{"translation":"Thus have I heard:"}'}}]}));
 });await new Promise(r=>gateway.listen(0,'127.0.0.1',r));try{await use({env:{...env,TANGUT_LLM_BASE_URL:'http://127.0.0.1:'+gateway.address().port+'/v1/'}},async(_,post)=>{const [r]=await post('𘌽𗍊𗔘𗧓：');assert.equal(r.draft,'Thus have I heard:');assert.equal(r.draftCalls,1);assert.equal(hit,1);});}finally{gateway.closeAllConnections();await new Promise(r=>gateway.close(r));}
});
test('a public reading desk protects only model use, behind a loopback reverse proxy too',async()=>{
 const live={...env,HOST:'127.0.0.1',IWASEA_PUBLIC_READING:'1'};let calls=0;
 await assert.rejects(bootstrap({env:{...live,IWASEA_PREVIEW_PASSWORD:''}}),/public reading desk with a private model/);
 await use({env:live,fetcher:async()=>{calls++;return Response.json({choices:[{finish_reason:'stop',message:{content:'{"translation":"Thus have I heard:"}'}}]});}},async(base,signed)=>{
  const r=await fetch(base+'/');assert.equal(r.status,200);assert.match(await r.text(),/Iwasea/);
  const anonymousStatus=await(await fetch(base+'/api/status')).json();assert.equal(anonymousStatus.modelNeedsLogin,true);
  const body=text=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,direction:'txg-en',generate:true})});
  const gated=await(await fetch(base+'/api/translate',body('𘌽𗍊𗔘𗧓：'))).json();assert.equal(gated.draftStatus,'auth-required');
  const local=await(await fetch(base+'/api/translate',body('𗴺𘆝𗅋𗍰。'))).json();assert.equal(local.translation,'The mother does not ride the horse.');assert.equal(calls,0);
  const challenge=await fetch(base+'/api/model-access');assert.equal(challenge.status,401);assert.match(challenge.headers.get('www-authenticate'),/Iwasea preview/);
  const accepted=await fetch(base+'/api/model-access',{headers:{authorization},redirect:'manual'});assert.equal(accepted.status,303);assert.equal(accepted.headers.get('location'),'/');
  const [draft]=await signed('𘌽𗍊𗔘𗧓：');assert.equal(draft.draft,'Thus have I heard:');assert.equal(calls,1);
 });
});
test('only an explicitly trusted loopback ingress and known host apply HTTPS policy',async()=>{
 const name='iwasea.example.test',opts={env:{HOST:'127.0.0.1',IWASEA_HTTPS_HOST:name}};
 await assert.rejects(bootstrap({env:{HOST:'0.0.0.0',IWASEA_HTTPS_HOST:name}}),/loopback HOST/);
 await assert.rejects(bootstrap({env:{HOST:'127.0.0.1',IWASEA_HTTPS_HOST:'https://'+name+'/'} }),/exact DNS hostname/);
 await use(opts,async(base)=>{
  const request=(path,host,proto)=>new Promise((resolve,reject)=>{
   httpRequest(base+path,{headers:{...(host?{Host:host}:{}),...(proto?{'X-Forwarded-Proto':proto}:{})}},async res=>{
    const chunks=[];for await(const c of res)chunks.push(c);
    resolve({status:res.statusCode,headers:new Headers(res.headers),json:()=>JSON.parse(Buffer.concat(chunks))});
   }).on('error',reject).end();
  });
  const rel='/api/model-access?arg=https%3A%2F%2Fother.example%2F';const sent=await request(rel,name,'http');assert.equal(sent.status,308);assert.equal(sent.headers.get('location'),'https://'+name+rel);assert.equal(sent.headers.get('www-authenticate'),null);
  const good=await request('/healthz',name,'https');assert.deepEqual(await good.json(),{ok:true});assert.equal(good.headers.get('strict-transport-security'),'max-age=86400');
  const local=await request('/healthz');assert.equal(local.status,200);assert.equal(local.headers.get('strict-transport-security'),null);
  const other=await request('/healthz','another.example.test','http');assert.equal(other.status,200);assert.equal(other.headers.get('location'),null);
  const notTrusted=await request('/healthz',name,'https,http');assert.equal(notTrusted.status,400);
 });
});
