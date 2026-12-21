export function providerChat({url,model,key},fetcher=fetch){
 const endpoint=url.replace(/\/$/,'')+'/chat/completions';
 return async(messages,schema)=>{let response;const strict=schema?{type:'json_schema',json_schema:{name:'iwasea_output',strict:true,schema}}:null;
 for(const response_format of (strict?[strict,{type:'json_object'}]:[{type:'json_object'}])){
  response=await fetcher(endpoint,{method:'POST',headers:{'content-type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify({model,messages,temperature:0,max_tokens:480,stream:false,response_format}),signal:AbortSignal.timeout(90000)});
  if(response.ok){return (await response.json()).choices?.[0]?.message?.content??'';}
  if(![400,422].includes(response.status)||response_format!==strict)break;
  const reason=await response.text();if(!/schema|format|structured.output/i.test(reason))break;
 }throw Error('The configured translation backend returned HTTP '+response.status);};}
