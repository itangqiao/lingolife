import { coreReadingUnits } from '../reading/materials/core-reading-content';
import { themeTransferEntries } from './core-theme-transfer';
import { consensusTransferEntries } from './core-consensus-transfer';
import { advancedConsensusTransfers } from './core-consensus-advanced-transfer';
import { finalConsensusTransfers } from './core-consensus-final-transfer';
import type { PublishedLevel } from '../story/story-content';
type Scenario={domain:string;sentence:string;options:[string,string,string];correct:number;translation:string;why:string};
type Entry={itemId:string;scenes:[Scenario,Scenario]};
const scene=(domain:string,sentence:string,options:[string,string,string],correct:number,translation:string,why:string):Scenario=>({domain,sentence,options,correct,translation,why});
const entries:Entry[]=[
{itemId:'address-home',scenes:[
 scene('日常生活','The shop can send the new shoes to your ____.',['home address','phone number','first name'],0,'商店可以把新鞋寄到你的家庭住址。','寄送实物需要地址。'),
 scene('职场服务','We will post your work contract tomorrow. Is this still your ____?',['free time','home address','work date'],1,'我们明天会邮寄你的劳动合同。这仍然是你的家庭住址吗？','post 表示邮寄；home address 指住宅收件地址。')]},
{itemId:'form-fill',scenes:[
 scene('医疗服务','Before you see the doctor, please ____ with your name and age.',['take a break','fill in a form','make a call'],1,'看医生之前，请填写一张表格，写上姓名和年龄。','fill in a form 表示把信息填进表格。'),
 scene('旅游','At the hotel, every guest must ____ with their contact details.',['book a taxi','pay the bill','fill in a form'],2,'在酒店，每位客人都必须填写一份带有联系信息的表格。','with their contact details 说明要填写的内容。')]},
{itemId:'position-place',scenes:[
 scene('日常生活','The TV is too high. Can we ____ of the screen?',['change the position','write the name','check the price'],0,'电视太高了。我们能改变屏幕的位置吗？','position 在这里是物体的位置。'),
 scene('职场服务','The sign is behind a tree. We should ____ of the sign so people can see it.',['change the date','change the position','change the colour'],1,'标牌在树后面。我们应该改变它的位置，让人们能看到。','遮挡问题需要改变位置。')]},
{itemId:'form-application',scenes:[
 scene('教育','You want to join the evening course. Ask the school for an ____.',['bus ticket','classroom key','application form'],2,'你想参加晚间课程。向学校索取一份申请表。','application form 用于申请。'),
 scene('求职','Please send us your ____ if you would like to apply for the job.',['application form','shopping list','bus map'],0,'如果你想申请这份工作，请把申请表发给我们。','apply for a job 与 application form 属于求职语境。')]},
{itemId:'approach-method',scenes:[
 scene('职场','Our team keeps missing deadlines. We need ____ to managing our time.',['a final date','a practical approach','an empty desk'],1,'我们团队总是错过截止日期。我们需要一种实用的时间管理方法。','approach to 后接名词或动名词。'),
 scene('环境新闻','The town cannot afford expensive equipment, so it needs ____ to cutting household waste.',['a practical approach','a higher price','a postal address'],0,'小镇买不起昂贵的设备，因此需要一种减少家庭垃圾的实用方法。','practical 强调可行性；approach 表示方法。')]},
{itemId:'access-service',scenes:[
 scene('教育','Students can work from home if they ____ the online course materials.',['have access at','have access on','have access to'],2,'学生能够访问在线课程材料，就可以在家学习。','access 作名词常与 to 搭配。'),
 scene('职场','Only authorised staff should ____ confidential customer records.',['have access to','have access for','have access with'],0,'只有获授权的员工才应当能够访问机密客户记录。','have access to 表示有权限或机会获取。')]},
{itemId:'develop-plan',scenes:[
 scene('旅行','Our flight was cancelled. We need to ____ for getting everyone home.',['take a plan','develop a plan','fill a plan'],1,'航班取消了。我们需要制定一份让所有人回家的计划。','develop a plan 表示制定或逐步完善方案。'),
 scene('社区新闻','Local volunteers will ____ to support older residents during the winter.',['develop a plan','close a plan','finish a form'],0,'当地志愿者将制定一份在冬季帮助老年居民的计划。','to support 说明计划的目的。')]},
{itemId:'address-issue',scenes:[
 scene('职场','Several customers have complained about late deliveries. The manager needs to ____.',['change the address','address the issue','fill in the form'],1,'多位顾客投诉送货延迟。经理需要着手处理这个问题。','address 作及物动词，表示处理问题。'),
 scene('环境新闻','Water bills are rising across the region. The council has promised to ____ at its next meeting.',['take the address','send the issue','address the issue'],2,'整个地区的水费正在上涨。市政委员会承诺在下次会议上处理这一问题。','address the issue 对应前文水费上涨的问题。')]},
{itemId:'measure-effect',scenes:[
 scene('学术研究','Researchers compare the two groups to ____ of the new teaching method on reading speed.',['measure the effect','take the effect','write the effect'],0,'研究人员比较两组，以衡量新教学方法对阅读速度的影响。','measure the effect of X on Y 表示衡量 X 对 Y 的影响。'),
 scene('商业分析','To ____ of the advertising campaign, the company compares sales before and after it.',['collect the effect','measure the effect','make the effect'],1,'为了衡量广告活动的效果，公司比较活动前后的销售额。','measure 表示使用指标评估；前后比较本身未必证明因果关系。')]},
{itemId:'account-factors',scenes:[
 scene('学术研究','A fair comparison of energy use must ____ differences in building size.',['account at','account on','account for'],2,'公平比较能耗必须考虑建筑面积的差异。','account for 在这里表示将相关因素纳入分析。'),
 scene('新闻评论','The report should ____ the fact that many employees now work from home.',['account for','account to','account with'],0,'报告应考虑现在许多员工居家办公这一事实。','account for the fact that 引出分析时应考虑的事实。')]},
{itemId:'capacity-limit',scenes:[
 scene('交通新闻','The airline has increased the ____ of its busiest aircraft from 180 to 220 passengers.',['storage capacity','seating capacity','learning capacity'],1,'航空公司将最繁忙机型的座位容量从180人提高到220人。','seating capacity 特指可提供的座位数。'),
 scene('活动管理','Ticket sales must stop when they reach the theatre’s ____.',['seating capacity','production capacity','mental capacity'],0,'售票数量达到剧院的座位容量上限时必须停止售票。','seating capacity 表示可容纳的就座人数。')]},
{itemId:'measure-action',scenes:[
 scene('公共卫生','The hospital must ____ to reduce the risk of infection.',['make measures','do measures','take measures'],2,'医院必须采取措施降低感染风险。','take measures to do sth 表示采取措施实现目的。'),
 scene('商业新闻','Following repeated data breaches, the firm will ____ to strengthen its security systems.',['take measures','make measures','collect measures'],0,'在多次数据泄露之后，该公司将采取措施加强安全系统。','measures 作名词表示为解决问题而采取的行动。')]},

{itemId:'account-bank',scenes:[
 scene('生活服务','To receive your wages, you will need to ____.',['book a room','open a bank account','buy a ticket'],1,'为了领取工资，你需要开立银行账户。','open a bank account 表示开立银行账户。'),
 scene('留学','After arriving in the country, I need to ____ to manage my money.',['open a bank account','write an address','send a letter'],0,'抵达该国后，我需要开立银行账户来管理资金。','账户用于管理资金。')]},
{itemId:'position-job',scenes:[
 scene('求职','The shop needs someone to work five days a week. It offers ____.',['a short visit','a free meal','a full-time position'],2,'商店需要每周工作五天的人，提供一个全职岗位。','full-time position 指全职工作岗位。'),
 scene('职场','She left her weekend job for ____ at the hospital.',['a full-time position','a holiday','a bus stop'],0,'她辞去周末兼职，去医院做全职工作。','position 在这里指职位。')]},
{itemId:'form-id',scenes:[
 scene('出行','To collect your ticket, please show ____ such as a passport.',['a phone call','a form of ID','a shopping list'],1,'领取车票时，请出示护照等身份证明。','a form of ID 指一种身份证明。'),
 scene('生活服务','The parcel is for you. Please bring ____ when you collect it.',['a form of ID','a new chair','a bank loan'],0,'包裹是你的，领取时请携带身份证明。','ID 是身份证明。')]},
{itemId:'range-courses',scenes:[
 scene('教育','The college offers ____ in music, cooking and art.',['a new address','a range of courses','a bank account'],1,'学院提供音乐、烹饪和艺术等多种课程。','a range of 强调多种不同选择。'),
 scene('社区','The new learning centre has ____ for children and adults.',['a range of courses','a single ticket','a free seat'],0,'新学习中心为儿童和成人提供多种课程。','courses 为复数名词。')]},
{itemId:'develop-skills',scenes:[
 scene('职业培训','The internship gives graduates a chance to ____.',['close a form','develop new skills','send a parcel'],1,'实习让毕业生有机会培养新技能。','develop skills 表示逐步发展能力。'),
 scene('教育','Group projects help students ____ through practical experience.',['develop new skills','take a seat','change the address'],0,'小组项目帮助学生通过实践培养新技能。','through practical experience 表示通过实践。')]},
{itemId:'identify-problem',scenes:[
 scene('技术支持','The engineer checks the error logs to ____.',['change the topic','identify the problem','take a break'],1,'工程师检查错误日志以确定问题所在。','identify 表示识别、确定。'),
 scene('公共服务','Before choosing a solution, the council must ____ that residents face.',['identify the problem','raise the price','send the form'],0,'在选择方案之前，市政委员会必须确定居民面临的问题。','identify the problem 是诊断阶段。')]},
{itemId:'adjust-schedule',scenes:[
 scene('职场','Two meetings are at the same time. We need to ____.',['fill in a form','adjust the schedule','close a plan'],1,'两场会议同时举行，我们需要调整日程。','adjust the schedule 表示重新安排时间。'),
 scene('教育','The school will ____ to allow more time for exams.',['adjust the schedule','write a name','buy a ticket'],0,'学校将调整日程，为考试留出更多时间。','adjust 是针对需要作出改变。')]},
{itemId:'issue-problem',scenes:[
 scene('住房','Noise from busy streets is ____ for people living nearby.',['a formal address','a common issue','a bank account'],1,'繁忙街道的噪音是附近居民普遍遇到的问题。','common issue 指多人遇到的问题。'),
 scene('技术服务','Slow internet is ____ among remote workers in this area.',['a common issue','a full-time position','a range of courses'],0,'网络速度慢是这个地区远程工作者普遍遇到的问题。','issue 可表示需要处理的困难。')]},
{itemId:'establish-link',scenes:[
 scene('学术','Researchers are trying to ____ between air quality and respiratory illness.',['fill in a form','establish a link','open an account'],1,'研究人员试图确定空气质量与呼吸系统疾病之间的联系。','establish a link between A and B 是研究关联的表达。'),
 scene('商业分析','The survey alone cannot ____ between the campaign and increased sales.',['establish a link','take a break','write a receipt'],0,'仅凭调查无法确定广告活动与销量增长之间的联系。','关联的判断需要足够证据。')]},
{itemId:'evidence-provide',scenes:[
 scene('学术','Authors must ____ to support the claim that the treatment works.',['make evidence','provide evidence','do evidence'],1,'作者必须提供证据支持治疗有效的论断。','provide evidence 是常见搭配。'),
 scene('公共政策','The agency needs to ____ of the policy’s effectiveness.',['provide evidence','take evidence up','make evidence'],0,'该机构需要提供政策有效性的证据。','evidence of 后接所支持的事实。')]},
{itemId:'decline-sharp',scenes:[
 scene('经济新闻','Demand fell by half in one month, representing ____.',['a small rise','a sharp decline','a stable trend'],1,'需求一个月内下降一半，呈现急剧下降。','sharp decline 指显著下降。'),
 scene('环境研究','The report found ____ in bird populations after the habitat was lost.',['a sharp decline','a steady increase','a full-time position'],0,'报告发现栖息地消失后鸟类数量急剧下降。','decline in 后接下降的指标。')]},
{itemId:'effect-impact',scenes:[
 scene('健康研究','Regular exercise may ____ sleep quality.',['have an effect at','have an effect on','have an effect with'],1,'规律运动可能影响睡眠质量。','have an effect on 是固定搭配。'),
 scene('经济评论','Higher transport costs could ____ the price of food.',['have an effect on','have an effect in','have an effect from'],0,'运输成本上升可能影响食品价格。','effect 作名词，用 on 引出受影响对象。')]}
,
 ...themeTransferEntries,
 ...consensusTransferEntries,
 ...advancedConsensusTransfers,
 ...finalConsensusTransfers
];
export const transferQuestions=entries.flatMap(entry=>{
 const unit=coreReadingUnits.find(u=>u.items.some(i=>i.id===entry.itemId))!;
 const item=unit.items.find(i=>i.id===entry.itemId)!;
 if(!item.core)throw Error('Missing core item: '+entry.itemId);
 return entry.scenes.map((s,index)=>({...s,id:entry.itemId+':transfer:'+index+':v1',itemId:entry.itemId,unitId:unit.id,level:unit.level as PublishedLevel,phrase:item.phrase,meaning:item.meaning,headword:item.core!.headword,sources:item.core!.sources}));
});
export type TransferQuestion=typeof transferQuestions[number];
