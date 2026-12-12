import {analyzeMorphology,morphologyKeys,type MorphToken} from '../../shared/english-morphology';
import {learnerDifficulty} from '../../shared/learner-difficulty';
import {readingStructureCues} from './reading-structure-cues';
import type {PrismaClient} from '@prisma/client';
export type SentenceInput={id:string;text:string};
type Word={id?:string;text:string;mastery:string;lexemeKey?:string|null;meaning?:string;part?:string};
export const MAX_SENTENCES=150,MAX_CHARS=24000;
function validRange(id:string){const parts=id.split(':');if(parts.length!==2||!parts.every(v=>/^[0-9]+$/.test(v)))return false;const start=Number(parts[0]),end=Number(parts[1]);return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&end>start;}
export function validSentenceBatch(items:readonly SentenceInput[]){
 return items.length>0&&items.length<=MAX_SENTENCES&&new Set(items.map(x=>x.id)).size===items.length&&items.every(x=>typeof x.id==='string'&&/^\d+:\d+$/.test(x.id)&&x.id.length<=50&&validRange(x.id)&&typeof x.text==='string'&&x.text.trim()===x.text&&x.text.length>0&&x.text.length<=2000&&/[A-Za-z]/.test(x.text)&&!x.text.includes('\0'))&&items.reduce((n,x)=>n+x.text.length,0)<=MAX_CHARS;
}
export function sentenceEvidence(item:SentenceInput,words:Word[],tokens:MorphToken[]){
 const d=learnerDifficulty(item.text,words,tokens,{strictEvidence:true});
 return {id:item.id,total:d.total,recognized:d.recognized,newTokens:d.newTokens,inferredNew:d.inferredNew,inferredRecognized:d.inferredRecognized,unassessed:d.unassessed,unrecorded:d.unrecorded,conflicting:d.conflicting,review:d.review.slice(0,8),long:d.total>=25,structure:readingStructureCues(item.text,tokens)};
}
export type Evidence=ReturnType<typeof sentenceEvidence>;
export function prioritizeSentences(rows:readonly Evidence[]){
 // Count explicit learning targets first; uncertain evidence does not count as known difficulty.
 return [...rows].sort((a,b)=>b.newTokens-a.newTokens||b.inferredNew-a.inferredNew||Number(b.long)-Number(a.long)||b.total-a.total);
}
export async function analyzeReadingSentences(db:PrismaClient,items:readonly SentenceInput[]){
 if(!validSentenceBatch(items))throw Error('Invalid sentence batch');
 const tokens=items.map(item=>analyzeMorphology(item.text)),keys=morphologyKeys(tokens.flat());
 const words=keys.length?await db.word.findMany({where:{OR:[{lexemeKey:{in:keys}},{normalized:{in:keys}}]},select:{id:true,text:true,mastery:true,lexemeKey:true,meaning:true,part:true}}):[];
 const rows=items.map((item,i)=>sentenceEvidence(item,words,tokens[i]));
 return prioritizeSentences(rows);
}
