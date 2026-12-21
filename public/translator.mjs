import {construction} from './constructions.mjs';
import {createEnglish} from './english.mjs';
import {numeral,numeralSource} from './numerals.mjs';
// Shared browser / Node translation core. All indexing and private dictionaries stay local.
export const directions=['txg-zh','zh-txg','txg-en','en-txg'];
const tangut=/^[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]+$/u;
const decoration=/^[\p{P}\p{Z}\s]$/u;
const wholeHan=/\p{Script=Han}/u;
export const labels={numeral:'数词',passage:'文献对句',lexeme:'词典译项',segments:'分词参考',none:'尚无对应译项'};
const cleanSense=s=>String(s??'').trim();
const zhKeys=s=>[s,...s.split(/[，,；;、／/]/u),s.replace(/[（(][^（）()]+[）)]/gu,'')].map(cleanSense).filter(x=>x&&x.length<=28&&wholeHan.test(x));
function triePut(root,k,v){let t=root;for(const c of k){if(!t.has(c))t.set(c,new Map());t=t.get(c);}if(!t.has(null))t.set(null,[]);t.get(null).push(v);}
const grams=str=>{const a=[...str];return new Set(a.slice(1).map((v,i)=>a[i]+v));};
export function createTranslator({passages,lexicon,fold={},extra=[],readings={},englishLexicon=[],englishReadings={}}){
  const en=createEnglish({passages,englishLexicon,englishReadings,extra}); const learned={...fold};
  function key(s){let out='',prev='';for(const c of s.trim().normalize('NFC')){if(decoration.test(c)||/[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u.test(c))continue;const n=c==='𖿠'&&tangut.test(prev)?prev:(learned[c]??c);out+=n;prev=n;}return out;}
  const trees=[new Map(),new Map()], exact=[new Map(),new Map()];
  const rows=passages.map(p=>({...p,keys:[key(p.txg),key(p.zh)]}));
  for(const p of rows){for(const d of [0,1]){const k=p.keys[d];if(!k)continue;if(!exact[d].has(k))exact[d].set(k,[]);exact[d].get(k).push(p);}}
  const entries=[];
  function add(txg,senses,source){if(typeof txg!=='string'||!tangut.test(txg)||[...txg].length>32)return;
    const ss=[...new Set(senses.map(cleanSense).filter(s=>s&&s.length<=240))];if(!ss.length)return;
    const entry={txg,senses:ss,source};entries.push(entry);
    triePut(trees[0],key(txg),entry);
    const keys=new Set(ss.flatMap(zhKeys).map(key).filter(Boolean));for(const v of keys)triePut(trees[1],v,entry);
  }
  for(const e of lexicon)add(e.txg,e.senses,{kind:'wiki',rev:e.rev});
  for(const e of englishLexicon)if(e.zh)add(e.txg,e.zh,{kind:"enwiki-zh",title:e.txg});
  for(const e of extra)add(e.word??e.character??e.txg,Array.isArray(e.senses)?e.senses:[e.explanationCN],{kind:'user'});
  const output=(entry,d)=>d?entry.txg:entry.senses.join('；');
  const view=p=>({id:p.id,txg:p.txg,zh:p.zh,...(readings[p.id]?{modern:readings[p.id]}:{})});
  const aliases=new Map();for(const p of rows)for(const alias of readings[p.id]??[]){const k=key(alias);if(!aliases.has(k))aliases.set(k,[]);aliases.get(k).push(p);}
  function analyze(text,direction='auto'){
    if(typeof text!=='string'||!text.trim())throw Error('先输入要翻译的文字。');
    if([...text].length>2000)throw Error('每次最多输入 2,000 个字符。');
    if(direction==='auto')direction=/[\u{17000}-\u{187ff}\u{18d00}-\u{18d7f}]/u.test(text)?'txg-zh':'zh-txg';
    if(!directions.includes(direction))throw Error('请选择正确的翻译方向。');
    if(direction==='txg-en'||direction==='en-txg'){const res=en.analyze(text,direction);return res.kind==='passage'?res:(construction(text,direction,fold)??res);}
    const d=directions.indexOf(direction),k=key(text);
    const number=numeral(text,d);if(number && (number.number>9 || /^[0-9]+$/.test(text.trim())))return {direction,kind:'numeral',translation:d?number.txg:number.zh,number:number.number,source:numeralSource,alternatives:[],segments:[],unknown:[],passages:[]};
    if(!k||!(d?wholeHan.test(k):[...k].some(c=>tangut.test(c))))throw Error(d?'请输入中文；西夏文请切换方向。':'请输入西夏文字；中文请切换方向，私用区旧编码请先转 Unicode。');
    const hit=exact[d].get(k)??[],alias=(!hit.length&&d)?(aliases.get(k)??[]):[];
    if(hit.length||alias.length){const refs=hit.length?hit:alias,opts=[...new Set(refs.map(p=>d?p.txg:p.zh))];return {direction,kind:'passage',match:hit.length?'source':'modern-paraphrase',translation:opts[0],alternatives:opts.slice(1),passages:refs.map(view),segments:[],unknown:[]};}
    const composed=construction(text,direction,fold);if(composed)return composed;
    // DP: prefer maximum character coverage, then multi-character entries; don't guess across punctuation.
    const a=[...text.trim().normalize('NFC')].filter(c=>!/[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u.test(c));
    const n=a.length,best=new Array(n+1);best[n]={score:0};
    for(let i=n-1;i>=0;i--){
      const punct=decoration.test(a[i]);
      best[i]={score:best[i+1].score,next:i+1,type:punct?'punct':'unknown'};
      let tree=trees[d],prev='';
      for(let j=i;j<n&&j-i<32;j++){if(decoration.test(a[j]))break;let c=learned[a[j]]??a[j];if(c==='𖿠'&&tangut.test(prev))c=prev;prev=c;tree=tree.get(c);if(!tree)break;
        if(tree.has(null)){const len=j-i+1,score=best[j+1].score+len*100000+len*len; if(score>best[i].score)best[i]={score,next:j+1,type:'word',entries:tree.get(null)};}
      }
    }
    const segments=[],unknown=[];for(let i=0;i<n;){const st=best[i],s=a.slice(i,st.next).join('');if(st.type==='unknown'&&segments.at(-1)?.type==='unknown')segments.at(-1).text+=s;
      else{const seen=new Set(),choices=[];for(const e of st.entries??[]){const value=output(e,d);if(!seen.has(value)){seen.add(value);choices.push({value,source:e.source,gloss:e.senses.join('；')});}}
      segments.push({text:s,type:st.type,choices});}i=st.next;}
    for(const s of segments)if(s.type==='unknown')unknown.push(s.text);
    const words=segments.filter(s=>s.type==='word'), single=words.length===1&&!unknown.length;
    const kind=single?'lexeme':words.length?'segments':'none';
    const qg=grams(k);
    const related=rows.map(p=>{const t=p.keys[d],all=[...k].length;let score=0;if(t.includes(k))score=3+all/[...t].length;
      else if([...k].length>=3){const tg=grams(t),ov=[...qg].filter(g=>tg.has(g)).length;if(ov>=2 && ov/qg.size>=.35)score=ov/(qg.size+tg.size-ov);}return {p,score};})
      .filter(o=>o.score>0).sort((a,b)=>b.score-a.score).slice(0,4).map(({p})=>view(p));
    return {direction,kind,translation:single?words[0].choices[0].value:'',alternatives:single?words[0].choices.slice(1).map(c=>c.value):[],passages:related,segments,unknown};
  }
  return {analyze,stats:{passages:rows.length,entries:entries.length,englishEntries:en.count,englishReadings:en.examples}};
}
