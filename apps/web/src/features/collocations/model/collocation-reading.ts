import {validTargetTerms} from '../../reading/model/reading-lab-draft.ts';
// A saved expression may contain punctuation, placeholders or variants. Only a literal
// target accepted by the existing reading catalog is eligible; do not split it.
export function collocationReadingTarget(phrase:string){
 const term=phrase.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();
 return term.includes(' ')&&validTargetTerms([term])?term:null;
}
export function collocationReadingLocation(phrases:readonly string[]){
 if(!phrases.length||phrases.length>8)return null;
 const terms=phrases.map(collocationReadingTarget);
 if(terms.some(term=>term===null))return null;
 const unique=[...new Set(terms as string[])],targets=unique.join(', ');
 if(targets.length>500)return null;
 return {name:'reading-lab',query:{targets,unopened:'1'}};
}

export type ExpansionReadingResult={kind:'sense'|'collocation'|'phrase';text:string;action:'known'|'later'};
// Prefer deferred phrases, then confirmed phrases in batch order. No new learning quota.
export function expansionReadingSelection(results:readonly ExpansionReadingResult[]){
 const terms:string[]=[];
 for(const action of ['later','known'] as const)for(const row of results){
  if(row.action!==action||row.kind==='sense')continue;
  const term=collocationReadingTarget(row.text);
  if(!term||terms.includes(term)||!collocationReadingLocation([...terms,term]))continue;
  terms.push(term);
  if(terms.length===8)return terms;
 }
 return terms;
}
