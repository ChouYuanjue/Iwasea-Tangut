import {createHmac,randomBytes} from 'node:crypto';
import {isIP} from 'node:net';
import {dirname} from 'node:path';
import {closeSync,fsyncSync,openSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';

const DAY=86400000, WINDOW=900000;
export const publicLimits=Object.freeze({siteCalls:60,clientCalls:12,siteStarts:10,clientStarts:3,requestCalls:8,requestBytes:18000});
export class UsageLimit extends Error {
 constructor(code,retryAfter=0){super(code);this.code=code;this.retryAfter=retryAfter;}
}
export function clientNetwork(value){
 if(typeof value!=='string'||value.length>64)return null;
 const raw=value.trim(),version=isIP(raw);
 if(version===4)return raw;
 if(version!==6||raw.includes('%'))return null;
 // WHATWG normalization handles compression, case and mixed IPv4 in IPv6.
 const ip=new URL('http://['+raw+']').hostname.slice(1,-1),[left,right]=ip.split('::');
 const a=left?left.split(':'):[],b=right?right.split(':'):[];
 const units=right===undefined?a:[...a,...new Array(8-a.length-b.length).fill('0'),...b];
 if(units.slice(0,5).every(x=>x==='0')&&units[5]==='ffff'){
  const x=parseInt(units[6],16),y=parseInt(units[7],16);return [x>>8,x&255,y>>8,y&255].join('.');
 }
 return units.slice(0,4).join(':')+'/64';
}
const entry=()=>({starts:0,calls:0});
const validEntry=e=>e&&[e.starts,e.calls].every(n=>Number.isSafeInteger(n)&&n>=0);
function load(file,now){
 let state;try{state=JSON.parse(readFileSync(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;return {version:1,salt:randomBytes(32).toString('hex'),day:Math.floor(now/DAY),window:Math.floor(now/WINDOW),site:entry(),clients:{}};}
 if(state?.version!==1||!/^\p{ASCII_Hex_Digit}{64}$/u.test(state.salt)||![state.day,state.window].every(Number.isSafeInteger)||!validEntry(state.site)||!state.clients||Array.isArray(state.clients)||!Object.entries(state.clients).every(([k,v])=>/^[a-f0-9]{64}$/u.test(k)&&validEntry(v)))throw Error('Invalid usage state');
 return state;
}
function store(file,state){
 const temp=file+'.'+randomBytes(8).toString('hex')+'.tmp';
 try{
  writeFileSync(temp,JSON.stringify(state),{flag:'wx',mode:0o600,flush:true});
  renameSync(temp,file);
  if(process.platform!=='win32'){const fd=openSync(dirname(file),'r');try{fsyncSync(fd);}finally{closeSync(fd);}}
 }finally{try{unlinkSync(temp);}catch{}}
}
export function openPublicUsage(file,{clock=Date.now,limits=publicLimits}={}){
 if(!file)throw Error('Public usage storage is required');
 let state=load(file,clock()),failed=false;
 return {
  key(ip){return createHmac('sha256',Buffer.from(state.salt,'hex')).update(ip).digest('hex');},
  reserve(key,kind){
   if(failed)throw new UsageLimit('public-limits-unavailable');
   const now=clock(),day=Math.floor(now/DAY),window=Math.floor(now/WINDOW),next=structuredClone(state);
   if(day>state.day){next.day=day;next.window=window;next.site=entry();next.clients={};}
   else if(window>state.window){next.window=window;next.site.starts=0;for(const v of Object.values(next.clients))v.starts=0;}
   const v=next.clients[key]??entry();
   const retryDay=Math.ceil(Math.max(1000,(next.day+1)*DAY-now)/1000),retryWindow=Math.ceil(Math.max(1000,(next.window+1)*WINDOW-now)/1000);
   if(next.site.calls>=limits.siteCalls)throw new UsageLimit('public-site-limit',retryDay);
   if(v.calls>=limits.clientCalls)throw new UsageLimit('public-client-limit',retryDay);
   if(kind==='start'){
    if(next.site.starts>=limits.siteStarts)throw new UsageLimit('public-site-limit',retryWindow);
    if(v.starts>=limits.clientStarts)throw new UsageLimit('public-client-limit',retryWindow);
    next.site.starts++;v.starts++;
   }else{next.site.calls++;v.calls++;}
   next.clients[key]=v;
   try{store(file,next);state=next;}catch{failed=true;throw new UsageLimit('public-limits-unavailable');}
  }
 };
}
