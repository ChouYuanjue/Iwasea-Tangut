import {readFile} from 'node:fs/promises';
import {createTranslator} from '../public/translator.mjs';
import {parallelTerms} from './parallel-terms.mjs';
import {concordance} from './concordance.mjs';
import {buildSenseIndex} from './character-grounding.mjs';
export async function loadTranslator(extraPath=process.env.TANGUT_DICTIONARY,referencePath=process.env.IWASEA_CHARACTER_REFERENCE){
 const read=async n=>JSON.parse(await readFile(new URL('../public/data/'+n+'.json',import.meta.url),'utf8'));
 const [passages,lexicon,fold,readings,en,englishReadings,extra]=await Promise.all(['passages','lexicon','search-fold','readings','english-lexicon','english-readings'].map(read).concat(extraPath?readFile(extraPath,'utf8').then(t=>JSON.parse(t.replace(/^\uFEFF/,''))):[]));
 const engine=createTranslator({passages,lexicon,fold,readings,englishLexicon:en.records,englishReadings,extra:extra||[]});
 let dictionary=[];try{dictionary=JSON.parse(await readFile(referencePath||new URL('../.resources/character-reference.json',import.meta.url),'utf8'));}catch(e){if(referencePath||e.code!=='ENOENT')throw e;}
 engine.parallelTerms=parallelTerms(passages);
 engine.concordance=concordance(passages,englishReadings);
 engine.senses=buildSenseIndex({dictionary,wiki:en.records,zh:lexicon,fold});
 const syntax=JSON.parse(await readFile(new URL('./mica-syntax.json',import.meta.url),'utf8')).forms;
 engine.senses.usage=form=>syntax[form]?.filter(([pattern])=>/^(ADP|PART|SCONJ|CCONJ|AUX):/.test(pattern)).slice(0,2);
 engine.stats.characterReferenceRows=dictionary.length;engine.stats.groundedForms=engine.senses.size;return engine;
}
