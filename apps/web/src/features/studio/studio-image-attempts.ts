export type ImageAttempt={path:string;taskKey:string;rowSnapshot:string;prompt:string;references:string[];model:string;bytes:number;recovered?:boolean};
export function revisedImagePrompt(original:string,suggestion:string){
 const advice=suggestion.trim();
 if(!advice)throw Error('暂无修改建议');
 const next=original.trim()+'\n\nRevision guidance (preserve the original story and visual canon):\n'+advice;
 if(next.length>4000)throw Error('合并后的提示词超过4000字符，请手动精简');
 return next;
}
export function retainImageAttempts(attempts:readonly ImageAttempt[],next:ImageAttempt){
 return [next,...attempts.filter(a=>a.path!==next.path)].slice(0,12);
}
