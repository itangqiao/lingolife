export const drillModes=['recall','transfer-first','transfer-review'] as const;
export type DrillMode=typeof drillModes[number];
export type Evidence={id:string;kind:string;quote:string;replacement:string;reason:string;start:number;end:number;status:string;diagnostic:{attemptId:string;attempt:{response:string;title:string}}};
const normal=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function evidenceKey(e:Pick<Evidence,'kind'|'quote'|'replacement'>){return JSON.stringify([e.kind,normal(e.quote),normal(e.replacement)])}
export function occurrenceGroups(rows:readonly Evidence[]){
 const groups=new Map<string,{representative:Evidence;attempts:Set<string>;count:number}>();
 for(const row of rows){
  if(row.status!=='accepted')continue;
  const key=evidenceKey(row),item=groups.get(key)||{representative:row,attempts:new Set<string>(),count:0};
  item.attempts.add(row.diagnostic.attemptId);item.count++;groups.set(key,item);
 }
 return [...groups.values()].map(g=>({issue:g.representative,attemptCount:g.attempts.size,suggestionCount:g.count})).sort((a,b)=>b.attemptCount-a.attemptCount||b.suggestionCount-a.suggestionCount);
}
type Rule={id:string;kind:string;aliases:[string,string][];prompt:string;options:string[];answer:number;explanation:string};
export const transferRules:Rule[]=[
 {id:'third-person-go',kind:'grammar',aliases:[['she go','she goes'],['he go','he goes']],prompt:'My brother ____ to the gym every Monday.',options:['go','goes','going'],answer:1,explanation:'一般现在时中，第三人称单数主语接 goes。'},
 {id:'depend-on',kind:'collocation',aliases:[['depend of','depend on'],['depends of','depends on'],['depend from','depend on']],prompt:'The final price may depend ____ the size of the order.',options:['on','of','from'],answer:0,explanation:'depend on 表示取决于。'},
 {id:'interested-in',kind:'collocation',aliases:[['interested on','interested in'],['interested at','interested in']],prompt:'Several students are interested ____ joining the drama club.',options:['at','on','in'],answer:2,explanation:'be interested in + 名词或动名词。'},
 {id:'information-count',kind:'grammar',aliases:[['informations','information'],['an information','information'],['many informations','much information']],prompt:'Could you send me ____ about the course?',options:['some information','some informations','an information'],answer:0,explanation:'information 通常为不可数名词；some information 是自然表达。'},
 {id:'advice-count',kind:'grammar',aliases:[['advices','advice'],['an advice','advice']],prompt:'The tutor gave me ____ before the interview.',options:['an advice','some advices','some advice'],answer:2,explanation:'advice 通常为不可数名词；some advice 或 a piece of advice。'},
 {id:'receive-spelling',kind:'spelling',aliases:[['recieve','receive']],prompt:'You will ____ a confirmation email within two days.',options:['recieve','receive'],answer:1,explanation:'receive 的正确拼写为 r-e-c-e-i-v-e。'},
 {id:'definitely-spelling',kind:'spelling',aliases:[['definately','definitely'],['definetly','definitely']],prompt:'I will ____ be there before noon.',options:['definitely','definately','definetly'],answer:0,explanation:'definitely 来自 definite，保留 -ite- 拼写。'},
 {id:'can-affect',kind:'grammar',aliases:[['can effect on','can affect'],['can effect','can affect']],prompt:'Loud noise can ____ a child’s ability to concentrate.',options:['affect','effect on','affect on'],answer:0,explanation:'affect 作及物动词直接接宾语；effect 作名词时常用于 have an effect on。'}
];
export function matchedRule(e:Pick<Evidence,'kind'|'quote'|'replacement'>){
 return transferRules.find(r=>r.kind===e.kind&&r.aliases.some(([q,a])=>normal(q)===normal(e.quote)&&normal(a)===normal(e.replacement)));
}
export function recallQuestion(e:Evidence){
 const original=e.diagnostic.attempt.response;
 if(e.status!=='accepted'||original.slice(e.start,e.end)!==e.quote||e.quote===e.replacement)return null;
 const correctText=e.replacement||'（删除该片段）',wrong=e.quote;
 if(correctText===wrong)return null;
 const options=[wrong,correctText];
 const answer=[...e.id].reduce((n,c)=>n+c.charCodeAt(0),0)%2;
 if(answer===0)options.reverse();
 return {questionId:'recall:'+e.id,prompt:original.slice(0,e.start)+'____'+original.slice(e.end),options,answer,explanation:e.reason,example:original.slice(0,e.start)+e.replacement+original.slice(e.end)};
}
export function transferQuestion(rule:Rule){
 return {questionId:'error-transfer-v1-'+rule.id,prompt:rule.prompt,options:rule.options,answer:rule.answer,explanation:rule.explanation,example:rule.prompt.replace('____',rule.options[rule.answer])};
}
export function publicDrill<T extends {id:string;issueId:string;kind:string;mode:string;questionId:string;prompt:string;options:string[]}>(row:T){
 const {id,issueId,kind,mode,questionId,prompt,options}=row;return {id,issueId,kind,mode,questionId,prompt,options};
}
