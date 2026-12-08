export type RecurrenceKind='reading_lookup'|'reading_understood'|'chat_seen'|'chat_used'|'life_used'|'story_used'|'story_lookup'|'story_understood'|'story_recall_known'|'story_recall_missed';
export type RecurrenceTarget={id:string;text:string;meaning:string;example:string;mastery:string;reason:string;counts:Partial<Record<RecurrenceKind,number>>;last:string|null};
export type RecurrenceSummary={targets:RecurrenceTarget[];counts:Record<RecurrenceKind,number>;distinctWords:number;recent:{id:string;wordId:string;kind:RecurrenceKind;createdAt:string;word:{text:string}}[]};
export async function getRecurrence():Promise<RecurrenceSummary>{
 const r=await fetch('/api/recurrence');if(!r.ok)throw Error('词汇复现数据暂不可用，请确认数据库已升级');return r.json();
}
export const encounterLabels:Record<RecurrenceKind,string>={reading_lookup:'阅读查词',reading_understood:'阅读自评理解',chat_seen:'模型回复含词',chat_used:'英文输入含词',life_used:'人生事件表达含词',story_used:'主线故事表达含词',story_lookup:'主线故事查词',story_understood:'主线故事自评理解',story_recall_known:'主线回忆记得（自评）',story_recall_missed:'主线回忆遗漏（自评）'};
export async function recordReadingEncounter(wordId:string,documentId:string|undefined,offset:number,kind:'reading_lookup'|'reading_understood'){
 const r=await fetch('/api/recurrence/reading',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({wordId,documentId,offset,kind})});
 if(!r.ok)throw Error('本次词汇记录未保存，请重试');
}
