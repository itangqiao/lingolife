import { dictionaryCurationCandidates } from './sense-curation';
const canonical=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu,'');
type Sense={id:string;part:string;meaning:string;archivedAt:Date|null;fingerprint:string;mastery:string;collocations:{phrase:string;archivedAt:Date|null;senseFingerprint:string;corpusEvidence:unknown}[]};
export function glossCoverage(translation:string,snapshotId:string,senses:Sense[]){
 const candidates=dictionaryCurationCandidates(translation,snapshotId,{uncapped:true});
 let active=0,archived=0;
 const missing=candidates.filter(c=>{
  const matches=senses.filter(s=>canonical(s.part)===canonical(c.part)&&canonical(s.meaning)===canonical(c.meaning));
  if(matches.some(s=>!s.archivedAt)){active++;return false}
  if(matches.length){archived++;return false}
  return true;
 });
 return {candidates:candidates.length,active,archived,missing};
}
export function missingGlosses(translation:string,snapshotId:string,senses:Sense[]){
 return glossCoverage(translation,snapshotId,senses).missing;
}
export function summarizeGlossCoverage(rows:readonly {hasDictionary:boolean;referenceCoverage:{candidates:number;active:number;archived:number;missing:number}}[]){
 const result={wordsWithPairs:0,wordsWithoutPairs:0,candidates:0,active:0,archived:0,missing:0};
 for(const row of rows){
  if(!row.hasDictionary)continue;
  const r=row.referenceCoverage;
  if(r.candidates)result.wordsWithPairs++;else result.wordsWithoutPairs++;
  result.candidates+=r.candidates;result.active+=r.active;result.archived+=r.archived;result.missing+=r.missing;
 }
 return result;
}
type Group={snapshotId:string;headword:string;pos:string;partners:unknown};
export function missingAssociations(groups:Group[],senses:Sense[],minimum=10){
 const saved=senses.flatMap(s=>s.collocations.filter(c=>c.senseFingerprint===s.fingerprint));
 const result:{snapshotId:string;headword:string;pos:string;relation:string;partner:string;count:number;logDice:number}[]=[];
 for(const group of groups){
  if(!Array.isArray(group.partners))continue;
  for(const row of group.partners){
   if(!row||typeof row.relation!=='string'||!Array.isArray(row.items))continue;
   for(const p of row.items){
    if(!p||typeof p.partner!=='string'||!Number.isFinite(p.count)||p.count<minimum||!Number.isFinite(p.logDice))continue;
    if(saved.some(c=>{
     const e=c.corpusEvidence;
     return !!e&&typeof e==='object'&&!Array.isArray(e)&&'headword' in e&&'pos' in e&&'relation' in e&&'partner' in e&&e.headword===group.headword&&e.pos===group.pos&&e.relation===row.relation&&e.partner===p.partner;
    }))continue;
    result.push({snapshotId:group.snapshotId,headword:group.headword,pos:group.pos,relation:row.relation,partner:p.partner,count:p.count,logDice:p.logDice});
   }
  }
 }
 return result.sort((a,b)=>b.count-a.count||b.logDice-a.logDice||a.pos.localeCompare(b.pos)||a.relation.localeCompare(b.relation)||a.partner.localeCompare(b.partner));
}
