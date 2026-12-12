import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';

export type EncounterKind = 'reading_lookup' | 'reading_understood' | 'chat_seen' | 'chat_used';
type Vocabulary = {id:string;text:string;mastery:string};
type Schedule = {wordId:string;dueAt:Date|string|null};
type LastSeen = {wordId:string;last:Date|null};
export function matchVocabulary(content:string, vocabulary:string):boolean {
  const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();
  const term=normalize(vocabulary);
  if(!term)return false;
  const escaped=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return new RegExp('(?:^|[^\\p{L}\\p{N}_])'+escaped+'(?=$|[^\\p{L}\\p{N}_])','u').test(normalize(content));
}
export function rankVocabulary<T extends Vocabulary>(words:T[],schedules:Schedule[],mistakes:string[],lastSeen:LastSeen[],now:Date,limit=3){
  const schedule=new Map(schedules.map(s=>[s.wordId,s.dueAt]));
  const wrong=new Set(mistakes),seen=new Map(lastSeen.map(s=>[s.wordId,s.last?.getTime()??0]));
  return words.map(word=>{
    const dueAt=schedule.get(word.id),due=!!dueAt&&new Date(dueAt).getTime()<=now.getTime();
    const score=(wrong.has(word.id)?8:0)+(due?6:0)+(word.mastery==='NEW'?4:word.mastery==='PASSIVE'?3:word.mastery==='LEARNING'?2:0);
    const reason=wrong.has(word.id)?'错词回练':due?'复习到期':word.mastery==='NEW'?'优先生词':word.mastery==='PASSIVE'||word.mastery==='LEARNING'?'语境巩固':'主动运用';
    return {word,score,reason,last:seen.get(word.id)??0};
  }).sort((a,b)=>b.score-a.score||a.last-b.last||a.word.id.localeCompare(b.word.id)).slice(0,limit).map(({word,reason})=>({...word,reason}));
}
export function encounterId(parts:(string|number)[]){return createHash('sha256').update(JSON.stringify(parts)).digest('hex')}
export function chatEncounters(words:Vocabulary[],sessionId:string,seq:number,user:string,reply:string):Prisma.VocabularyEncounterCreateManyInput[]{
  return words.flatMap(word=>{
    const events:Prisma.VocabularyEncounterCreateManyInput[]=[];
    if(matchVocabulary(user,word.text))events.push({id:encounterId(['chat',sessionId,seq,word.id,'chat_used']),wordId:word.id,kind:'chat_used'});
    if(matchVocabulary(reply,word.text))events.push({id:encounterId(['chat',sessionId,seq+1,word.id,'chat_seen']),wordId:word.id,kind:'chat_seen'});
    return events;
  });
}
export const sampleReading='On her first day, Mia faced a difficult request. She wanted to get out of the meeting, but decided to handle it with care.';
