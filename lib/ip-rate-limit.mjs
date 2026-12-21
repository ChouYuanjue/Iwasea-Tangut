import {isIP} from 'node:net';
const WINDOW=60_000, LIMIT=12;
export function clientIp(value){
 if(typeof value!=='string'||value.length>64)return null;
 const ip=value.trim(),version=isIP(ip);
 if(version===4)return ip;
 if(version!==6||ip.includes('%'))return null;
 const canonical=new URL('http://['+ip+']').hostname.slice(1,-1);
 const mapped=/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/u.exec(canonical);
 if(!mapped)return canonical;
 const [a,b]=mapped.slice(1).map(x=>parseInt(x,16));return [a>>8,a&255,b>>8,b&255].join('.');
}
// In-memory sliding window. Call once per incoming AI request, never per model call.
export function ipRateLimit(clock=()=>performance.now()){
 const byIp=new Map();let lastSweep=clock();
 return ip=>{
  const now=clock(),cutoff=now-WINDOW;
  if(now-lastSweep>=WINDOW){
   for(const [key,times] of byIp)if(times.at(-1)<=cutoff)byIp.delete(key);
   lastSweep=now;
  }
  const times=(byIp.get(ip)??[]).filter(t=>t>cutoff);
  if(times.length>=LIMIT)return Math.ceil((times[0]+WINDOW-now)/1000);
  times.push(now);byIp.set(ip,times);return 0;
 };
}
