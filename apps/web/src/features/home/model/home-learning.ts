import type { PersonalDaily } from '../../learning/model/personal-daily';
export const HOME_MINUTES=[5,10,20,30] as const;
export function parseHomeMinutes(value:unknown){return HOME_MINUTES.find(n=>String(n)===value)??null}
export type HomeBatch={target:number;due:number;fresh:number;estimatedMinutes:number|null;reason:string};
export type HomeTaskInput={checkpointRemaining:number;checkpointPending:number;busy:boolean;ready:boolean;wordCount:number;batch:HomeBatch|null;missing:number;cooling:number;personalPending?:boolean;personalPlan?:PersonalDaily|null;currentBankId?:string|null};
export function nextHomeTask(input:HomeTaskInput){
 if(input.checkpointRemaining>0)return {kind:'resume' as const,count:input.checkpointRemaining,pending:input.checkpointPending};
 if(input.busy||input.personalPending)return {kind:'loading' as const};
 const plan=input.personalPlan;
 if(plan&&plan.bankId===input.currentBankId&&plan.review.due>0&&plan.review.remaining>0){
  return {kind:'personal-review' as const,count:Math.min(plan.review.due,plan.review.remaining),bankId:plan.bankId};
 }
 if(!input.ready||!input.batch)return {kind:'unavailable' as const};
 if(input.batch.target>0)return {kind:'batch' as const,...input.batch};
 if(input.wordCount===0)return {kind:'import' as const};
 if(input.batch.reason==='budget')return {kind:'reading' as const,reason:'budget' as const};
 if(input.batch.reason==='time')return {kind:'time' as const};
 if(input.missing>0)return {kind:'fill' as const,count:input.missing};
 return {kind:'reading' as const,reason:input.cooling>0?'cooling' as const:'inventory' as const};
}

type HomeChapter={id:string;title:string;zh:string;status:'ready'|'completed'|'locked'};
export type HomeStory={level:string;title:string;summary:string;completed:number;chapters:HomeChapter[]};
export function nextStoryChapter(story:HomeStory|null,level:string){
 if(!story||story.level!==level)return null;
 return story.chapters.find(chapter=>chapter.status==='ready'&&chapter.id.trim())??null;
}
