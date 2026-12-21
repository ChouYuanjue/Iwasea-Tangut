export const isLoopback=host=>['localhost','127.0.0.1','::1','[::1]'].includes(host);
const get=(env,key)=>env[key]?.trim();
export function readConfig(env=process.env){
 return validateConfig({url:get(env,'TANGUT_LLM_BASE_URL'),model:get(env,'TANGUT_LLM_MODEL'),key:get(env,'TANGUT_LLM_API_KEY')});
}
export function validateConfig(config){
 if(!config.url&&!config.model&&!config.key)return config;
 if(!config.url||!config.model)throw Error('Set both TANGUT_LLM_BASE_URL and TANGUT_LLM_MODEL.');
 let u;try{u=new URL(config.url);}catch{throw Error('TANGUT_LLM_BASE_URL must be an absolute URL.');}
 if(u.username||u.password||u.search||u.hash)throw Error('Model URL must not contain credentials, query values or a fragment.');
 if(u.protocol!=='https:'&&!(u.protocol==='http:'&&isLoopback(u.hostname)))throw Error('Use HTTPS for non-local model endpoints.');
 const url=u.href.replace(/\/+$/u,'');
 if(/\/chat\/completions$/u.test(url))throw Error('Use the API base URL, without /chat/completions.');
 if(config.key&&/[^\x21-\x7e]/u.test(config.key))throw Error('TANGUT_LLM_API_KEY must not contain spaces or control characters.');
 return {...config,url};
}
export function requirePreviewGate({host,password,config}){
 if(password&&(password.length<16||/[\u0000-\u001f\u007f]/u.test(password)))throw Error('IWASEA_PREVIEW_PASSWORD must contain at least 16 characters without control characters.');
 if(config.url&&!isLoopback(host)&&!password)throw Error('Set IWASEA_PREVIEW_PASSWORD before binding a model-enabled service outside loopback.');
}
