// Editorial constructions aligned in several independent MiCA sentences.
// These are productive clause links, not saved translations or a modern codebook.
const links={consequence:'𘌽𘔼',condition:'𗓱',conditionalResult:'𗌭'};
export function clauseLinks(requested){
 const kinds=requested.map(x=>x||'none');return kinds.map((k,i)=>{
 if(k==='consequence'&&i>0)return links.consequence;
 if(k==='condition'&&kinds[i+1]==='conditionalResult')return links.condition;
 if(k==='conditionalResult'&&kinds[i-1]==='condition')return links.conditionalResult;
 return '';
 });
}
export function readingLinks(source){
 const hints=[];if(source.includes(links.consequence))hints.push([links.consequence,'Demonstrative + causal case: “for this reason / therefore” in MiCA lotus_sutra_0023, not “why?”. Connect source/effect across clauses when appropriate.']);
 if(source.includes(links.condition)&&source.indexOf(links.conditionalResult,source.indexOf(links.condition)+links.condition.length)>=0)hints.push(['𗓱 … 𗌭 …','Conditional opening followed by apodosis, as in MiCA lotus_sutra_0004; distinguish a hypothetical condition from two asserted events.']);
 return hints;
}
export const editorialLinks='Only for explicit causal or hypothetical relations: you may recast B because A as [A, therefore B], marking A link:none, B link:consequence. Recast if A then B as [condition A, conditionalResult B]. Use no link for mere sequence, topical dependence, a question about causes, quoted connectives, alternatives, concessives, or uncertain relations. Each clause link marks the relation immediately BEFORE that clause; the writer inserts its attested connector, so leave that connector out of units. Retain clausal negation, modality, and prohibition in their own units.';

// A recall aid for trying a different realization, not a translation rule. The
// planner separately decides whether the relation exists and how the clauses attach.
export const explicitRelation=s=>/(?:如果|假如|倘若|要是|若是|只要|倘使)|\b(?:if|provided that|in case)\b/iu.test(s);

export function clausePair(text){
 const parts=text.match(/[\p{Script=Tangut}\s]+/gu)?.map(s=>s.trim()).filter(Boolean)||[];
 if(parts.length!==2||/[^\p{Script=Tangut}\s，。！？；,.!?;]/u.test(text))return null;
 return parts;
}
// Never rewrite content words to fix a clause boundary. A local swap to the
// prohibitive is allowed only for the unambiguous generic negator in that clause.
export function realizePair(parts,plan,end='。'){
 if(!parts||parts.length!==2||!['cause','condition'].includes(plan?.kind)||![0,1].includes(plan.first))return null;
 const indices=[plan.first,1-plan.first];let slots=indices.map(j=>parts[j].replace(/^(?:𘌽𘔼|𗓱|𗌭)/u,''));
 if(plan.kind==='condition')slots[0]=slots[0].replace(/𗓱$/u,'');
 if(slots.some(s=>!s))return null;
 if(plan.prohibitResult===true&&slots[1].split('𗅋').length===2)slots[1]=slots[1].replace('𗅋','𗷙');
 const pref=clauseLinks(plan.kind==='cause'?['none','consequence']:['condition','conditionalResult']);
 return pref[0]+slots[0]+'，'+pref[1]+slots[1]+end;
}

export function pairedReading(source){
 const p=clausePair(source);if(!p)return null;
 if(p[0].startsWith(links.condition)&&p[1].startsWith(links.conditionalResult)){
  return {relation:'conditional',when:p[0].slice(links.condition.length),then:p[1].slice(links.conditionalResult.length)};
 }
 if(p[1].startsWith(links.consequence))return {relation:'causal',because:p[0],therefore:p[1].slice(links.consequence.length)};
 return null;
}

export function possibleProhibitionLoss(source,text,reading){
 // Inability and prohibition are distinct even when a general paraphrase
 // judge accepts both. This cue only requests a new candidate; the independent
 // reader and comparative judge still decide whether the alternative is better.
 const asks=/不要|别(?:去|再|把|让|开|关)|切勿|不得|不可擅自|請勿|请勿|\b(?:do not|don't|don’t|must not|never)\b/iu.test(source);
 const already=/不要|别|勿|禁止|不得|不许|\b(?:do not|don't|don’t|must not|never|forbidden|prohibited)\b/iu.test(reading);
 const segments=clausePair(text);return Boolean(asks&&!already&&segments&&segments.some(s=>s.includes('𗅋'))&&!text.includes('𗷙'));
}
