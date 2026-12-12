import { grammarFor } from '../practice/spiral-grammar';
type Question={id:string;prompt:string;options:string[];correct:number;explanation:string};
type Issue={category:string;excerpt:string;replacement:string};
type Rule={id:string;label:string;category:'grammar'|'collocation';level:string;matches:(a:string,b:string)=>boolean;questions:Question[]};
const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
const pair=(a:string,b:string,before:string,after:string)=>a===before&&b===after;
function verbPair(a:string,b:string,before:RegExp,after:RegExp){
 const x=a.match(before),y=b.match(after);
 return !!x&&!!y&&x[1]===y[1];
}
function course(id:string,index:number):Question[]{
 const lesson=grammarFor(id),q=lesson?.questions[index];
 return q?[{...q,id:id+'/'+index}]:[];
}
export const transferRules:Rule[]=[
 {id:'need-infinitive',label:'need to + 动词原形',category:'grammar',level:'A2',matches:(a,b)=>verbPair(a,b,/^need ([a-z]+)$/,/^need to ([a-z]+)$/)||verbPair(a,b,/^needs ([a-z]+)$/,/^needs to ([a-z]+)$/),questions:[
 {id:'need-1',prompt:'We need ____ the report before lunch.',options:['finish','to finish','finished'],correct:1,explanation:'need to + 动词原形，表示需要做某事。'},
 {id:'need-2',prompt:'She needs ____ a new appointment.',options:['booked','book','to book'],correct:2,explanation:'needs to book 表示她需要预约。'}]},
 {id:'interested-in',label:'be interested in',category:'collocation',level:'A2',matches:(a,b)=>['on','at','to','about'].some(p=>pair(a,b,'interested '+p,'interested in')||verbPair(a,b,new RegExp('^interested '+p+' (.+)$'),/^interested in (.+)$/)),questions:[
 {id:'interest-1',prompt:'My sister is interested ____ photography.',options:['on','in','at'],correct:1,explanation:'interested in + 名词或动名词。'},
 {id:'interest-2',prompt:'Are you interested ____ joining the club?',options:['in','to','on'],correct:0,explanation:'in 为介词，后可接动名词 joining。'}]},
 {id:'suggest-gerund',label:'suggest doing',category:'grammar',level:'B1',matches:(a,b)=>{
  const x=a.match(/^suggest(s?) to ([a-z]+)$/),y=b.match(/^suggest(s?) ([a-z]+ing)$/);
  if(!x||!y||x[1]!==y[1])return false;
  const v=x[2];return [v+'ing',v.endsWith('e')?v.slice(0,-1)+'ing':''].includes(y[2]);
 },questions:[...course('b1:spiral-cafe:03:v1',0),{id:'suggest-2',prompt:'He suggests ____ the bus instead of driving.',options:['to take','taking','take'],correct:1,explanation:'suggest doing 表示建议做某事。'}]},
 {id:'modal-base',label:'can 后接动词原形',category:'grammar',level:'A1',matches:(a,b)=>verbPair(a,b,/^can to ([a-z]+)$/,/^can ([a-z]+)$/),questions:[...course('a1:spiral-cafe:01:v1',0),{id:'can-2',prompt:'I can ____ you with the boxes.',options:['to help','help','helps'],correct:1,explanation:'can 后使用动词原形 help。'}]},
 {id:'make-decision',label:'make a decision',category:'collocation',level:'B1',matches:(a,b)=>pair(a,b,'do a decision','make a decision'),questions:[
 {id:'decision-1',prompt:'We have all the information now. We can ____ a decision.',options:['do','make','put'],correct:1,explanation:'make a decision 是常用搭配，表示做决定。'},
 {id:'decision-2',prompt:'Please ____ a decision before the meeting ends.',options:['make','do','give'],correct:0,explanation:'make a decision 表示做出决定。'}]},
 {id:'take-responsibility',label:'take responsibility',category:'collocation',level:'B1',matches:(a,b)=>pair(a,b,'make responsibility','take responsibility')||pair(a,b,'do responsibility','take responsibility'),questions:[
 {id:'responsibility-1',prompt:'A manager should ____ responsibility for mistakes.',options:['make','take','do'],correct:1,explanation:'take responsibility for 表示为某事承担责任。'},
 {id:'responsibility-2',prompt:'It is time to ____ responsibility for our actions.',options:['do','make','take'],correct:2,explanation:'take responsibility 是常见搭配。'}]},
 {id:"responsible-for",label:"be responsible for",category:"collocation",level:"A2",matches:(a,b)=>[["responsible of","responsible for"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"responsible-for-1","prompt":"Who is responsible ____ booking the room?","options":["of","for","on"],"correct":1,"explanation":"responsible for + 名词或动名词，表示负责。"},{"id":"responsible-for-2","prompt":"She is responsible ____ the weekly report.","options":["for","at","of"],"correct":0,"explanation":"responsible for the report 表示负责报告。"}]},
 {id:"depend-on",label:"depend on",category:"collocation",level:"B1",matches:(a,b)=>[["depend of","depend on"],["depends of","depends on"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"depend-on-1","prompt":"The final price will depend ____ the size of the order.","options":["of","from","on"],"correct":2,"explanation":"depend on 表示取决于。"},{"id":"depend-on-2","prompt":"Our plan depends ____ the weather.","options":["on","of","at"],"correct":0,"explanation":"depends on the weather 表示取决于天气。"}]},
 {id:"listen-to",label:"listen to",category:"collocation",level:"A1",matches:(a,b)=>[["listen music","listen to music"],["listen the radio","listen to the radio"],["listen me","listen to me"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"listen-to-1","prompt":"I often listen ____ music on the bus.","options":["to","at","on"],"correct":0,"explanation":"listen to + 听的对象。"},{"id":"listen-to-2","prompt":"Please listen ____ the instructions.","options":["on","to","for"],"correct":1,"explanation":"listen to the instructions 表示听取说明。"}]},
 {id:"good-at",label:"be good at",category:"collocation",level:"A2",matches:(a,b)=>[["good in","good at"],["good on","good at"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"good-at-1","prompt":"He is good ____ solving puzzles.","options":["at","on","to"],"correct":0,"explanation":"good at doing 表示擅长做某事。"},{"id":"good-at-2","prompt":"Are you good ____ maths?","options":["on","at","to"],"correct":1,"explanation":"good at maths 表示擅长数学。"}]},
 {id:"look-forward-gerund",label:"look forward to doing",category:"grammar",level:"B1",matches:(a,b)=>[["look forward to meet","look forward to meeting"],["look forward to see","look forward to seeing"],["looking forward to meet","looking forward to meeting"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"look-forward-gerund-1","prompt":"I look forward to ____ you next week.","options":["meet","meeting","met"],"correct":1,"explanation":"to 是介词，后接动名词。"},{"id":"look-forward-gerund-2","prompt":"We are looking forward to ____ from you.","options":["hear","heard","hearing"],"correct":2,"explanation":"look forward to hearing from you 表示期待来信。"}]},
 {id:"despite-noun",label:"despite + 名词/动名词",category:"grammar",level:"B2",matches:(a,b)=>[["despite of","despite"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"despite-noun-1","prompt":"____ the rain, the match continued.","options":["Despite of","Despite","Although"],"correct":1,"explanation":"despite 后接名词，although 后接从句。"},{"id":"despite-noun-2","prompt":"She finished the task ____ feeling tired.","options":["despite","despite of","although"],"correct":0,"explanation":"despite 可接动名词。"}]},
 {id:"modal-perfect",label:"may have + 过去分词",category:"grammar",level:"B2",matches:(a,b)=>[["may have reduce","may have reduced"],["may have forget","may have forgotten"],["may have miss","may have missed"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"modal-perfect-1","prompt":"He may have ____ the last train yesterday.","options":["miss","missed","missing"],"correct":1,"explanation":"may have + 过去分词表示对过去的推测。"},{"id":"modal-perfect-2","prompt":"The changes may have ____ costs last year.","options":["reducing","reduce","reduced"],"correct":2,"explanation":"have 后接过去分词 reduced。"}]},
 {id:"reach-agreement",label:"reach an agreement",category:"collocation",level:"B2",matches:(a,b)=>[["do an agreement","reach an agreement"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"reach-agreement-1","prompt":"After long discussions, both sides finally ____ an agreement.","options":["reached","did","put"],"correct":0,"explanation":"reach an agreement 表示达成协议。"},{"id":"reach-agreement-2","prompt":"We hope to ____ an agreement before Friday.","options":["do","reach","take"],"correct":1,"explanation":"reach an agreement 强调经过沟通达成一致。"}]},
 {id:"by-gerund",label:"By doing：方式与机制",category:"grammar",level:"C1",matches:(a,b)=>[["by record","by recording"],["by collect","by collecting"],["by compare","by comparing"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"by-gerund-1","prompt":"By ____ the two datasets, researchers can identify patterns.","options":["compare","comparing","to compare"],"correct":1,"explanation":"by 为介词，后接动名词。"},{"id":"by-gerund-2","prompt":"The team reduced delays by ____ the procedure.","options":["simplifying","simplify","to simplify"],"correct":0,"explanation":"by simplifying 表示通过简化流程。"}]},
 {id:"embedded-question",label:"嵌入式疑问从句陈述语序",category:"grammar",level:"C2",matches:(a,b)=>[["how is the sample selected","how the sample is selected"],["how was the data collected","how the data was collected"],["whether are these changes","whether these changes are"]].some(([before,after])=>a===before&&b===after),questions:[{"id":"embedded-question-1","prompt":"The interpretation depends on how ____.","options":["was the evidence collected","the evidence was collected","did the evidence collect"],"correct":1,"explanation":"嵌入式 how 从句使用陈述语序。"},{"id":"embedded-question-2","prompt":"The study examines whether ____ attributable to chance.","options":["are the findings","do the findings","the findings are"],"correct":2,"explanation":"whether 从句使用陈述语序。"}]}
];
export function matchTransferRules(raw:unknown,original:string){
 if(!raw||typeof raw!=='object'||!('issues' in raw)||!Array.isArray(raw.issues))return [];
 const found=new Set<string>();
 for(const issue of raw.issues as Issue[]){
  if(!issue||typeof issue.excerpt!=='string'||typeof issue.replacement!=='string'||!original.includes(issue.excerpt))continue;
  for(const rule of transferRules){
   if(rule.category===issue.category&&rule.matches(norm(issue.excerpt),norm(issue.replacement)))found.add(rule.id);
  }
 }
 return transferRules.filter(r=>found.has(r.id));
}
export function distinctTransferQuestions(rule:Rule,original:string,corrected:string){
 const seen=[norm(original),norm(corrected)];
 return rule.questions.filter(q=>q.options.every(o=>!seen.includes(norm(q.prompt.replace(/_{3,}/,o)))));
}
