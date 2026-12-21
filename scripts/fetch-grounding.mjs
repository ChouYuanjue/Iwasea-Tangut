// Install an optional, pinned external reference on the host. Never served as a web asset.
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
const ref='a2695dae20af20fc1d2b0c38295eb8b9a743d2eb',sha='a29c37269116f72c5319978dda6ddab1d4d3897cd17266492d0a23216548739e';
const file=process.argv[2]||fileURLToPath(new URL('../.resources/character-reference.json',import.meta.url));
const source='https://raw.githubusercontent.com/C27Ezx/TangutTranslator/'+ref+'/LiFanwenTangutList.json';
const raw=process.argv[3]?await readFile(process.argv[3]):await(async()=>{let r=await fetch(source,{signal:AbortSignal.timeout(40000)});if(!r.ok)throw Error('Reference download: '+r.status);return Buffer.from(await r.arrayBuffer());})();
if(createHash('sha256').update(raw).digest('hex')!==sha||JSON.parse(raw).length!==6000)throw Error('Unexpected reference snapshot; not installed');
await mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+process.pid+'.tmp';await writeFile(tmp,raw);await rename(tmp,file);
console.log('Installed the 6,000-row character reference. Source: TangutTranslator / Alan Downes, tangut.info.');
