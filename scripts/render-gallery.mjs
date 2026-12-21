// Rebuild the GitHub plates from the product font, corpus, translator and actual browser UI.
// Usage: node scripts/render-gallery.mjs (set EDGE_PATH to Chrome/Chromium on Linux or macOS).
import fs from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path';
import http from 'node:http'; import {spawn} from 'node:child_process'; import {setTimeout as wait} from 'node:timers/promises'; import assert from 'node:assert/strict';
import {bootstrap} from '../server.js';
const work=new URL('../docs/gallery/',import.meta.url), data=await fs.readFile(new URL('plates.html',work));
const app=await bootstrap({config:{}}), server=http.createServer((req,res)=>{if(req.url==='/__plates'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(data)}app.emit('request',req,res)});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'iwasea-gallery-')),exe=process.env.EDGE_PATH??(process.platform==='win32'?path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe'):'chromium');
const child=spawn(exe,['--headless=new','--hide-scrollbars','--disable-extensions','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});let socket;
try {
 let port;for(let i=0;i<100&&!port;i++){await wait(120);try{port=Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0])}catch{}}assert.ok(port);
 let tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>socket.onopen=r);
 let serial=0;const pending=new Map();socket.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){const [ok,fail]=pending.get(m.id);pending.delete(m.id);m.error?fail(Error(JSON.stringify(m.error))):ok(m.result)}};
 const cmd=(method,params={})=>new Promise((ok,fail)=>{const id=++serial;pending.set(id,[ok,fail]);socket.send(JSON.stringify({id,method,params}))});
 const js=async expression=>{const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value};
 async function until(expr){for(let i=0;i<80;i++){if(await js(expr))return;await wait(100)}throw Error('Failed condition: '+expr)}
 const size=(width,height,scale)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false});
 const image=async(name,clip)=>{const shot=await cmd('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:true,clip:{...clip,scale:1}}); await fs.writeFile(new URL(name+'.png',work),Buffer.from(shot.data,'base64'));console.log(name,JSON.stringify(clip),Buffer.byteLength(shot.data,'base64'))};
 const rect=sel=>js('(()=>{let a=document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect();return {x:a.left+scrollX,y:a.top+scrollY,width:a.width,height:a.height}})()');
 await cmd('Page.enable');await cmd('DOM.enable');await cmd('CSS.enable');await cmd('Network.enable');await cmd('Network.setBlockedURLs',{urls:['*fonts.googleapis.com*','*fonts.gstatic.com*']});
 await cmd('CSS.setLocalFontsEnabled',{enabled:false});await size(960,1050,1.5);await cmd('Page.navigate',{url:origin+'/__plates'});await until("document.body?.dataset.ready==='yes'");
 async function font(sel,n){const {root}=await cmd('DOM.getDocument');const {nodeId}=await cmd('DOM.querySelector',{nodeId:root.nodeId,selector:sel});const {fonts}=await cmd('CSS.getPlatformFontsForNode',{nodeId});assert.ok(fonts.some(f=>f.isCustomFont&&/Tangut/i.test(f.familyName)&&f.glyphCount>=n),JSON.stringify(fonts))}
 await font('.wood .tx',1);await font('#source-text',3);await font('.slot b',1);
 for(const id of ['masthead','historical','construction'])await image(id,await rect('#'+id));
 await size(960,900,1.5);await cmd('Page.navigate',{url:origin+'/'});await until("!!document.querySelector('#translate') && !document.querySelector('#translate').disabled");
 await js("document.querySelector('#direction').value='txg-en';document.querySelector('#input').value='𘝶𗦜𘃞。';document.querySelector('#translate').click();");await until("document.querySelector('#output').textContent==='Why is that?'"); await js('document.fonts.ready.then(()=>true)');await font('#input',3).catch(async()=>{assert.ok(await js("document.fonts.check('22px Tangut','𘝶𗦜𘃞')"))});
 // Capture the actual working desk, including its answer and source context; no recreated controls.
 const region=await js("(()=>{let a=document.querySelector('main').getBoundingClientRect(),e=document.querySelector('#evidence article')?.getBoundingClientRect()??document.querySelector('#status').getBoundingClientRect();return {x:0,y:0,width:960,height:Math.min(1050,Math.ceil(e.bottom+15))}})()");await image('reading-desk',region);
} finally {if(socket)socket.close();child.kill();server.closeAllConnections();await new Promise(r=>server.close(r));await wait(500);try{await fs.rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:180})}catch{}}
