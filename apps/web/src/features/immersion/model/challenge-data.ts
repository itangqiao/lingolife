export type Question={prompt:string;options:string[];answer:number;explain:string;audio?:string};
export type Challenge={id:string;title:string;category:string;level:string;description:string;questions:Question[]};
const q=(prompt:string,options:string[],answer:number,explain:string,audio?:string):Question=>({prompt,options,answer,explain,audio});
export const challenges:Challenge[]=[
{id:'meaning',title:'词义辨析',category:'词汇',level:'A2–B1',description:'辨别相近词汇在实际语境中的含义',questions:[
q('I borrowed a book from Mia. Who owns the book?',['I do.','Mia does.','Nobody.'],1,'borrow 表示借入；lend 表示借出。'),
q('Could you ___ me your pen?',['borrow','lend','take'],1,'lend somebody something 表示把某物借给某人。'),
q('We need to find a solution to this problem. “Solution” means…',['原因','解决办法','结果'],1,'solution 指解决问题的方法。')]},
{id:'collocation',title:'搭配闯关',category:'词汇',level:'A2–B2',description:'训练自然的动词、名词和形容词搭配',questions:[
q('We need to ___ a decision.',['do','make','take out'],1,'make a decision 作出决定。'),
q('She pays close ___ to details.',['attention','interest','look'],0,'pay attention to 注意。'),
q('The new policy could have a significant ___ on costs.',['effect','affect','effort'],0,'have an effect on 对……产生影响。')]},
{id:'phrasal',title:'短语动词',category:'词汇',level:'B1–B2',description:'从上下文理解常见短语动词',questions:[
q('The meeting was put off until Friday.',['It was cancelled forever.','It was postponed.','It started early.'],1,'put off = postpone，推迟。'),
q('I ran into an old friend yesterday.',['I met them unexpectedly.','I argued with them.','I ran away.'],0,'run into 表示偶然遇见。'),
q('We need to figure out what went wrong.',['Hide the problem.','Understand the problem.','Repeat the mistake.'],1,'figure out 表示弄清楚。')]},
{id:'tense',title:'时间与时态',category:'语法',level:'A2–B1',description:'理解事件发生的时间和先后顺序',questions:[
q('I ___ here since 2022.',['live','have lived','lived yesterday'],1,'since 加过去时间点，持续至今用现在完成时。'),
q('When I arrived, they ___ dinner already.',['had finished','finish','will finish'],0,'晚餐先于到达发生，用过去完成时。'),
q('Look at those clouds. It ___ rain.',['is going to','has','did'],0,'有当前证据支持的预测可用 be going to。')]},
{id:'condition',title:'条件与假设',category:'语法',level:'B1–B2',description:'在现实与假设情境中选择正确表达',questions:[
q('If it rains tomorrow, we ___ at home.',['stayed','will stay','would have stayed'],1,'真实的未来条件：if + 一般现在时，主句 will。'),
q('If I had more time, I ___ more.',['would read','will read','read yesterday'],0,'对现在的假设用过去时与 would。'),
q('If she had left earlier, she ___ the train.',['will catch','would have caught','catches'],1,'对过去的反事实假设用 had + 过去分词与 would have。')]},
{id:'structure',title:'句子结构',category:'语法',level:'B1–C1',description:'识别修饰、从句和句子的逻辑骨架',questions:[
q('The person ___ called you is my colleague.',['who','where','when'],0,'who 引导修饰人的关系从句，并作主语。'),
q('What matters most ___ your health.',['is','are','be'],0,'what 引导的主语从句在此视为整体。'),
q('Only after the meeting ___ the problem.',['we understood','did we understand','we did understand'],1,'only + 状语置于句首时，主句部分倒装。')]},
{id:'logic',title:'逻辑衔接',category:'理解',level:'B1–C1',description:'判断因果、让步、转折和递进关系',questions:[
q('The room was small. ___, it was comfortable.',['However','Therefore','For example'],0,'however 表示转折。'),
q('The roads were icy; ___, the school closed.',['nevertheless','therefore','similarly'],1,'therefore 引出结果。'),
q('___ the evidence is limited, the claim deserves further investigation.',['Because of','Although','Unless'],1,'although 表示让步。')]},
{id:'inference',title:'语境推断',category:'理解',level:'B1–C1',description:'识别言外之意和上下文暗示',questions:[
q('“I would love to come, but I have an exam tomorrow.” What does the speaker imply?',['They probably cannot attend.','They forgot the exam.','They dislike you.'],0,'but 引出限制，常是礼貌拒绝。'),
q('“That is an interesting approach. Have you considered the risks?”',['Full approval.','A concern about the plan.','A request for directions.'],1,'第二句暗示对风险的担忧。'),
q('Sales increased, yet profits fell. What can we reasonably infer?',['Costs or margins may have changed.','Sales definitely decreased.','Profit is identical to revenue.'],0,'可推断存在其他影响利润的因素，但具体原因未知。')]},
{id:'listening',title:'听力解码',category:'听说',level:'A2–B1',description:'听出时间、地点和关键细节',questions:[
q('When does the appointment begin?',['9:15','9:50','10:15'],0,'quarter past nine 表示 9:15。','Your appointment is at a quarter past nine. Please arrive ten minutes early.'),
q('Where should the passenger go?',['Gate 12','Gate 20','Gate 22'],2,'注意新登机口 twenty-two。','Attention, please. The flight will now depart from gate twenty-two, not gate twelve.'),
q('Why is the shop closed?',['Holiday','Maintenance','Bad weather'],1,'repairs 指维修。','The shop is closed today because of repairs. We will reopen tomorrow morning.')]},
{id:'pragmatics',title:'社交应对',category:'听说',level:'A2–B2',description:'选择适合身份、场合和语气的回应',questions:[
q('A colleague says: “Could you help me for a minute?” Choose a polite response.',['What do you want?','Sure, how can I help?','Never mind.'],1,'主动询问需要什么帮助，语气自然。'),
q('You disagree with a manager. Which response is constructive?',['You are wrong.','I see your point. Could we consider another option?','Whatever.'],1,'先承认对方观点，再提出替代方案。'),
q('You did not hear a stranger clearly.',['Could you say that again, please?','You must speak louder.','No.'],0,'礼貌请求重复。')]},
{id:'abstract',title:'抽象概念',category:'思维',level:'B2–C1',description:'理解责任、权衡、偏差等抽象概念',questions:[
q('A trade-off is…',['A perfect solution with no costs.','Giving up one benefit to gain another.','An argument between friends.'],1,'trade-off 表示权衡取舍。'),
q('Confirmation bias means…',['Seeking evidence that supports existing beliefs.','Testing every belief equally.','Forgetting all evidence.'],0,'confirmation bias 指偏向支持已有观点的证据。'),
q('Accountability is closest to…',['Being answerable for actions and results.','Having unlimited freedom.','Avoiding responsibility.'],0,'accountability 强调对行动及结果负责。')]}
];
