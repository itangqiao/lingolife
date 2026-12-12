import type {TransferObservation,TransferWord} from './vocabulary-transfer';
import {vocabularyTransfer} from './vocabulary-transfer';
import {recallEvidence,type RecallAttempt} from '../../../shared/recall-evidence';
export type ProfileSense={id:string;fingerprint:string;part:string;meaning:string;example:string;mastery:string;reviewDueAt:Date|null;breadthDueAt:Date|null;collocations:{id:string;senseFingerprint:string;phrase:string;meaning:string;mastery:string;reviewDueAt:Date|null;breadthDueAt:Date|null}[]};
export function profileKnowledge(senses:readonly ProfileSense[]){
 const items=senses.map(s=>({...s,collocations:s.collocations.filter(c=>c.senseFingerprint===s.fingerprint)}));
 const chunks=items.flatMap(s=>s.collocations);
 const known=(mastery:string)=>['PASSIVE','LEARNING','ACTIVE'].includes(mastery);
 return {senseTotal:items.length,senseKnown:items.filter(s=>known(s.mastery)).length,collocationTotal:chunks.length,collocationKnown:chunks.filter(c=>known(c.mastery)).length,items:items.slice(0,20).map(s=>({id:s.id,part:s.part,meaning:s.meaning,example:s.example,mastery:s.mastery,reviewDueAt:s.reviewDueAt,breadthDueAt:s.breadthDueAt,collocationTotal:s.collocations.length,collocations:s.collocations.slice(0,10).map(({senseFingerprint,...c})=>c)}))};
}
export function profileEvidence(word:TransferWord,observations:readonly TransferObservation[],attempts:readonly RecallAttempt[],now:Date){
 return {transfer:vocabularyTransfer([word],observations,now)[0]??null,recall:recallEvidence(attempts,now)(word.id)};
}
