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
export const explicitRelation=s=>/(?:因为|因為|之所以|由于|由於|因此|因而|所以|如果|假如|倘若|要是|若是|只要|倘使|故而)|\b(?:if|because|therefore|hence|consequently|provided that|as a result|owing to|due to)\b|[,;]\s*so\b/iu.test(s);
