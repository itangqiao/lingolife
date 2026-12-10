export const readingDraftKey='lingolife.reading.lab.draft.v1';
export type DraftPhase='starting'|'reading'|'questions';
export type ReadingDraft={version:1;id:string;passageId:string;strategy:'full'|'skim'|'scan';phase:DraftPhase;elapsedMs:number;answers:Record<string,number>;savedAt:string};
const validId=(id:unknown):id is string=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function decodeReadingDraft(raw:string|null):ReadingDraft|null{
 if(raw===null)return null;
 let x:unknown;try{x=JSON.parse(raw)}catch{throw Error('阅读草稿格式损坏')}
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('无效阅读草稿');
 const d=x as Partial<ReadingDraft>;
 if(d.version!==1||!validId(d.id)||typeof d.passageId!=='string'||!d.passageId.trim()||d.passageId.length>200||!['full','skim','scan'].includes(d.strategy??'')||!['starting','reading','questions'].includes(d.phase??'')||!Number.isSafeInteger(d.elapsedMs)||d.elapsedMs!<0||d.elapsedMs!>3600000||typeof d.savedAt!=='string'||!Number.isFinite(Date.parse(d.savedAt))||new Date(d.savedAt).toISOString()!==d.savedAt||!d.answers||typeof d.answers!=='object'||Array.isArray(d.answers))throw Error('无效阅读草稿');
 const entries=Object.entries(d.answers);
 if(entries.length>30||entries.some(([k,v])=>!k||k.length>200||!Number.isInteger(v)||v<0||v>100)||d.phase==='starting'&&(d.elapsedMs!==0||entries.length))throw Error('无效答题草稿');
 return {...d,answers:Object.fromEntries(entries)} as ReadingDraft;
}
export function restoreDraftAnswers(d:ReadingDraft,questions:readonly {id:string;options:readonly string[]}[]){
 return Object.fromEntries(questions.flatMap(q=>{const v=Object.hasOwn(d.answers,q.id)?d.answers[q.id]:undefined;return v!==undefined&&Number.isInteger(v)&&v>=0&&v<q.options.length?[[q.id,v]]:[]}));
}
export function draftElapsed(ms:number){return Number.isFinite(ms)?Math.max(0,Math.min(3600000,Math.round(ms))):0}

// Only an active reading phase may update the clock display. Answer/result
// seconds are already finalized (including the minimum and timed-scan ceiling).
export function pauseReadingClock(elapsedMs:number,startedAt:number|null,now:number,phase:'catalog'|'reading'|'questions'|'result',seconds:number){
 const total=elapsedMs+(startedAt===null?0:Math.max(0,now-startedAt));
 return {elapsedMs:total,seconds:phase==='reading'?Math.min(3600,Math.floor(total/1000)):seconds};
}
