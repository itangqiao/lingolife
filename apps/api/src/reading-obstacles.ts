import {analyzeMorphology,morphologyKeys,type MorphToken} from './english-morphology';
import {learnerDifficulty} from './learner-difficulty';
import type {PrismaClient} from '@prisma/client';
export type SentenceInput={id:string;text:string};
type Word={text:string;mastery:string;lexemeKey?:string|null};
export const MAX_SENTENCES=150,MAX_CHARS=24000;
export function validSentenceBatch(items:readonly SentenceInput[]){
 return items.length>0&&items.length<=MAX_SENTENCES&&new Set(items.map(x=>x.id)).size===items.length&&items.every(x=>typeof x.id==='string'&&/^\d+:\d+$/.test(x.id)&&x.id.length<=50&&typeof x.text==='string'&&x.text.trim()===x.text&&x.text.length>0&&x.text.length<=2000&&/[A-Za-z]/.test(x.text)&&!x.text.includes('\0'))&&items.reduce((n,x)=>n+x.text.length,0)<=MAX_CHARS;
}
export function sentenceEvidence(item:SentenceInput,words:Word[],tokens:MorphToken[]){
 const d=learnerDifficulty(item.text,words,tokens);
 return {id:item.id,total:d.total,recognized:d.recognized,newTokens:d.newTokens,inferredNew:d.inferredNew,inferredRecognized:d.inferredRecognized,unassessed:d.unassessed,conflicting:d.conflicting,review:d.review.filter(t=>t.kind==='new'||t.kind==='inferred-new').slice(0,8),long:d.total>=25};
}
export type Evidence=ReturnType<typeof sentenceEvidence>;
export function prioritizeSentences(rows:readonly Evidence[]){
 // Count explicit learning targets first; uncertain evidence does not count as known difficulty.
 return [...rows].sort((a,b)=>b.newTokens-a.newTokens||b.inferredNew-a.inferredNew||Number(b.long)-Number(a.long)||b.total-a.total);
}
export async function analyzeReadingSentences(db:PrismaClient,items:readonly SentenceInput[]){
 if(!validSentenceBatch(items))throw Error('Invalid sentence batch');
 const tokens=items.map(item=>analyzeMorphology(item.text)),keys=morphologyKeys(tokens.flat());
 const words=keys.length?await db.word.findMany({where:{OR:[{lexemeKey:{in:keys}},{normalized:{in:keys}}]},select:{text:true,mastery:true,lexemeKey:true}}):[];
 const rows=items.map((item,i)=>sentenceEvidence(item,words,tokens[i]));
 return prioritizeSentences(rows);
}
