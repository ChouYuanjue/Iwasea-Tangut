// Tangut admits numeral + noun without an explicit classifier (e.g. "three characters";
// Guillaume Jacques, Tangut Language, Encyclopedia of Chinese Language and Linguistics, examples 8–10).
// A neutral compositional rendering; never claimed to be an attested sentence.
const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function word(n){return n<20?small[n]:tens[Math.floor(n/10)]+(n%10?'-'+small[n%10]:'');}
const byEn=new Map(Array.from({length:99},(_,i)=>[word(i+1).replace('-',' '),i+1]));
const plural=s=>({person:'people',butterfly:'butterflies',sheep:'sheep',deer:'deer',fish:'fish'}[s]||s+'s');
const clf=n=>({bird:'只',cat:'只',owl:'只',tiger:'只',dog:'只',peacock:'只',rabbit:'只',butterfly:'只',insect:'只',horse:'匹',fish:'条',dragon:'条',sheep:'只',deer:'只',king:'位',teacher:'位',person:'个',mother:'位',father:'位'}[n]||'个');
function asCount(n,k,num){const z=num.zh==='二'?'两':num.zh;const out=[num.txg+n[0],z+clf(n[2])+n[1],(k<=99?word(k):k)+' '+(k===1?n[2]:plural(n[2]))];out.count=k;return out;}
export function counted(s,lang,ns,numeral){
 for(const n of ns){const noun=n[2];if(['water','wind','sound of the wind','Buddha'].includes(noun))continue;let b,k;
 if(lang==='txg'){if(!s.endsWith(n[0]))continue;b=numeral(s.slice(0,-n[0].length),0);k=b?.number;}
 if(lang==='zh'){if(!s.endsWith(n[1]))continue;let h=s.slice(0,-n[1].length).replace(/[只隻个個条條匹头頭位名条條匹隻]$/u,'');b=numeral(h,1);k=b?.number;}
 if(lang==='en'){const low=s.toLowerCase().trim().replace(/^the /,'');const endings=[n[2],plural(n[2])];let h=null;for(const t of endings)if(low.endsWith(' '+t)){h=low.slice(0,-t.length).trim();break;}if(!h)continue;k=/^\d+$/.test(h)?Number(h):byEn.get(h.replaceAll('-',' '));b=k&&numeral(String(k),1);}
 if(b&&k)return asCount(n,k,b);
 }return null;}
export function nounForm(n,lang){return lang==='en'?n[2]:lang==='zh'?n[1]:n[0];}
