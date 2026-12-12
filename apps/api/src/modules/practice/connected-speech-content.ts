export const flowKinds=['linking','weak','reduction','elision','rhythm'] as const;
export const flowLevels=['A2','B1','B2'] as const;
export type FlowKind=typeof flowKinds[number];
export type FlowLevel=typeof flowLevels[number];
type Seed={level:FlowLevel;kind:FlowKind;context:string;before:string;target:string;after:string;alternatives:[string,string];translation:string;cue:string;note:string};
// Original examples. Notes describe possible conversational pronunciations,
// not acoustic measurements of the particular browser voice.
const seeds:Seed[]=[
 {level:'A2',kind:'linking',context:'咖啡店 · 店员接过订单',before:'Please ',target:'pick it up',after:' at the counter.',alternatives:['put it down','take it out'],translation:'请到柜台领取。',cue:'pick‿it‿up',note:'词末辅音与下一词开头元音可以自然相接；留意词界，保持清晰。'},
 {level:'B1',kind:'linking',context:'租房 · 约看房时间',before:'Could we ',target:'look at it',after:' this afternoon?',alternatives:['talk about it','look for it'],translation:'我们今天下午能去看看吗？',cue:'look‿at‿it',note:'look 的末尾 /k/ 可与 at 的元音相接，at 的末尾 /t/ 又可接 it。'},
 {level:'B2',kind:'linking',context:'项目会议 · 补充建议',before:'We should ',target:'build on it',after:' before proposing another solution.',alternatives:['work around it','move past it'],translation:'提出另一种方案之前，我们应该在此基础上继续完善。',cue:'build‿on‿it',note:'辅音到元音的连续转换会让短语听起来像一个单位。'},
 {level:'A2',kind:'weak',context:'车站 · 询问路线',before:'I need ',target:'to get to',after:' the station.',alternatives:['to go past','to wait at'],translation:'我需要到车站去。',cue:'to /tə/（常见弱读）',note:'非重读的 to 在许多语境中可以读成 /tə/；强调时或其他语音环境中可能有不同读法。'},
 {level:'B1',kind:'weak',context:'邀请同事 · 安排活动',before:'We ',target:'can meet',after:' after lunch.',alternatives:['could leave','should call'],translation:'我们可以午饭后见面。',cue:'can /kən/（常见弱读）',note:'肯定句中不受强调的 can 经常弱化，meet 更突出；can 被强调时可能用强读。'},
 {level:'B2',kind:'weak',context:'讨论调研 · 汇报进度',before:'The findings ',target:'are based on',after:' a series of interviews.',alternatives:['were challenged by','have resulted in'],translation:'这些发现基于一系列访谈。',cue:'are（弱读可依口音变化）',note:'助动词和介词往往比 findings、based、interviews 更轻；弱读随口音和信息重点变化。'},
 {level:'A2',kind:'reduction',context:'朋友聊天 · 今晚计划',before:"I'm ",target:'gonna call',after:' you tonight.',alternatives:['going home','trying to find'],translation:'我今晚会给你打电话。',cue:'gonna = going to（表将来）',note:'gonna 是 going to 表计划或将来时的常见非正式缩读；正式写作采用完整形式。'},
 {level:'B1',kind:'reduction',context:'购物 · 决定是否购买',before:'I ',target:'wanna see',after:' it in person first.',alternatives:['need to check','plan to try'],translation:'我想先亲眼看看。',cue:'wanna = want to（非正式）',note:'口语中 want to 在合适语境可缩读为 wanna；完整形式适用于正式写作。'},
 {level:'B2',kind:'reduction',context:'讨论方案 · 提出可能性',before:'We ',target:'might have missed',after:' a crucial detail.',alternatives:['must have found','could have changed'],translation:'我们可能漏掉了一个关键细节。',cue:'might have → have 可弱化',note:'情态动词后的 have 可弱读；might’ve 的拼写保留 have 的缩写，含义仍是 might have。'},
 {level:'A2',kind:'elision',context:'购物 · 询问付款金额',before:'It costs ',target:'just ten',after:' dollars.',alternatives:['about twelve','only five'],translation:'它只要十美元。',cue:'just ten：相邻 /t/',note:'相邻的 /t/ 在连续语流中可共享闭塞或释放；听起来可能只有一次明显释放。'},
 {level:'B1',kind:'elision',context:'机场 · 行程安排',before:'Our ',target:'next flight',after:' leaves at six.',alternatives:['first train','last bus'],translation:'我们的下一班飞机六点起飞。',cue:'next flight：/kst/ + /fl/',note:'辅音群中的 /t/ 在较快口语中可能弱化或省去；慢速、清晰发音仍可保留。'},
 {level:'B2',kind:'elision',context:'职场 · 回顾决策',before:'The ',target:'last decision',after:' had unexpected consequences.',alternatives:['main proposal','first meeting'],translation:'上一次决定带来了意想不到的后果。',cue:'last decision：/st/ + /d/',note:'相邻辅音群可能发生省音或释放变化；并非每次都省略 /t/。'},
 {level:'A2',kind:'rhythm',context:'餐厅 · 点餐',before:"I'd like ",target:'a cup of tea',after:', please.',alternatives:['a glass of milk','a bowl of soup'],translation:'请给我一杯茶。',cue:'a CUP of TEA',note:'中性语境里 cup 和 tea 通常比 a、of 更突出；不同强调目的会改变重音。'},
 {level:'B1',kind:'rhythm',context:'同事交流 · 解释迟到',before:'I missed the bus, so I ',target:'had to walk',after:' to work.',alternatives:['called a taxi','went back home'],translation:'我错过了公交车，所以只好走路上班。',cue:'I MISSED the BUS | so I had to WALK to WORK',note:'按意群组织信息；突出关键信息，轻读连接成分，停顿可灵活调整。'},
 {level:'B2',kind:'rhythm',context:'团队会议 · 权衡成本',before:'Although the plan is expensive, it ',target:'could save time',after:' in the long run.',alternatives:['might increase costs','will require changes'],translation:'尽管这个计划很昂贵，但长期来看可能节省时间。',cue:'Although the plan is exPENsive | it could SAVE TIME | in the LONG RUN',note:'让步从句与主句形成信息组；重音随对比和话语重点变化，标记是一种可能的中性读法。'}
];
export const flowQuestions=seeds.map((seed,i)=>{
 const {before,target,after,alternatives,...metadata}=seed;
 const answer=i%3,options=[...alternatives];options.splice(answer,0,target);
 return {...metadata,id:'flow-v1-'+(i+1),speech:before+target+after,prompt:before+'____'+after,target,options,answer};
});
export function publicFlowQuestion(q:typeof flowQuestions[number]){
 const {id,level,kind,context,speech,prompt,options}=q;
 return {id,level,kind,context,speech,prompt,options};
}
export function gradeFlow(id:string,selected:number){
 const q=flowQuestions.find(q=>q.id===id);
 if(!q||!Number.isInteger(selected)||selected<0||selected>=q.options.length)return null;
 return {question:q,correct:selected===q.answer,answer:q.answer};
}
export function orderFlow<T extends {id:string}>(questions:readonly T[],recent:readonly {questionId:string;correct:boolean}[]){
 const latest=new Map<string,boolean>();
 for(const row of recent)if(!latest.has(row.questionId))latest.set(row.questionId,row.correct);
 const priority=(id:string)=>latest.get(id)===false?0:latest.has(id)?2:1;
 return [...questions].sort((a,b)=>priority(a.id)-priority(b.id));
}
