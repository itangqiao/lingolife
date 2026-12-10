export type EditableQuestion={prompt:string;options:string[];answer:number;explanation:string};
export function blankExerciseQuestion():EditableQuestion{return {prompt:'',options:['',''],answer:-1,explanation:''}}
export function removeExerciseOption(q:EditableQuestion,index:number):EditableQuestion{
 if(q.options.length<=2||!Number.isInteger(index)||index<0||index>=q.options.length)return q;
 return {...q,options:q.options.filter((_,i)=>i!==index),answer:q.answer===index?-1:q.answer>index?q.answer-1:q.answer};
}
export function moveExerciseQuestion<T>(questions:readonly T[],from:number,to:number):T[]{
 const next=[...questions];if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=next.length||to>=next.length)return next;
 const [item]=next.splice(from,1);next.splice(to,0,item);return next;
}
