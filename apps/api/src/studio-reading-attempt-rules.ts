export type ReadingAttemptInput={id:string;answers:number[];activeSeconds:number|null;lookupClicks:number|null};
export const maxReadingSeconds=14400;
export function parseReadingAttempt(raw:unknown):ReadingAttemptInput{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('答题参数无效');
 const x=raw as Partial<ReadingAttemptInput>;
 if(typeof x.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x.id)||!Array.isArray(x.answers)||x.answers.length<2||x.answers.length>12||x.answers.some(v=>!Number.isInteger(v)||v<0||v>4))throw Error('需要有效答题标识及完整答案');
 if(x.activeSeconds!==null&&(typeof x.activeSeconds!=='number'||!Number.isInteger(x.activeSeconds)||x.activeSeconds<1||x.activeSeconds>maxReadingSeconds))throw Error('阅读时长无效');
 if(x.lookupClicks!==null&&(typeof x.lookupClicks!=='number'||!Number.isInteger(x.lookupClicks)||x.lookupClicks<0||x.lookupClicks>10000))throw Error('查词次数无效');
 if((x.activeSeconds===null)!==(x.lookupClicks===null))throw Error('计时和查词记录须同时提供或均为空');
 return {id:x.id,answers:[...x.answers],activeSeconds:x.activeSeconds,lookupClicks:x.lookupClicks};
}
export function matchesReadingAttempt(prior:{documentId:string;answers:number[];activeSeconds:number|null;lookupClicks:number|null},documentId:string,input:ReadingAttemptInput){
 return prior.documentId===documentId&&prior.activeSeconds===input.activeSeconds&&prior.lookupClicks===input.lookupClicks&&prior.answers.length===input.answers.length&&prior.answers.every((a,i)=>a===input.answers[i]);
}
export function estimatedWpm(words:number,seconds:number|null){
 return seconds!==null&&seconds>=10&&words>0?Math.round(words*60/seconds):null;
}
export type ReadingTimer={elapsedMs:number;startedAt:number|null;clicks:number;used:boolean};
export const emptyReadingTimer=():ReadingTimer=>({elapsedMs:0,startedAt:null,clicks:0,used:false});
export function startReadingTimer(state:ReadingTimer,now:number):ReadingTimer{return state.startedAt!==null?state:{...state,startedAt:now,used:true}}
export function pauseReadingTimer(state:ReadingTimer,now:number):ReadingTimer{return state.startedAt===null?state:{...state,elapsedMs:state.elapsedMs+Math.max(0,now-state.startedAt),startedAt:null}}
export function clickReadingTimer(state:ReadingTimer):ReadingTimer{return state.startedAt===null?state:{...state,clicks:Math.min(10000,state.clicks+1)}}
export function readingTimerSnapshot(state:ReadingTimer,now:number){
 const paused=pauseReadingTimer(state,now);
 return paused.used?{activeSeconds:Math.max(1,Math.min(maxReadingSeconds,Math.round(paused.elapsedMs/1000))),lookupClicks:paused.clicks}:{activeSeconds:null,lookupClicks:null};
}
