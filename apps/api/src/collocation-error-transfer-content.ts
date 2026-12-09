import { grammarFor } from './spiral-grammar';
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
 {id:'responsibility-2',prompt:'It is time to ____ responsibility for our actions.',options:['do','make','take'],correct:2,explanation:'take responsibility 是常见搭配。'}]}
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
