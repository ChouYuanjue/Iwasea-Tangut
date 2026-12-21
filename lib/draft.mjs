export class ProviderError extends Error {
 constructor(code){super('Translation model: '+code);this.code=code;}
}
const statusCode=status=>({401:'provider-auth',403:'provider-auth',404:'provider-model',408:'provider-timeout',429:'provider-quota'})[status]||(status>=500?'provider-unavailable':'provider-error');
const headersFor=key=>key?{Authorization:'Bearer '+key}:{};
const isTimeout=e=>['TimeoutError','AbortError'].includes(e?.name);

export function providerChat({url,model,key},fetcher=fetch,{signal,maxRequests=12,beforeRequest}={}){
 const endpoint=url.replace(/\/+$/u,'')+'/chat/completions';
 let count=0;
 return async(messages,schema)=>{
  // JSON-object mode is shared by compatible APIs including DeepSeek. No vendor extensions.
  // Carry the desired shape in the messages so plain-chat implementations work too.
  const contract={role:'system',content:'Return only one JSON object, following this schema. Do not return reasoning or Markdown. '+JSON.stringify(schema??{type:'object'})};
  const requested=messages[0]?.role==='system'?[{...messages[0],content:messages[0].content+'\n'+contract.content},...messages.slice(1)]:[contract,...messages];
  let last;
  for(const useJson of [true,false]){
   if(++count>maxRequests)throw new ProviderError('provider-budget');
   if(signal?.aborted)throw new ProviderError('provider-timeout');
   const body=JSON.stringify({model,messages:requested,temperature:0,max_tokens:2048,stream:false,...(useJson?{response_format:{type:'json_object'}}:{})});
   beforeRequest?.({bytes:Buffer.byteLength(body)});
   let response;
   try{response=await fetcher(endpoint,{
    method:'POST',redirect:'error',headers:{'content-type':'application/json',...headersFor(key)},
    body,
    signal:signal?AbortSignal.any([AbortSignal.timeout(45000),signal]):AbortSignal.timeout(45000)
   });}catch(e){throw new ProviderError(isTimeout(e)?'provider-timeout':'provider-unavailable');}
   if(!response.ok){
    last=statusCode(response.status);
    if(!useJson||![400,422].includes(response.status))break;
    const reason=await response.text().catch(()=>'');
    if(!/response[_ ]format|json[_ ]object|structured.output/i.test(reason))break;
    continue;
   }
   let ch;try{ch=(await response.json())?.choices?.[0];}catch(e){throw new ProviderError(isTimeout(e)?'provider-timeout':'provider-output');}
   if(ch?.finish_reason&&ch.finish_reason!=='stop')throw new ProviderError('provider-output');
   const m=ch?.message?.content;
   const text=typeof m==='string'?m:Array.isArray(m)?m.filter(p=>p?.type==='text'&&typeof p.text==='string').map(p=>p.text).join(''):'';
   if(text.trim())return text;
   // Some JSON gateways (including DeepSeek) may return whitespace instead of JSON.
   if(!useJson||!ch)throw new ProviderError('provider-output');
   last='provider-output';
  }
  throw new ProviderError(last||'provider-error');
 };
}
export async function listProviderModels(config,fetcher=fetch){let response;try{
 response=await fetcher(config.url.replace(/\/+$/u,'')+'/models',{redirect:'error',headers:headersFor(config.key),signal:AbortSignal.timeout(12000)});
 }catch(e){throw new ProviderError(isTimeout(e)?'provider-timeout':'provider-unavailable');}
 if(!response.ok)throw new ProviderError(statusCode(response.status));
 try{const j=await response.json(),models=j.data.map(v=>v?.id).filter(v=>typeof v==='string');if(models.length)return models;}catch{}
 throw new ProviderError('provider-output');}
