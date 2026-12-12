import type {TargetHit} from '../reading/reading-targets';
export type ValueCoverage={tokens:number;withFormsPercent:number;exactPercent:number;recordedNew:number;unassessed:number;unknown:readonly {state:string}[]};
export type CorpusValue={tokens:number;exactPercent:number;withFormsPercent:number;newTypes:number;newOccurrences:number;newTypesPer1000:number;newOccurrencesPer1000:number;unassessed:number;targetTypes:number;targetOccurrences:number;targetOccurrencesPer1000:number;fit:'growth'|'easy'|'hard'};
const per1000=(count:number,tokens:number)=>Math.round(count*10000/tokens)/10;
export function corpusValue(c:ValueCoverage,hits:readonly TargetHit[]):CorpusValue|null{
 if(!Number.isSafeInteger(c.tokens)||c.tokens<=0||!Number.isFinite(c.withFormsPercent)||!Number.isFinite(c.exactPercent)||c.exactPercent<0||c.withFormsPercent<c.exactPercent||c.withFormsPercent>100||!Number.isSafeInteger(c.recordedNew)||!Number.isSafeInteger(c.unassessed)||c.recordedNew<0||c.unassessed<0||c.recordedNew+c.unassessed>c.tokens)return null;
 // The caller supplies the complete unknown list, before display truncation.
 const newTypes=c.unknown.filter(r=>r.state==='new').length;
 const targetOccurrences=hits.reduce((n,h)=>n+h.count,0);
 return {tokens:c.tokens,exactPercent:c.exactPercent,withFormsPercent:c.withFormsPercent,newTypes,newOccurrences:c.recordedNew,newTypesPer1000:per1000(newTypes,c.tokens),newOccurrencesPer1000:per1000(c.recordedNew,c.tokens),unassessed:c.unassessed,targetTypes:hits.length,targetOccurrences,targetOccurrencesPer1000:per1000(targetOccurrences,c.tokens),fit:c.withFormsPercent<95?'hard':c.withFormsPercent>98?'easy':'growth'};
}
export function rankCorpusValue<T extends {id:string;value?:CorpusValue|null}>(rows:readonly T[]){
 const bucket=(v:CorpusValue|null|undefined)=>!v?3:v.fit==='growth'?0:v.fit==='easy'?1:2;
 return [...rows].sort((a,b)=>{
  const x=a.value,y=b.value;
  const priority=bucket(x)-bucket(y);if(priority)return priority;
  if(!x||!y)return a.id.localeCompare(b.id);
  // For difficult texts favour the least lexical burden before breadth.
  if(x.fit==='hard'&&y.fit==='hard'&&x.withFormsPercent!==y.withFormsPercent)return y.withFormsPercent-x.withFormsPercent;
  return y.newTypesPer1000-x.newTypesPer1000||y.targetTypes-x.targetTypes||y.targetOccurrencesPer1000-x.targetOccurrencesPer1000||y.newTypes-x.newTypes||a.id.localeCompare(b.id);
 });
}
export const valueCharacterLimit=500000,valueCharacterBudget=3000000;
