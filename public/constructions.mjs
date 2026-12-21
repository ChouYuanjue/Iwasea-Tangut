import {numeral} from './numerals.mjs';
import {counted, nounForm} from './quantified.mjs';
import {speech} from './speech.mjs';
// Small, productive third-person present clause grammar, not a phrase translation table.
// Examples are generated, never labelled as attested sentences. See docs/translation.md.
const nouns=[
 ['𗔀','父亲','father','爸爸'],['𗴺','母亲','mother','妈妈'],['𘟙','国王','king','王'],['𗢳','佛','Buddha','佛陀'],['𗵃','龙','dragon'],['𗵃𘟙','龙王','dragon king'],['𗘂','狗','dog','犬'],['𘆝','马','horse'],['𗉟','猫','cat'],['𗋾','鱼','fish'],['𗉌','蝴蝶','butterfly'],['𗈃','鹿','deer'],['𗈔','猫头鹰','owl'],['𘎃','鸟','bird'],['𗍍','兔子','rabbit','兔'],['𗢨','人','person'],['𘘚','老师','teacher','教师'],['𗱈','老虎','tiger','虎'],['𘊏','昆虫','insect'],['𗂽','羊','sheep'],['𗀪','孔雀','peacock'],['𗋽','水','water'],['𗍄','风','wind'],['𗍄𗙏','风声','sound of the wind'],['𘈛','梦','dream']
];const verbs=[['𗍰','骑','ride','rides',1],['𗔘','听见','hear','hears',1],['𗜍','杀','kill','kills',1],['𗤄','询问','ask','asks',1],['𗄼','来','come','comes',0],['𗂯','睡觉','sleep','sleeps',0],['𗆮','死','die','dies',0],['𘅤','写','write','writes',0]];
const cut=s=>s.trim().replace(/[。.!！]$/u,'').trim(), det=s=>s.replace(/^(the|a|an)\s+/,'');
const simple=(s,lang)=>nouns.find(n=>lang==='en'?n[2].toLowerCase()===det(s.toLowerCase().trim()):lang==='zh'?[n[1],...n.slice(3)].includes(s.trim()):n[0]===s);
const noun=(s,lang)=>simple(s,lang)||counted(s,lang,nouns,numeral);
const phrase=(s,lang)=>s.count? nounForm(s,lang) :lang==='en'?(s[2]==='Buddha'?'the Buddha':'the '+s[2]):lang==='zh'?s[1]:s[0];
const grammar='Third-person clause; plain S–(O)–V order and preverbal negation.';
export function construction(text,direction,fold={}){const quote=speech(text,direction,nouns,fold);if(quote)return quote;const [from,to]=direction.split('-'),surface=cut(text);if(!surface||/[，、。；：！？;:?!\n]/.test(surface))return null;
 let subject,object,v,neg=false;const s=from==='zh'?[...surface].map(c=>fold[c]??c).join(''):surface;
 if(from==='txg'){
  for(const verb of verbs){if(!s.endsWith(verb[0]))continue;let args=s.slice(0,-verb[0].length);if(args.endsWith('𗅋')){neg=true;args=args.slice(0,-2);}if(verb[4]){const g=[...args];for(let j=1;j<g.length;j++){const a=noun(g.slice(0,j).join(''),'txg'),b=noun(g.slice(j).join(''),'txg');if(a&&b){[subject,object,v]=[a,b,verb];break;}}}else{subject=noun(args,'txg');if(subject)v=verb;}if(v)break;}
 }else if(from==='zh'){
  for(const verb of verbs){const idx=s.indexOf(verb[1]);if(idx<=0)continue;let pre=s.slice(0,idx);const np=pre.match(/(没有|没|未|不)$/u);neg=!!np;if(neg)pre=pre.slice(0,-np[1].length);
   const a=noun(pre,'zh'),post=s.slice(idx+verb[1].length),b=post?noun(post,'zh'):null;if(a&&(verb[4]?!!b:!post)){[subject,object,v]=[a,b,verb];break;}}
 }else{
  const low=s.toLowerCase().replace(/(does|do|did)n[’']t\b/g,'$1 not');for(const verb of verbs){const m=low.match(new RegExp('^(.+?) +((?:does|do|did) not +)?('+verb[2]+'|'+verb[3]+')(?: +(.+))?$'));if(!m)continue;
   const a=noun(m[1],'en'),b=m[4]?noun(m[4],'en'):null;if(a&&(verb[4]?!!b:!m[4])&&(!m[2]||m[3]===verb[2])){[subject,object,v]=[a,b,verb];neg=!!m[2];break;}}
 }
 if(!subject||!v)return null;let tr;if(to==='txg')tr=subject[0]+(object?.[0]||'')+(neg?'𗅋':'')+v[0]+'。';else if(to==='zh')tr=subject[1]+(neg?(v[2]==='hear'?'没':'不'):'')+v[1]+(object?.[1]||'')+'。';else {tr=phrase(subject,'en')+' '+(neg?(subject.count>1?'do not ':'does not ')+v[2]:subject.count>1?v[2]:v[3])+(object?' '+phrase(object,'en'):'')+'.';tr=tr[0].toUpperCase()+tr.slice(1);}
 return {kind:'composed',direction,translation:tr,alternatives:[],segments:[],unknown:[],passages:[],method:grammar};}
export const constructionLexicon={nouns,verbs};