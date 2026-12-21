// Local or hosted single-process translator. Model calls stay server-side.
const {createServer}=require('node:http'),{readFile}=require('node:fs/promises'),path=require('node:path');
const {createHash,timingSafeEqual}=require('node:crypto');
const root=path.join(__dirname,'public');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml'};
const complete=new Set(['passage','lexeme','numeral','composed']);
const digest=value=>createHash('sha256').update(value).digest();
const gate=password=>password?digest('iwasea:'+password):null;
function allowed(header,proof){if(!proof)return true;
 if(typeof header!=='string'||!header.startsWith('Basic ')||header.length>1200)return false;
 return timingSafeEqual(digest(Buffer.from(header.slice(6),'base64')),proof);
}
async function bootstrap(opts={}){
 const {readConfig,validateConfig,requirePreviewGate,isLoopback}=await import('./lib/provider-config.mjs');
 const {loadTranslator}=await import('./lib/core.mjs'),{providerChat,ProviderError}=await import('./lib/draft.mjs'),{composeText}=await import('./public/compose.mjs');
 const env=opts.env??process.env,config=opts.config===undefined?readConfig(env):validateConfig(opts.config),available=Boolean(config.url&&config.model);
 const host=opts.host??env.HOST??'127.0.0.1',password=opts.previewPassword??env.IWASEA_PREVIEW_PASSWORD;
 requirePreviewGate({host,password:env.IWASEA_PUBLIC_MODEL==='1'?undefined:password,config});
 // Set this only behind a trusted, local terminator. Never honor a client's forwarded scheme on a network bind.
 const httpsHost=env.IWASEA_HTTPS_HOST?.trim().toLowerCase();
 if(httpsHost&&(!isLoopback(host)||!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(httpsHost)))
  throw Error('IWASEA_HTTPS_HOST requires an exact DNS hostname and a loopback HOST.');
 const publicReading=env.IWASEA_PUBLIC_READING==='1',publicModel=env.IWASEA_PUBLIC_MODEL==='1';
 if(publicModel&&(!publicReading||!httpsHost))throw Error('IWASEA_PUBLIC_MODEL requires public reading and a trusted loopback HTTPS proxy.');
 if(publicReading&&available&&!password&&!publicModel)throw Error('Set IWASEA_PREVIEW_PASSWORD for a public reading desk with a private model.');
 const proof=gate(publicModel?null:password),clock=opts.clock??Date.now,quota=opts.quota??24;
 const {clientNetwork,openPublicUsage,publicLimits,UsageLimit}=await import('./lib/public-usage.mjs');
 let usage;if(publicModel&&available){try{usage=openPublicUsage(opts.usagePath||(env.STATE_DIRECTORY&&path.join(env.STATE_DIRECTORY,'public-usage.json')),{clock,limits:opts.publicLimits??publicLimits});}catch{console.error('Public model usage accounting is unavailable; offline reading remains available.');}}
 const engine=await loadTranslator(opts.extraPath??env.TANGUT_DICTIONARY);
 let active=0,starts=[];const workingClients=new Set();
 const app=createServer(async(req,res)=>{
  function json(status,data,headers={}){
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(data));
  }
  try{
   const u=new URL(req.url,'http://localhost');
   const headerHost=req.headers.host?.toLowerCase();
   const atPublicHost=Boolean(httpsHost&&[httpsHost,httpsHost+':80',httpsHost+':443'].includes(headerHost));
   const viaHttps=atPublicHost&&req.headers['x-forwarded-proto']==='https';
   if(atPublicHost){
    const protocol=req.headers['x-forwarded-proto'];
    if(protocol==='http'){
     const target='https://'+httpsHost+u.pathname+u.search;
     res.writeHead(308,{Location:target,'Cache-Control':'no-store'});return res.end();
    }
    if(protocol!=='https')return json(400,{error:'Cannot verify the public scheme.'});
    res.setHeader('Strict-Transport-Security','max-age=86400');
   }
   if(req.method==='GET'&&u.pathname==='/healthz')return json(200,{ok:true});
   const signed=allowed(req.headers.authorization,proof),challenge={'WWW-Authenticate':'Basic realm="Iwasea preview", charset="UTF-8"'};
   if(!publicReading&&!signed)return json(401,{error:'Preview sign-in required.'},challenge);
   if(req.method==='GET'&&u.pathname==='/api/status')return json(200,{...engine.stats,modelAvailable:available,publicModel,modelNeedsLogin:Boolean(available&&publicReading&&proof&&!signed)});
   if(req.method==='GET'&&u.pathname==='/api/model-access'){
    if(!available||!publicReading||!proof)return json(404,{error:'Not found.'});
    if(!signed)return json(401,{error:'Sign in as iwasea to use the model.'},challenge);
    res.writeHead(303,{Location:'/', 'Cache-Control':'no-store'});return res.end();
   }
   if(req.method==='POST'&&u.pathname==='/api/translate'){
    if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return json(403,{error:'Cross-origin requests are not allowed.'});
    if(!(req.headers['content-type']||'').startsWith('application/json'))return json(415,{error:'Expected application/json.'});
    let total=0,chunks=[];for await(const c of req){total+=c.length;if(total>32768)return json(413,{error:'Input too large.'});chunks.push(c);}
    let body,result;try{body=JSON.parse(Buffer.concat(chunks));result=engine.analyze(body.text,body.direction??'auto');}catch(e){return json(400,{error:e.message});}
    if(body.generate!==true||complete.has(result.kind))return json(200,result);
    if(!available)return json(200,{...result,draftStatus:'not-configured'});
    if(!signed)return json(200,{...result,draftStatus:'auth-required'});
    if(active>=2)return json(200,{...result,draftStatus:'busy'},{'Retry-After':'20'});
    let client;
    const limit=e=>json(200,{...result,draftStatus:e.code},e.retryAfter?{'Retry-After':String(e.retryAfter)}:{});
    if(publicModel){
     const addr=viaHttps&&clientNetwork(req.headers['cf-connecting-ip']);
     if(!addr)return json(200,{...result,draftStatus:'public-client-unverified'});
     if(!usage)return json(200,{...result,draftStatus:'public-limits-unavailable'});
     client=usage.key(addr);
     if(workingClients.has(client))return json(200,{...result,draftStatus:'busy'},{'Retry-After':'20'});
     try{usage.reserve(client,'start');}catch(e){if(e instanceof UsageLimit)return limit(e);throw e;}
     workingClients.add(client);
    }else{
     const now=clock();starts=starts.filter(t=>t+900000>now);
     if(starts.length>=quota)return json(200,{...result,draftStatus:'rate-limit'},{'Retry-After':String(Math.max(1,Math.ceil((starts[0]+900000-now)/1000)))});
     starts.push(now);
    }
    active++;
    const abort=new AbortController(),onClose=()=>{if(!res.writableFinished)abort.abort();};
    res.once('close',onClose);
    try{
     const signal=AbortSignal.any([AbortSignal.timeout(85000),abort.signal]);
     const beforeRequest=client?({bytes})=>{
      if(bytes>publicLimits.requestBytes)throw new ProviderError('provider-budget');
      usage.reserve(client,'call');
     }:undefined;
     const draft=await composeText(body.text,result.direction,engine,providerChat(config,opts.fetcher,{signal,beforeRequest,maxRequests:client?publicLimits.requestCalls:12}));
     if(!res.destroyed)return json(200,{...result,draftStatus:'generated',draft:draft.translation,draftCalls:draft.calls});
    }catch(e){if(!res.destroyed){if(e instanceof UsageLimit)return limit(e);return json(200,{...result,draftStatus:e instanceof ProviderError?e.code:'provider-output'});}}
    finally{res.off('close',onClose);if(client)workingClients.delete(client);active--;}
    return;
   }
   if(req.method!=='GET'&&req.method!=='HEAD')return json(405,{error:'Method not allowed.'});
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
   if(!file.startsWith(root+path.sep))return json(404,{error:'Not found.'});
   const mime=MIME[path.extname(file)];if(!mime)return json(404,{error:'Not found.'});
   let data;try{data=await readFile(file);}catch{return json(404,{error:'Not found.'});}
   res.writeHead(200,{'Content-Type':mime,'X-Content-Type-Options':'nosniff',...(proof?{'Cache-Control':'private, no-store'}:{})});
   res.end(req.method==='HEAD'?undefined:data);
  }catch{if(!res.headersSent)return json(400,{error:'Invalid request.'});res.end();}
 });
 return app;
}
module.exports={bootstrap};
if(require.main===module)bootstrap().then(s=>{
 const p=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';
 s.listen(p,host,()=>console.log('Iwasea listening on '+host+':'+p));
}).catch(e=>{console.error(e.message);process.exitCode=1;});
