import {createHash} from 'node:crypto';
import type {Prisma} from '@prisma/client';
import {lookupScope,linkPlanLookups,nextWordEvents,summarizePlanVocabulary,type LookupSession,type WordEvent} from './reading-plan-vocabulary-rules';
const key=(sessionId:string,wordId:string)=>createHash('sha256').update(JSON.stringify(['reading-lab',sessionId,wordId])).digest('hex');
const after=(rows:readonly WordEvent[],now:Date)=>rows.map(r=>({wordId:r.wordId,createdAt:{gt:r.at,lte:now}}));
const events=(rows:readonly {wordId:string;_min:{createdAt:Date|null}}[]):WordEvent[]=>rows.flatMap(r=>r._min.createdAt?[{wordId:r.wordId,at:r._min.createdAt}]:[]);
export async function readPlanVocabulary(tx:Prisma.TransactionClient,sessions:readonly LookupSession[],since:Date,now:Date){
 const scope=lookupScope(sessions),meta={total:scope.total,checked:scope.forms.length,sessions:sessions.length};
 const words=scope.forms.length?await tx.word.findMany({where:{normalized:{in:scope.forms}},select:{id:true,normalized:true,text:true}}):[];
 const byForm=new Map(words.map(w=>[w.normalized,w]));
 const ids=[...new Set(sessions.flatMap(s=>[...new Set(s.lookups)].flatMap(form=>{const w=byForm.get(form);return w?[key(s.id,w.id)]:[]})))];
 const encounters=ids.length?await tx.vocabularyEncounter.findMany({where:{id:{in:ids},kind:'reading_lookup',createdAt:{gte:since,lte:now}},select:{id:true,wordId:true,kind:true,createdAt:true}}):[];
 const linked=linkPlanLookups(sessions,words,encounters,key,since,now);
 const promotionsGrouped=linked.length?await tx.wordBreadthDecision.groupBy({by:['wordId'],where:{action:'known',before:'NEW',after:'PASSIVE',OR:after(linked,now)},_min:{createdAt:true}}):[];
 const promotions=events(promotionsGrouped);
 const promoted=nextWordEvents(linked,promotions,now);
 const recallsGrouped=promoted.length?await tx.practiceAttempt.groupBy({by:['wordId'],where:{kind:'review',correct:true,OR:after(promoted,now)},_min:{createdAt:true}}):[];
 const recalls=events(recallsGrouped);
 const recalled=nextWordEvents(promoted,recalls,now);
 const outputsGrouped=recalled.length?await tx.vocabularyEncounter.groupBy({by:['wordId'],where:{kind:{in:['chat_used','life_used','story_used']},OR:after(recalled,now)},_min:{createdAt:true}}):[];
 const outputs=events(outputsGrouped);
 return summarizePlanVocabulary(meta,linked,promotions,recalls,outputs,now);
}
