import { phoneticsQuestions } from '../practice/phonetics-content';
import { flowQuestions } from '../practice/connected-speech-content';
import { shadowingLessons } from '../practice/shadowing-content';
import { grammarCourses } from '../practice/grammar-path';
import { gradedReadingLabs } from '../reading/materials/graded-reading-questions';

export type TrainingModule='phonetics'|'flow'|'shadowing'|'grammar'|'reading';
export type TrainingRow={id:string;module:TrainingModule;level:string|null;kind:string;title:string;prompt:string;options:string[];answer:number|null;reference:string;explanation:string;source:string;groupId:string|null};
export const trainingModules=[
 {id:'phonetics',label:'语音基础',source:'phonetics-content.ts'},
 {id:'flow',label:'自然语流',source:'connected-speech-content.ts'},
 {id:'shadowing',label:'跟读训练',source:'shadowing-content.ts'},
 {id:'grammar',label:'语法知识树',source:'grammar-path.ts'},
 {id:'reading',label:'分级阅读理解',source:'graded-reading-questions.ts'}
] as const;
export function trainingRows():TrainingRow[]{
 return [
 ...phoneticsQuestions.map(q=>({id:q.id,module:'phonetics' as const,level:null,kind:q.kind,title:q.word,prompt:q.word,options:[...q.options],answer:q.answer,reference:'',explanation:q.explanation,source:'phonetics-content.ts',groupId:null})),
 ...flowQuestions.map(q=>({id:q.id,module:'flow' as const,level:q.level,kind:q.kind,title:q.context,prompt:q.prompt,options:[...q.options],answer:q.answer,reference:q.speech,explanation:q.note,source:'connected-speech-content.ts',groupId:null})),
 ...shadowingLessons.map(q=>({id:q.id,module:'shadowing' as const,level:q.level,kind:'shadowing',title:q.text,prompt:q.text,options:[],answer:null,reference:q.translation,explanation:q.focus,source:'shadowing-content.ts',groupId:null})),
 ...grammarCourses.flatMap(c=>c.questions.map(q=>({id:q.id,module:'grammar' as const,level:c.level,kind:c.category,title:c.title,prompt:q.prompt,options:[...q.options],answer:q.answer,reference:c.example,explanation:q.explanation,source:'grammar-path.ts',groupId:c.id}))),
 ...Object.entries(gradedReadingLabs).flatMap(([id,lab])=>lab.questions.map(q=>({id:q.id,module:'reading' as const,level:/^[abc][12]:/i.test(id)?id.slice(0,2).toUpperCase():null,kind:q.focus,title:lab.title,prompt:q.prompt,options:[...q.options],answer:q.correct,reference:q.quote,explanation:q.explanation,source:'graded-reading-questions.ts',groupId:id})))
 ];
}
export function trainingIssues(row:TrainingRow,duplicate=false){
 const issues:string[]=[];
 if(!row.id.trim()||duplicate)issues.push('题目 ID 缺失或重复');
 if(!row.prompt.trim())issues.push('题干缺失');
 if(!row.explanation.trim())issues.push('解析或指导缺失');
 if(row.module==='shadowing'){
  if(!row.reference.trim())issues.push('参考译文缺失');
 }else{
  if(row.options.length<2||row.options.some(o=>!o.trim()))issues.push('选项不足或为空');
  if(new Set(row.options.map(o=>o.trim().toLowerCase())).size!==row.options.length)issues.push('选项重复');
  if(row.answer===null||!Number.isInteger(row.answer)||row.answer<0||row.answer>=row.options.length)issues.push('答案索引无效');
 }
 return issues;
}
export function trainingCatalog(){
 const rows=trainingRows(),counts=new Map<string,number>();
 for(const row of rows){const key=row.module+':'+row.id;counts.set(key,(counts.get(key)||0)+1)}
 const items=rows.map(row=>({...row,issues:trainingIssues(row,(counts.get(row.module+':'+row.id)||0)>1)}));
 return {modules:trainingModules.map(m=>({...m,total:items.filter(q=>q.module===m.id).length,flagged:items.filter(q=>q.module===m.id&&q.issues.length).length})),items};
}
