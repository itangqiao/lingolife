import type { TopicUnit,CoreSense } from '../../immersion/topic-vocabulary-content';
// Previously verified exact headword memberships in the six pinned source snapshots.
const membership:Record<string,string[]>={
 account:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 position:['tang-2025','red-2025','ielts-core','ielts-duck'],
 form:['tang-2025','red-2025','ielts-core','ielts-duck'],
 range:['tang-2025','red-2025','ielts-reading','ielts-duck'],
 develop:['tang-2025','red-2025','ielts-core','ielts-duck'],
 identify:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 adjust:['liu-2025','tang-2025','red-2025','ielts-core','ielts-reading'],
 issue:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 establish:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 evidence:['liu-2025','tang-2025','red-2025','ielts-core','ielts-reading','ielts-duck'],
 decline:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 effect:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck']
};
function core(headword:string,pos:string,contrast:string):CoreSense{return {headword,pos,contrast,sources:membership[headword]}}
const series='A New Start · 新的起点';
export const expansionSenseKeys:Record<string,{id:string;meaning:string}>={
 'account-bank':{id:'account:n:bank',meaning:'银行账户'},
 'position-job':{id:'position:n:job',meaning:'职位'},
 'form-id':{id:'form:n:type',meaning:'形式、种类'},
 'range-courses':{id:'range:n:variety',meaning:'一系列不同事物'},
 'develop-skills':{id:'develop:v:skill',meaning:'培养、提高技能'},
 'identify-problem':{id:'identify:v:recognize',meaning:'识别、确定'},
 'adjust-schedule':{id:'adjust:v:modify',meaning:'调整'},
 'issue-problem':{id:'issue:n:problem',meaning:'问题、待处理事项'},
 'establish-link':{id:'establish:v:determine',meaning:'确定、证实联系'},
 'evidence-provide':{id:'evidence:n:proof',meaning:'证据'},
 'decline-sharp':{id:'decline:n:decrease',meaning:'下降、减少'},
 'effect-impact':{id:'effect:n:result',meaning:'影响、效果'}
};
export const expansionCoreUnits:TopicUnit[]=[
{
 id:'a2:core-new-start:01:v1',level:'A2',title:'A new job and a new routine',zh:'第一幕：新工作，新生活',
 series:{title:series,episode:1,reading:[
 {en:'After finishing school, Lina moves to a new city. She shares a flat with her cousin and starts looking for work. A small hotel near the station has a full-time position at the front desk. Lina likes meeting people, and the hotel is only twenty minutes from her new home.',zh:'毕业后，莉娜搬到一座新城市。她和表姐合租公寓，开始找工作。车站附近的一家小酒店有一个前台全职岗位。莉娜喜欢与人打交道，酒店离她的新家只有二十分钟路程。'},
 {en:'The manager asks Lina to come in for a short interview on Tuesday. She must bring a form of ID and her application form. At the interview, the manager explains the hours and the pay. Lina also needs to open a bank account so the hotel can pay her every month. She goes to the bank with her passport the following morning.',zh:'经理请莉娜周二来参加一次简短面试。她必须携带一种身份证明和申请表。面试时，经理介绍了工作时间和薪资。莉娜还需要开立银行账户，以便酒店每月向她发工资。第二天早上，她带着护照去了银行。'},
 {en:'Lina gets the job and starts on Monday. She can speak some English, but she sometimes needs help when guests ask questions. Her cousin tells her that the local college offers a range of courses in the evenings. Lina checks the college website and finds a class for people who work during the day. She decides to join it and hopes to feel more confident at work.',zh:'莉娜得到了这份工作，周一开始上班。她会说一些英语，但客人提问时有时仍需要帮助。表姐告诉她，当地学院晚上提供多种课程。莉娜查看学院网站，找到一门面向白天上班人群的课程。她决定参加，希望在工作中更有信心。'}
 ]},
 items:[
 {id:'account-bank',phrase:'open a bank account',meaning:'开立银行账户',example:'You can open a bank account at this branch.',translation:'你可以在这家分行开立银行账户。',question:'I need somewhere to receive my salary, so I will ____.',options:['open a bank account','buy a ticket','change my chair'],correct:0,explanation:'open an account 表示开立账户，bank account 指银行账户。',core:core('account','n.','account for 常表示解释或占比；bank account 指存取资金的账户。')},
 {id:'position-job',phrase:'a full-time position',meaning:'一个全职职位',example:'She is looking for a full-time position in a shop.',translation:'她正在寻找商店的全职职位。',question:'He wants to work forty hours a week and is looking for ____.',options:['a free seat','a full-time position','a home address'],correct:1,explanation:'position 可指工作职位；full-time 表示全职。',core:core('position','n.','position 也可指物体的位置，如 change the position of a chair。')},
 {id:'form-id',phrase:'a form of ID',meaning:'一种身份证明',example:'Please bring a form of ID when you collect the parcel.',translation:'领取包裹时请携带一种身份证明。',question:'A passport is ____.',options:['a bank card','a job offer','a form of ID'],correct:2,explanation:'form of 在这里表示某类事物的一种形式；ID 是 identification 的常用缩写。',core:core('form','n.','fill in a form 中的 form 表示表格；a form of ID 表示一种身份凭证。')},
 {id:'range-courses',phrase:'a range of courses',meaning:'多种课程',example:'The school offers a range of courses for adults.',translation:'学校为成年人提供多种课程。',question:'The college teaches cooking, English and computing. It offers ____.',options:['a range of courses','a bank account','a short walk'],correct:0,explanation:'a range of 后接复数名词，表示一系列不同类型的事物。',core:core('range','n.','range 还可指范围，如 price range；此处强调课程种类。')}
 ],prompt:'Tell a friend about Lina’s new job and how she can study English.',reference:'Lina has a full-time position at a hotel. She needs to open a bank account and bring a form of ID. The college offers a range of courses, so she can study in the evenings.'
},
{
 id:'b1:core-new-start:02:v1',level:'B1',title:'Finding a better way to learn',zh:'第二幕：找到更有效的学习方法',
 series:{title:series,episode:2,reading:[
 {en:'Three months after starting her job, Lina feels comfortable checking guests in, answering simple questions and dealing with payments. However, she still finds telephone calls difficult. She has joined an evening English class to develop new skills, but the hotel sometimes asks her to work late. She has already missed two lessons, and she worries that she will fall behind the other learners.',zh:'入职三个月后，莉娜已经能够从容地办理客人入住、回答简单问题和处理付款。然而，她仍然觉得接电话很困难。她参加了晚间英语课来培养新技能，但酒店有时要求她加班。她已经错过两节课，担心自己会落后于其他学员。'},
 {en:'Her teacher helps her identify the problem. Lina spends plenty of time reading vocabulary lists, but she rarely practises listening to complete questions. Together, they develop a plan that includes short daily listening tasks and regular conversations with her classmates. The teacher also records several examples of common questions that hotel guests might ask. Lina listens to them on the bus and tries answering without looking at the written text.',zh:'老师帮助她确定问题所在。莉娜花了大量时间阅读词汇表，却很少练习听完整的问题。他们一起制定了一份计划，其中包括每天简短的听力任务以及定期与同学交谈。老师还录制了酒店客人可能提出的几个常见问题的示例。莉娜在公交车上听这些内容，并尝试不看文本回答。'},
 {en:'Lina also speaks to her manager about a common issue among staff who attend evening classes: their shifts often change at short notice. The manager agrees to adjust the schedule when possible and asks everyone to share their availability a week in advance. After a month, Lina has missed fewer lessons. She still makes mistakes on the phone, but she can now ask guests to repeat a question politely and confirm what they need.',zh:'莉娜还向经理反映了上晚间课程的员工普遍遇到的问题：排班经常临时变动。经理同意在可能的情况下调整排班，并要求大家提前一周告知可工作时间。一个月后，莉娜缺课次数减少了。她接电话时仍会犯错，但现在已经能够礼貌地请客人重复问题并确认他们的需求。'}
 ]},
 items:[
 {id:'develop-skills',phrase:'develop new skills',meaning:'培养新技能',example:'The training programme helps employees develop new skills.',translation:'培训项目帮助员工培养新技能。',question:'The course helps beginners ____ in web design.',options:['develop new skills','open a bank account','change the address'],correct:0,explanation:'develop skills 强调通过练习逐步培养能力。',core:core('develop','v.','develop a plan 指制定方案；develop skills 指逐步培养能力。')},
 {id:'identify-problem',phrase:'identify the problem',meaning:'确定问题所在',example:'We need to identify the problem before choosing a solution.',translation:'我们需要先确定问题所在，再选择解决办法。',question:'Before repairing the machine, the engineer must ____.',options:['raise the price','identify the problem','take a holiday'],correct:1,explanation:'identify 强调识别、确定是什么；solve 强调解决。',core:core('identify','v.','identify the problem 指确定问题；address the issue 指着手处理问题。')},
 {id:'adjust-schedule',phrase:'adjust the schedule',meaning:'调整日程或排班',example:'We may need to adjust the schedule to fit everyone’s needs.',translation:'我们可能需要调整日程，以适应每个人的需求。',question:'The meeting conflicts with a class, so we should ____.',options:['read the schedule','lose the schedule','adjust the schedule'],correct:2,explanation:'adjust 表示根据情况作出调整，常暗示小幅或针对性的改变。',core:core('adjust','v.','adjust the schedule 中 adjust 接宾语；adjust to a new routine 表示适应新习惯。')},
 {id:'issue-problem',phrase:'a common issue',meaning:'一个普遍问题',example:'Noise is a common issue in shared flats.',translation:'噪音是合租公寓中的一个普遍问题。',question:'Many workers have the same difficulty. It is ____.',options:['a common issue','a free account','a new position'],correct:0,explanation:'issue 作名词可指需要关注或处理的问题；common 指普遍存在。',core:core('issue','n.','issue 也可表示期刊的一期；作动词可表示发布，如 issue a statement。')}
 ],prompt:'Explain Lina’s learning problem and recommend two practical changes.',reference:'She needs to identify the problem and develop new skills through daily listening. The hotel can adjust the schedule to help her attend classes regularly.'
},
{
 id:'b2:core-new-start:03:v1',level:'B2',title:'When better results need better evidence',zh:'第三幕：用证据判断真实进步',
 series:{title:series,episode:3,reading:[
 {en:'Six months later, the hotel introduces a small training programme for all reception staff, based partly on Lina’s experience. Participants practise realistic telephone conversations and receive feedback from a colleague. The manager hopes the programme will have an effect on customer satisfaction, especially during busy periods when staff are under pressure to respond quickly. The hotel records complaints and collects feedback from guests before and after the training.',zh:'六个月后，酒店部分借鉴莉娜的经验，为所有前台员工推出一项小型培训计划。参与者练习真实的电话对话，并接受同事反馈。经理希望该计划能够影响顾客满意度，尤其是在员工面临快速回应压力的繁忙时段。酒店记录投诉，并在培训前后收集顾客反馈。'},
 {en:'The first report shows a sharp decline in complaints about telephone communication. Several managers want to expand the training immediately. Lina is pleased, but she points out that the hotel has also changed its booking system and hired an additional receptionist. A comparison of complaint numbers alone cannot establish a link between the training and the improvement. The team must account for other changes in working conditions and the number of guests served.',zh:'第一份报告显示，关于电话沟通的投诉大幅减少。几位经理希望立即扩大培训。莉娜很高兴，但她指出酒店也修改了预订系统，并增聘了一名前台人员。仅比较投诉数量，无法确定培训与改善之间的联系。团队必须考虑工作条件的其他变化和接待客人的数量。'},
 {en:'To provide evidence of the programme’s contribution, the team proposes introducing it at different times in two similar hotels. They will measure the effect on both staff confidence and the proportion of calls handled successfully. They will also interview staff who find the training difficult, rather than focusing exclusively on the most successful participants. Lina realises that learning to evaluate evidence is itself a useful professional skill. She decides to continue her studies and hopes eventually to help design training programmes for other employees.',zh:'为了提供有关培训项目贡献的证据，团队提议在两家相似酒店的不同时段推出该项目。他们将衡量培训对员工信心以及成功处理电话比例的影响。他们还会采访觉得培训有困难的员工，以扩大反馈范围。莉娜意识到，学习评估证据本身就是一项有用的职业技能。她决定继续学习，希望将来能帮助其他员工设计培训项目。'}
 ]},
 items:[
 {id:'establish-link',phrase:'establish a link',meaning:'确定、证实联系',example:'The study aims to establish a link between sleep and attention.',translation:'该研究旨在确定睡眠与注意力之间的联系。',question:'More research is needed to ____ between the two factors.',options:['establish a link','fill in a form','open a bank account'],correct:0,explanation:'establish 在研究语境中表示通过证据确定；link between A and B 表示两者之间的联系。',core:core('establish','v.','establish a business 表示创办企业；establish a link 表示确定关联，关联仍需进一步研究才能解释因果。')},
 {id:'evidence-provide',phrase:'provide evidence',meaning:'提供证据',example:'The researchers must provide evidence to support their conclusion.',translation:'研究人员必须提供证据来支持其结论。',question:'The claim needs support. The authors must ____.',options:['make evidence','provide evidence','do evidence'],correct:1,explanation:'evidence 通常是不可数名词；provide evidence of/for sth 表示提供相关证据。',core:core('evidence','n.','evidence 是支持判断的材料；proof 往往指更具决定性的证明。')},
 {id:'decline-sharp',phrase:'a sharp decline',meaning:'急剧下降',example:'There was a sharp decline in demand after the price increase.',translation:'涨价后需求急剧下降。',question:'Sales fell from 1,000 units to 300 in one month. The company reported ____.',options:['a steady increase','a minor change','a sharp decline'],correct:2,explanation:'a sharp decline in sth 表示某项数量或指标明显、快速下降。',core:core('decline','n.','decline 作动词可表示下降，也可表示礼貌拒绝，如 decline an invitation。')},
 {id:'effect-impact',phrase:'have an effect on',meaning:'对……产生影响',example:'Changes in working hours can have an effect on staff morale.',translation:'工作时间的变化可能影响员工士气。',question:'The new rules may ____ the quality of customer service.',options:['have an effect on','have an effect at','have an effect with'],correct:0,explanation:'effect 是名词，常用 have an effect on；affect 是动词，可直接接宾语。',core:core('effect','n.','effect 强调产生的影响或结果；affect 常用作动词表示影响。')}
 ],prompt:'Explain why the hotel needs more evidence and propose a way to evaluate the training.',reference:'A sharp decline in complaints may suggest progress, but we need to establish a link between the programme and the results. Comparing similar hotels can provide evidence of whether the training has an effect on performance.'
}
];
