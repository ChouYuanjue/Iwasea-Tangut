// Dedicated, read-only check. Reads no keys from disk and submits no text.
import {readConfig} from '../lib/provider-config.mjs';import {listProviderModels} from '../lib/draft.mjs';
try{
 const config=readConfig();if(!config.url)throw Error('No provider configured.');
 const models=await listProviderModels(config);
 if(!models.includes(config.model)){console.error('Connected, but the configured model is not in this key’s model catalogue. Available model IDs:');console.error(models.join('\n'));process.exitCode=1;}
 else console.log('Model API authenticated; '+config.model+' is available. No text was sent.');
}catch(e){console.error(e.code||e.message);process.exitCode=1;}
