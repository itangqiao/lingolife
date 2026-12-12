export const quickLevels=['A2','B1','B2','C1'] as const;
type Level=typeof quickLevels[number];
type Seed=[string,Level,string,string[],number,string,string];
const seeds:Seed[]=[
 ['train','A2','When the rain stopped, the children went outside.',['The rain stopped.','The children went outside.','The children stayed inside.'],1,'When 引导时间从句；主要事件是孩子们外出。','雨停后，孩子们走到外面。'],
 ['office','A2','The woman who works at the library lives near my office.',['The woman lives near my office.','My office is in the library.','The woman works near my office.'],0,'who works at the library 修饰 woman；主句谓语是 lives。','在图书馆工作的那位女士住在我办公室附近。'],
 ['meeting','B1','Although the meeting started late, the team finished the discussion on time.',['The meeting started late.','The team cancelled the discussion.','The team finished the discussion on time.'],2,'Although 引导让步从句；主句保留按时结束讨论这一事件。','尽管会议开始得晚，团队仍按时结束了讨论。'],
 ['report','B1','The manager decided to review the report before sending it to the client.',['The manager decided to review the report.','The client reviewed the report.','The manager had already sent the report.'],0,'decided 是限定谓语；to review the report 是补足语，before 短语说明时间顺序。','经理决定先审阅报告，再发给客户。'],
 ['survey','B2','The survey, which was conducted in three cities, suggests that flexible working hours may improve job satisfaction.',['The survey was conducted in three cities.','The survey suggests a possible improvement in job satisfaction from flexible working hours.','Flexible working hours guarantee job satisfaction.'],1,'which 从句补充调查范围；suggests 后的宾语从句保留可能性 may。','这项在三个城市开展的调查表明，弹性工作时间可能提高工作满意度。'],
 ['policy','B2','Despite concerns about implementation costs, the proposed policy could help small businesses reach new customers.',['Implementation costs have already fallen.','Small businesses proposed the policy.','The proposed policy could help small businesses reach new customers.'],2,'Despite 引出让步背景；主句的 could 表示可能性。','尽管存在实施成本方面的担忧，这项拟议政策仍可能帮助小企业接触新客户。'],
 ['research','C1','While the available evidence remains limited, the findings indicate that early intervention may reduce the risk of subsequent complications.',['The findings indicate a possible reduction in subsequent complications through early intervention.','The evidence proves early intervention prevents all complications.','The complications caused the evidence to remain limited.'],0,'While 从句限定证据背景；主句 indicate 后保留 may 的不确定性。','尽管现有证据仍然有限，研究结果表明早期干预可能降低后续并发症的风险。'],
 ['funding','C1','The programme, initially designed to support rural schools, is likely to expand if additional funding becomes available.',['Additional funding has already been secured.','The programme is likely to expand, subject to additional funding.','The programme has stopped supporting rural schools.'],1,'分词短语补充最初目的；is likely to expand 是核心谓语，if 保留扩展条件。','该项目最初旨在支持农村学校，如果获得额外资金，很可能扩大规模。']
];
export const quickQuestions=seeds.map(([key,level,sentence,options,answer,explanation,translation])=>({id:'quick-core-v1-'+key,level,sentence,options,answer,explanation,translation,prompt:'选择最能保留主句核心信息的表达。'}));
export function publicQuickQuestion(q:typeof quickQuestions[number]){const {id,level,sentence,options,prompt}=q;return {id,level,sentence,options,prompt}}
export function rankQuickQuestions<T extends {id:string}>(items:readonly T[],latest:readonly {questionId:string;correct:boolean}[]){
 const states=new Map<string,boolean>();for(const row of latest)if(!states.has(row.questionId))states.set(row.questionId,row.correct);
 const rank=(id:string)=>states.get(id)===false?0:states.has(id)?2:1;
 return [...items].sort((a,b)=>rank(a.id)-rank(b.id));
}
export function quickStats(rows:readonly {correct:boolean;durationMs:number|null}[]){
 const timed=rows.filter(x=>x.correct&&x.durationMs!==null).map(x=>x.durationMs as number).sort((a,b)=>a-b);
 const mid=Math.floor(timed.length/2);
 return {attempts:rows.length,correct:rows.filter(x=>x.correct).length,timedCorrect:timed.length,medianCorrectMs:!timed.length?null:timed.length%2?timed[mid]:Math.round((timed[mid-1]+timed[mid])/2)};
}
