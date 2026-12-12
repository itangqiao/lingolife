import { parseReadingIllustrations, type ReadingIllustration } from '../../../shared/learning/reading/illustrations.ts';
import {libraryLevels,type CreationLevel} from '../catalog/model/studio-library.ts';
export type CandidateMode='reading'|'exercise';
export type CandidateQuestion={prompt:string;options:string[];answer:number;explanation:string};
export type Candidate={format:1;mode:CandidateMode;level:CreationLevel;title:string;questions:CandidateQuestion[];paragraphs?:string[];vocabulary?:{text:string;meaning:string}[];mainIdea?:string;illustrations?:ReadingIllustration[]};
export type CandidateReport={candidate:Candidate|null;issues:string[]};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max;
const normalized=(v:string)=>v.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function reviewStudioCandidate(raw:string,mode:CandidateMode,level:CreationLevel):CandidateReport{
 const fail=(issues:string[]):CandidateReport=>({candidate:null,issues});
 if(!raw.trim()||raw.length>12000)return fail(['候选内容为空或超过长度限制']);
 const clean=raw.trim().replace(/^\x60\x60\x60(?:json)?\s*\n([\s\S]*?)\n\x60\x60\x60$/i,'$1');
 let value:unknown;try{value=JSON.parse(clean)}catch{return fail(['需要完整 JSON；旧版纯文本候选可手动转换，原文保留'])}
 if(!record(value))return fail(['候选必须是 JSON 对象']);
 const issues:string[]=[];
 if(value.format!==1)issues.push('格式版本必须为 1');
 if(value.mode!==mode)issues.push('候选类型与创作类型不一致');
 if(value.level!==level||!libraryLevels.includes(value.level as CreationLevel))issues.push('候选等级与创作等级不一致');
 if(!text(value.title,120))issues.push('标题为空或超过 120 字符');
 const questions:CandidateQuestion[]=[];
 const max=mode==='reading'?12:30;
 if(!Array.isArray(value.questions)||value.questions.length<2||value.questions.length>max)issues.push('题目数量应为 2–'+max);
 else value.questions.forEach((q,i)=>{
  const label='第 '+(i+1)+' 题：';
  if(!record(q)||!text(q.prompt,1000)||!text(q.explanation,2000)){issues.push(label+'题干或解析为空、格式错误或过长');return}
  if(!Array.isArray(q.options)||q.options.length<2||q.options.length>5||!q.options.every(o=>text(o,500))){issues.push(label+'需要 2–5 个有效选项');return}
  const options=(q.options as string[]).map(o=>o.trim());
  if(new Set(options.map(normalized)).size!==options.length)issues.push(label+'存在重复选项');
  if(typeof q.answer!=='number'||!Number.isInteger(q.answer)||q.answer<0||q.answer>=options.length){issues.push(label+'答案索引无效');return}
  questions.push({prompt:q.prompt.trim(),options,answer:q.answer,explanation:q.explanation.trim()});
 });
 if(new Set(questions.map(q=>normalized(q.prompt))).size!==questions.length)issues.push('存在重复题干');
 let paragraphs:string[]|undefined,vocabulary:{text:string;meaning:string}[]|undefined,mainIdea:string|undefined;
 if(mode==='reading'){
  if(!Array.isArray(value.paragraphs)||value.paragraphs.length<2||value.paragraphs.length>12||!value.paragraphs.every(p=>text(p,4000)))issues.push('阅读正文需要 2–12 个有效段落');
  else paragraphs=(value.paragraphs as string[]).map(p=>p.trim());
  if(!Array.isArray(value.vocabulary)||value.vocabulary.length<1||value.vocabulary.length>20||!value.vocabulary.every(v=>record(v)&&text(v.text,200)&&text(v.meaning,1000)))issues.push('需要 1–20 条含英文词汇和释义的记录');
  else vocabulary=(value.vocabulary as {text:string;meaning:string}[]).map(v=>({text:v.text.trim(),meaning:v.meaning.trim()}));
  if(!text(value.mainIdea,1000))issues.push('缺少主旨或主旨过长');else mainIdea=value.mainIdea.trim();
 }
 let illustrations:ReadingIllustration[]=[];
 if(mode==='reading'){try{illustrations=parseReadingIllustrations(value.illustrations,paragraphs?.length??0)}catch(e){issues.push(e instanceof Error?e.message:'配图无效')}}
 else if(value.illustrations!==undefined)issues.push('配图仅支持阅读候选');
 if(issues.length)return fail(issues);
 return {issues:[],candidate:{format:1,mode,level,title:(value.title as string).trim(),questions,...(mode==='reading'?{paragraphs,vocabulary,mainIdea,...(illustrations.length?{illustrations}:{})}:{})}};
}

export function readingCandidateIssues(candidate:Candidate):string[]{
 if(candidate.mode!=='reading'||!candidate.paragraphs||!candidate.vocabulary)return ['需要完整阅读候选'];
 const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'");
 const paragraphs=candidate.paragraphs.map(normalize);
 const words=paragraphs.flatMap(p=>p.match(/[a-z]+(?:['-][a-z]+)*/g)||[]);
 const seen=new Set<string>(),issues:string[]=[];
 if(words.length<30)issues.push('正文至少需要 30 个英文词次');
 for(const v of candidate.vocabulary){
  const key=normalize(v.text).trim().replace(/\s+/g,' ');
  const term=key.split(' ');
  const valid=term.every(word=>/^[a-z]+(?:['-][a-z]+)*$/.test(word));
  const pattern=valid?new RegExp("(^|[^a-z'\u002d])"+term.join('\\s+')+"(?=$|[^a-z'\u002d])"):null;
  if(!pattern||!paragraphs.some(p=>pattern.test(p)))issues.push('目标词未在正文精确出现：'+v.text);
  if(seen.has(key))issues.push('重复目标词：'+v.text);
  seen.add(key);
 }
 return issues;
}
export function readingWordCount(candidate:Candidate){
 return (candidate.paragraphs?.join(' ').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length;
}


export function removeReadingDistractor(question:{options:string[];answer:number},index:number){
 if(!Number.isInteger(index)||index<0||index>=question.options.length||question.options.length<=2||index===question.answer)return;
 question.options.splice(index,1);
 if(index<question.answer)question.answer--;
}
