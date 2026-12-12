export type TopicEvidence={topic:string;status:string;planned:number};
export type PlannerEvidence={eligible:number;uncovered:number;uncoveredFresh:number;targetCount:number;reviewRatio:number;providerAttempts:number;providerValid:number;pending:number;running:number;unansweredAssets:number;coverageLimited:boolean;topicsLimited:boolean;efficiencyLimited:boolean};
export type Scenario={domain:string;topic:string};
export const scenarios:readonly Scenario[]=[
 {domain:'职场',topic:'新员工如何适应团队'},{domain:'职场',topic:'工作任务优先级与沟通'},{domain:'职场',topic:'远程协作中的误解'},{domain:'职场',topic:'职业转型与技能学习'},
 {domain:'生活',topic:'租房预算与合同细节'},{domain:'生活',topic:'比较超市商品与服务'},{domain:'生活',topic:'规划一次短途旅行'},{domain:'生活',topic:'社区公共设施的变化'},
 {domain:'商业',topic:'小企业的客户需求'},{domain:'商业',topic:'订阅服务的成本与选择'},{domain:'商业',topic:'供应链延迟与应对'},{domain:'商业',topic:'产品设计中的取舍'},
 {domain:'科技',topic:'数字工具改善工作流程'},{domain:'科技',topic:'个人数据与隐私选择'},{domain:'科技',topic:'城市交通技术的应用'},{domain:'科技',topic:'人工智能辅助学习'},
 {domain:'社会',topic:'公共图书馆的作用'},{domain:'社会',topic:'城市住房与通勤'},{domain:'社会',topic:'教育机会与终身学习'},{domain:'社会',topic:'减少食物浪费的社区行动'},
 {domain:'环境',topic:'家庭节能与用电习惯'},{domain:'环境',topic:'城市绿地与生活质量'},{domain:'环境',topic:'可持续包装的实际挑战'},{domain:'环境',topic:'天气变化与出行安排'}
];
export function recommendNextPlan(e:PlannerEvidence,history:readonly TopicEvidence[],requested:number,similarity:(a:string,b:string)=>{kind:string},catalog:readonly Scenario[]=scenarios){
 if(!Number.isInteger(requested)||requested<1||requested>6)throw Error('建议批量为1–6篇');
 const reasons:string[]=[];let budget=requested;
 if(e.eligible===0)return {budget:0,topics:[] as Scenario[],reasons:['当前词库缺少符合所选等级及释义要求的目标词；先补全词库或等级证据。'],exhausted:false};
 const poolBudget=Math.max(1,Math.ceil(e.eligible/e.targetCount));
 if(poolBudget<budget){budget=poolBudget;reasons.push('符合条件的目标词池较小，缩小建议批次。')}
 if(!e.coverageLimited&&e.uncovered===0){budget=Math.min(budget,1);reasons.push('扫描范围内未发现正文覆盖缺口，优先巩固已有词汇。')}
 else if(!e.coverageLimited&&e.uncoveredFresh===0&&e.uncovered>0){budget=Math.min(budget,2);reasons.push('剩余缺口已有候选覆盖线索，先审核已有成果。')}
 if(!e.efficiencyLimited&&e.pending+e.running>=4){budget=Math.min(budget,2);reasons.push('已有至少4项待生成或运行任务，建议优先处理队列。')}
 if(!e.efficiencyLimited&&e.unansweredAssets>=8){budget=Math.min(budget,2);reasons.push('已有至少8个出版资产缺少首答，建议先积累真实学习反馈。')}
 if(!e.efficiencyLimited&&e.providerAttempts>=8&&e.providerValid/e.providerAttempts<.6){budget=Math.min(budget,2);reasons.push('所选模型渠道的近期有效候选/领取次数低于0.6，先小批验证。')}
 if(e.coverageLimited||e.topicsLimited||e.efficiencyLimited)reasons.push('历史扫描存在范围限制，建议仅依据可见证据；未命中不代表从未覆盖。');
 const domainScore=new Map<string,number>();
 if(!e.topicsLimited)for(const row of history){
  const match=catalog.find(c=>similarity(c.topic,row.topic).kind==='exact');if(!match)continue;
  const delta=row.status==='promising'?2:row.status==='review'?-2:0;
  domainScore.set(match.domain,(domainScore.get(match.domain)||0)+delta);
 }
 const candidates=catalog.filter(c=>!history.some(h=>similarity(c.topic,h.topic).kind!=='none')).map((c,index)=>({...c,index}));
 const chosen:Scenario[]=[],usedDomains=new Set<string>();
 while(chosen.length<budget){
  const options=candidates.filter(c=>!chosen.some(s=>similarity(c.topic,s.topic).kind!=='none')).sort((a,b)=>Number(usedDomains.has(a.domain))-Number(usedDomains.has(b.domain))||(domainScore.get(b.domain)||0)-(domainScore.get(a.domain)||0)||a.index-b.index);
  const pick=options[0];if(!pick)break;chosen.push({domain:pick.domain,topic:pick.topic});usedDomains.add(pick.domain);
 }
 const exhausted=chosen.length<budget;
 if(exhausted)reasons.push('预设场景的未命中候选不足，请人工补充新题材。');
 if(!reasons.length)reasons.push('按当前词库缺口和多领域场景安排小批阅读，保留自适应复现。');
 return {budget:chosen.length,topics:chosen,reasons,exhausted};
}
export type NextPlanRecommendation=ReturnType<typeof recommendNextPlan>;
