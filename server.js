// Zero-dependency local server. The same translator also runs as a static website.
const {createServer}=require('node:http'),{readFile}=require('node:fs/promises'),path=require('node:path');
const {pathToFileURL}=require('node:url'); const root=path.join(__dirname,'public');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml'};
async function bootstrap(opts={}){const {loadTranslator}=await import('./lib/core.mjs'),{providerChat}=await import('./lib/draft.mjs'),{composeText}=await import('./public/compose.mjs');const engine=await loadTranslator(opts.extraPath);const config=opts.config??{url:process.env.TANGUT_LLM_BASE_URL,model:process.env.TANGUT_LLM_MODEL,key:process.env.TANGUT_LLM_API_KEY};const available=Boolean(config.url&&config.model);
 if(available){const u=new URL(config.url);if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('Use HTTPS for non-local model endpoints.');}
 let active=0;return createServer(async(req,res)=>{const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
 try{const u=new URL(req.url,'http://localhost');if(req.method==='GET'&&u.pathname==='/api/status')return json(200,{...engine.stats,modelAvailable:available});
 if(req.method==='POST'&&u.pathname==='/api/translate'){
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return json(403,{error:'Cross-origin requests are not allowed.'});
  if(!(req.headers['content-type']||'').startsWith('application/json'))return json(415,{error:'Expected application/json.'});
  let total=0,chunks=[];for await(const c of req){total+=c.length;if(total>32768)return json(413,{error:'Input too large.'});chunks.push(c);}
  let body,result;try{body=JSON.parse(Buffer.concat(chunks));result=engine.analyze(body.text,body.direction??'auto');}catch(e){return json(400,{error:e.message});}
  if(body.generate!==true||['passage','lexeme','numeral','composed'].includes(result.kind))return json(200,result);
  if(!available)return json(200,{...result,draftStatus:'not-configured'});
  if(active>=2)return json(200,{...result,draftStatus:'busy'});
  active++; try{const draft=await composeText(body.text,result.direction,engine,providerChat(config,opts.fetcher));return json(200,{...result,draftStatus:'generated',draft:draft.translation,draftCalls:draft.calls});}catch{return json(200,{...result,draftStatus:'provider-error'});}finally{active--;}
 }
 if(req.method!=='GET'&&req.method!=='HEAD')return json(405,{error:'Method not allowed.'});
 const file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(root+path.sep))return json(404,{error:'Not found.'});const mime=MIME[path.extname(file)];if(!mime)return json(404,{error:'Not found.'});let data;try{data=await readFile(file);}catch{return json(404,{error:'Not found.'});}
 res.writeHead(200,{'Content-Type':mime,'X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);
 }catch{return json(400,{error:'Invalid request.'});}});
}
module.exports={bootstrap};
if(require.main===module)bootstrap().then(s=>{const p=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';s.listen(p,host,()=>console.log('Translator: http://'+host+':'+p));}).catch(e=>{console.error(e.message);process.exitCode=1;});