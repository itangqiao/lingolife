import { levelRules } from './story-seasons';
import type { PublishedLevel } from './story-content';
type WordEvidence={text:string;mastery:string};
export type SenseEvidence={level:'A1'|'A2'|'B1'|'B2';sense:string;source:string};
const cambridge='https://dictionary.cambridge.org/dictionary/';
export const targetSenseEvidence:Record<string,SenseEvidence>={
 routine:{level:'B1',sense:'名词：平时经常遵循的做事方式',source:cambridge+'english/routine'},
 commitment:{level:'B2',sense:'名词：承诺、承担的责任或投入',source:cambridge+'learner-english/commitment'},
 candidate:{level:'B2',sense:'名词：职位的申请人',source:cambridge+'learner-english/candidate'},
 performance:{level:'B2',sense:'名词：完成工作或活动的表现',source:cambridge+'english/performance'},
 classmate:{level:'A2',sense:'名词：同班学习的人',source:cambridge+'english/classmate'},
 notebook:{level:'A2',sense:'名词：纸质笔记本',source:cambridge+'english/notebook'},
 directions:{level:'A2',sense:'复数名词：到达某地的路线指引',source:cambridge+'english/directions'},
 notice:{level:'A2',sense:'名词：提供信息的公告',source:cambridge+'english/notice'},
 instead:{level:'A2',sense:'副词：代替、改为',source:cambridge+'english/instead'},
 homework:{level:'A1',sense:'名词：家庭作业',source:cambridge+'english/homework'},
 asks:{level:'A2',sense:'动词 ask：邀请某人参加活动',source:cambridge+'english/ask'},
 access:{level:'B1',sense:'名词：使用某物的机会（internet access；动词义另行审核）',source:cambridge+'learner-english/access'},
 solution:{level:'B1',sense:'名词：解决问题的办法',source:cambridge+'learner-english/solution'},
 opportunity:{level:'B1',sense:'名词：做某事的机会',source:cambridge+'learner-english/opportunity'},
 'reliable information':{level:'B1',sense:'reliable 为 B1：可信赖的；搭配为编辑示例',source:cambridge+'english/reliable'},
 confident:{level:'B1',sense:'形容词：对自己有信心的',source:cambridge+'english/confident'},
 schedule:{level:'B1',sense:'名词：时间安排',source:cambridge+'english/schedule'},
 embarrassed:{level:'B1',sense:'形容词：感到尴尬的',source:cambridge+'english/embarrassed'},
 communication:{level:'B1',sense:'名词：信息交流',source:cambridge+'english/communication'},
 prepare:{level:'B1',sense:'动词：准备',source:cambridge+'english/prepare'},
 appointment:{level:'A2',sense:'名词：约定的见面时间',source:cambridge+'english/appointment'},
 income:{level:'B2',sense:'名词：收入',source:cambridge+'english/income'},
 'long-term prospects':{level:'B2',sense:'prospects 为 B2：未来成功的可能性；搭配为编辑示例',source:cambridge+'english/prospect'},
 priorities:{level:'B2',sense:'名词：优先处理的事项',source:cambridge+'english/priority'},
 responsibility:{level:'B2',sense:'名词：职责',source:cambridge+'english/responsibility'},
 cooperation:{level:'B2',sense:'名词：合作',source:cambridge+'english/cooperation'},
 contract:{level:'B1',sense:'名词：合同',source:cambridge+'english/contract'},
 proposal:{level:'B2',sense:'名词：建议、计划',source:cambridge+'english/proposal'},
 uncertain:{level:'B2',sense:'形容词：不确定的',source:cambridge+'english/uncertain'},
 feedback:{level:'B2',sense:'名词：意见反馈',source:cambridge+'english/feedback'},
 assume:{level:'B2',sense:'动词：在没有证据时认为某事为真',source:cambridge+'english/assume'},
 repair:{level:'A2',sense:'动词：修好损坏的东西（名词 repair 为 B1）',source:cambridge+'learner-english/repair'},
 quiet:{level:'A2',sense:'形容词：安静的',source:cambridge+'english/quiet'},
 join:{level:'A2',sense:'动词：和别人一起参加',source:cambridge+'english/join?topic=expressions-used-to-describe-situations'},
 save:{level:'A2',sense:'动词：储存钱以供日后使用',source:cambridge+'english/save'},
 spend:{level:'A2',sense:'动词：花钱',source:cambridge+'english/spend'},
 lesson:{level:'A1',sense:'名词：一节课',source:cambridge+'english/lesson?topic=classes-courses-and-coursework'},
 describe:{level:'A2',sense:'动词：描述事物的样子',source:cambridge+'english/describe?topic=defining-and-explaining'},
 course:{level:'A2',sense:'名词：一系列课程',source:cambridge+'english/course'},
 improve:{level:'A2',sense:'动词：改善、提高',source:cambridge+'learner-english/improve'},
 plan:{level:'A2',sense:'名词：计划；动词：制定计划',source:cambridge+'english/plan'},
 form:{level:'A2',sense:'名词：填写资料的表格',source:cambridge+'english/form?topic=official-documents'}
};
const normalize=(s:string)=>s.normalize('NFKC').replace(/[’‘]/g,"'").toLowerCase().trim();
export function lexicalEvidence(text:string,words:WordEvidence[]){
 const tokens=(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalize);
 const bank=new Map<string,string>();
 for(const w of words){const key=normalize(w.text);if(/^[a-z]+(?:['-][a-z]+)*$/.test(key))bank.set(key,w.mastery)}
 let recognized=0,newTokens=0,unassessed=0;
 const unassessedCounts=new Map<string,number>();
 const newCounts=new Map<string,number>();
 for(const token of tokens){
  const status=bank.get(token);
  if(status==='ACTIVE'||status==='LEARNING'||status==='PASSIVE')recognized++;
  else if(status==='NEW'){newTokens++;newCounts.set(token,(newCounts.get(token)||0)+1)}
  else{unassessed++;unassessedCounts.set(token,(unassessedCounts.get(token)||0)+1)}
 }
 const top=(m:Map<string,number>)=>[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,12).map(([text,count])=>({text,count}));
 const total=tokens.length;
 return {total,recognized,newTokens,unassessed,recordedPercent:total?Math.round((recognized+newTokens)*1000/total)/10:0,recognizedPercent:total?Math.round(recognized*1000/total)/10:0,newPercent:total?Math.round(newTokens*1000/total)/10:0,unassessedPercent:total?Math.round(unassessed*1000/total)/10:0,topNew:top(newCounts),topUnassessed:top(unassessedCounts)};
}
export function textAudit(text:string,targets:{text:string;kind:string}[],match:(text:string,word:string)=>boolean,level:PublishedLevel='A2'){
 const rule=levelRules[level];
 const count=(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length;
 const missing=targets.filter(t=>!match(text,t.text)).map(t=>t.text);
 const evidence=targets.filter(t=>targetSenseEvidence[t.text]);
 return {wordCount:count,lengthPass:count>=rule.minWords&&count<=rule.maxWords,minWords:rule.minWords,maxWords:rule.maxWords,targetCount:targets.length,targetCountPass:targets.length>=rule.minTargets&&targets.length<=rule.maxTargets,minTargets:rule.minTargets,maxTargets:rule.maxTargets,missing,sourceCheckedTargets:evidence.length,sourceUncheckedTargets:targets.length-evidence.length,reviewStatus:'editorial-draft' as const};
}
