export const isLocationQuestion=(focus:string)=>['detail','sequence','evidence'].includes(focus);
type Question={id:string;focus:string;ok:boolean};
export function validateScanMillis(raw:unknown,questions:readonly {focus:string}[],assessment:boolean,strategy:string,readingSeconds:number){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||!assessment||strategy!=='scan')throw Error('定位计时仅用于独立扫读测评');
 const count=questions.filter(q=>isLocationQuestion(q.focus)).length;
 if(!count||raw.length!==count||raw.some(n=>!Number.isSafeInteger(n)||n<1||n>3600000))throw Error('定位题计时数量或范围无效');
 if(raw.reduce((n,v)=>n+v,0)>readingSeconds*1000+1000)throw Error('定位计时超过本次阅读用时');
 return raw as number[];
}
export function scanResult(questions:readonly Question[],raw:unknown,readingSeconds:number,assessment:boolean,strategy:string){
 if(!Array.isArray(raw)||!raw.length)return null;
 let times:number[];try{times=validateScanMillis(raw,questions,assessment,strategy,readingSeconds)}catch{return null}
 const items=questions.filter(q=>isLocationQuestion(q.focus)).map((q,i)=>({...q,millis:times[i]}));
 const total=items.length,correct=items.filter(q=>q.ok).length,millis=times.reduce((n,v)=>n+v,0);
 const correctItems=items.filter(q=>q.ok);
 return {total,correct,millis,meanSeconds:Math.round(millis/total/100)/10,correctMeanSeconds:correct?Math.round(correctItems.reduce((n,q)=>n+q.millis,0)/correct/100)/10:null,items};
}
