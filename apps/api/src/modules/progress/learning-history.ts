import { normalizeWord } from '../../shared/normalize';

type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : {};
}
function integer(value: unknown, max = 2147483647): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? Math.min(value,max) : 0;
}
export type DayActivity = { date:string; practice:number; review:number };
function validDateKey(key:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(key))return false;
  const date=new Date(key+'T00:00:00.000Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===key;
}
export function readDaily(value: unknown): DayActivity[] {
  if(!Array.isArray(value))return [];
  const result=new Map<string,DayActivity>();
  for(const raw of value){const row=record(raw);if(typeof row.date==='string'&&validDateKey(row.date))result.set(row.date,{date:row.date,practice:integer(row.practice),review:integer(row.review)});}
  return [...result.values()];
}
export function parseLearningHistory(payload:unknown) {
  const state=record(record(payload).state), practice=record(state.practice);
  const reviews:{normalized:string;step:number;dueAt:Date|null;reviews:number}[]=[];
  for(const raw of Array.isArray(state.words)?state.words:[]){
    const word=record(raw);if(typeof word.word!=='string')continue;
    const normalized=normalizeWord(word.word);
    const due=typeof word.reviewDue==='string'?new Date(word.reviewDue):null;
    const dueAt=due&&Number.isFinite(due.getTime())?due:null;
    const count=integer(word.reviews);
    if(count||dueAt)reviews.push({normalized,step:integer(word.reviewStep,4),dueAt,reviews:count});
  }
  const missions=Object.entries(record(state.missionAnswers)).flatMap(([key,value])=>typeof value==='string'&&value.trim()&&value.length<=4000?[{normalized:normalizeWord(key),answer:value}]:[]);
  const mistakes=Object.entries(record(practice.mistakes)).filter(([,value])=>integer(value)>0).map(([key])=>normalizeWord(key));
  const daily=readDaily(Object.entries(record(state.activity)).map(([date,value])=>({...record(value),date})));
  const completed=integer(practice.completed),correct=integer(practice.correct,completed);
  const chapter=integer(state.chapter,5)||1;
  const score=(value:unknown,fallback:number)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=100?value:fallback;
  const journey={spatialIndex:integer(state.spatialIndex,6),sceneIndex:chapter-1,alex:score(state.alex,45),mia:score(state.mia,30),choices:integer(state.choices)};
  return {reviews,missions,mistakes,daily,completed,correct,chats:integer(state.chats),journey};
}

export function legacyHistoryEvidence(history:ReturnType<typeof parseLearningHistory>){
  const {spatialIndex,sceneIndex,alex,mia,choices}=history.journey;
  const journey=spatialIndex>0||sceneIndex>0||choices>0||alex!==45||mia!==30;
  const summary=history.completed>0||history.chats>0||history.daily.some(day=>day.practice>0||day.review>0);
  return {journey,summary};
}

export function makeActivityWeek(now:Date,timeZone:string,attempts:{createdAt:Date;kind:string}[],historical:DayActivity[]=[]):DayActivity[] {
  const formatter=new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  const key=(date:Date)=>{
    const parts=formatter.formatToParts(date);
    const part=(name:string)=>parts.find(p=>p.type===name)?.value||'';
    return [part('year').padStart(4,'0'),part('month'),part('day')].join('-');
  };
  const today=new Date(key(now)+'T00:00:00.000Z'),days=new Map<string,DayActivity>();
  for(let i=6;i>=0;i--){const date=new Date(today.getTime()-i*86400000).toISOString().slice(0,10);days.set(date,{date,practice:0,review:0});}
  for(const entry of historical){const day=days.get(entry.date);if(day){day.practice+=entry.practice;day.review+=entry.review;}}
  for(const attempt of attempts){const day=days.get(key(attempt.createdAt));if(day&&attempt.createdAt<=now)day[attempt.kind==='review'?'review':'practice']++;}
  return [...days.values()];
}
