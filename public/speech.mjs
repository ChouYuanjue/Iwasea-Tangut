// Recognize an attributed quotation, not an arbitrary sequence of adjacent nouns.
// The two attested framing examples are lotus_sutra_0052 and avatamsaka_sutra_0008.
export function speech(text,direction,nouns,fold){const [from,to]=direction.split('-');const end=/[：:]\s*$/u.test(text)?':':'.';
 const titles=[...nouns,['𗗚𗵃𘟙','海龙王','dragon king of the sea','sea dragon king']];
 const zh=s=>[...s].map(c=>fold[c]??c).join(''),en=s=>s.toLowerCase().replace(/^the\s+/,'').trim();
 const find=(s,l)=>titles.find(x=>l==='txg'?s===x[0]:l==='zh'?[x[1],...x.slice(3)].some(v=>zh(v)===zh(s)):x[2].toLowerCase()===en(s)||x.slice(3).includes(en(s)));
 let s=text.trim().replace(/[：:。.！!]\s*$/u,'').trim(),a,b,neg=false;
 if(from==='zh'){s=zh(s);const m=s.match(/^(.+?)(?:(不)?(?:告|告诉)(.+)|(?:向|对)(.+?)(不)?(?:说|说话|讲话))$/u);if(!m)return null;a=find(m[1],'zh');b=find(m[3]||m[4],'zh');neg=Boolean(m[2]||m[5]);}
 else if(from==='en'){const m=s.match(/^(.+?) (does not |doesn[’']t )?(?:speak(?:s)? to|say(?:s)? to|tell(?:s)?) (.+)$/iu);if(!m)return null;a=find(m[1],'en');b=find(m[3],'en');neg=!!m[2];}
 else{const m=s.match(/^(.*?)𗗙(𗅋)?(?:𘒣𘘥|𘒣𘘣|𘘥|𘒣)$/u);if(!m)return null;neg=!!m[2];for(const n of titles){if(!m[1].startsWith(n[0]))continue;const q=find(m[1].slice(n[0].length),'txg');if(q){a=n;b=q;break;}}}
 if(!a||!b)return null;const term=n=>n[2]==='Buddha'?'the Buddha':'the '+n[2];
 let translation;if(to==='txg')translation=a[0]+b[0]+'𗗙'+(neg?'𗅋':'')+'𘒣'+(end===':'?'：':'。');
 else if(to==='en'){translation=term(a)+(neg?' does not speak to ':' speaks to ')+term(b)+end;translation=translation[0].toUpperCase()+translation.slice(1);}
 else translation=a[1]+'对'+b[1]+(neg?'不说话':'说')+(end===':'?'：':'。');
 return {kind:'composed',direction,translation,alternatives:[],segments:[],unknown:[],passages:[],method:'Speaker + addressee + marker + speech verb',constructionSources:['lotus_sutra_0052','avatamsaka_sutra_0008']};}
