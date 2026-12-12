import type { TopicUnit, CoreSense } from '../../immersion/topic-vocabulary-content';
import { expansionCoreUnits } from './core-reading-expansion';
import { themeCoreUnits } from '../../core/core-theme-content';
import { consensusCoreUnits } from '../../core/core-consensus-content';
import { advancedConsensusUnits } from '../../core/core-consensus-advanced';
import { finalConsensusUnits } from '../../core/core-consensus-final';

// Original editorial examples. Source membership was checked against the six
// supplied word-only lists on 2026-12-09; it applies to headwords, not senses.
const membership:Record<string,string[]>={
 address:['tang-2025','red-2025','ielts-core','ielts-duck'],
 form:['tang-2025','red-2025','ielts-core','ielts-duck'],
 position:['tang-2025','red-2025','ielts-core','ielts-duck'],
 approach:['liu-2025','tang-2025','red-2025','ielts-core','ielts-reading'],
 develop:['tang-2025','red-2025','ielts-core','ielts-duck'],
 access:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 issue:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 measure:['tang-2025','red-2025','ielts-core','ielts-reading'],
 account:['liu-2025','tang-2025','red-2025','ielts-core','ielts-duck'],
 capacity:['liu-2025','tang-2025','red-2025','ielts-core','ielts-reading','ielts-duck']
};
function core(headword:string,pos:string,contrast:string):CoreSense{
 return {headword,pos,contrast,sources:membership[headword]};
}
const series='The Community Room · 社区学习室';
export const coreReadingUnits:TopicUnit[]=[
 {
 id:'a2:core-community:01:v1',level:'A2',title:'A room for everyone',zh:'第一幕：一间属于大家的学习室',
 series:{title:series,episode:1,reading:[
  {en:'Mia has just moved to a new town. Her flat is small, and her neighbours are often noisy. She needs a quiet place to study English. On Saturday morning, she visits a community centre near the bus stop. A volunteer smiles and asks for her home address.',zh:'米娅刚搬到一个新城镇。她的公寓很小，邻居经常很吵。她需要一个安静的地方学英语。周六早上，她去了公交站附近的社区中心。一位志愿者微笑着询问她的家庭住址。'},
  {en:'Mia needs to fill in a form before she can use the study room. She writes her name and phone number. She chooses a free seat near the window, but the sun is too bright. She asks if she can change the position of her chair. The volunteer helps her move it.',zh:'米娅需要填写一张表格才能使用学习室。她写下自己的姓名和电话号码。她选了一个靠窗的空座位，但阳光太强。她问能不能调整椅子的位置。志愿者帮她移动了椅子。'},
  {en:'Before she leaves, she takes an application form for her friend. The room is free, but there are only six seats. On her way home, Mia thinks about how more people could use this room.',zh:'离开前，她为朋友拿了一份申请表。学习室免费开放，但只有六个座位。回家路上，米娅想着怎样才能让更多人使用这间学习室。'}
 ]},
 items:[
 {id:'address-home',phrase:'home address',meaning:'家庭住址',example:'Please write your home address here.',translation:'请在这里填写你的家庭住址。',question:'The library needs your ____ to send you a letter.',options:['home address','phone call','free seat'],correct:0,explanation:'address 在这里是名词，指可以收信的地址。',core:core('address','n.','address 也可作动词，表示向某人讲话或着手处理问题。')},
 {id:'form-fill',phrase:'fill in a form',meaning:'填写表格',example:'You need to fill in a form at the front desk.',translation:'你需要在前台填写一张表格。',question:'Write your name and date of birth. Please ____.',options:['move the chair','fill in a form','read a book'],correct:1,explanation:'fill in 与 form 搭配，指将所需信息填入表格。美式英语也常用 fill out。',core:core('form','n.','form 也可指形式、形状，作动词可表示形成。')},
 {id:'position-place',phrase:'change the position',meaning:'改变位置',example:'Can you change the position of the desk?',translation:'你能调整一下桌子的位置吗？',question:'The lamp is too far away. Can we ____ of it?',options:['read the name','write the address','change the position'],correct:2,explanation:'position 此处表示物体的位置；of 后接被移动的物体。',core:core('position','n.','position 还可表示职位或观点、立场。')},
 {id:'form-application',phrase:'application form',meaning:'申请表',example:'I need an application form for the club.',translation:'我需要一份俱乐部申请表。',question:'To join the swimming club, ask for an ____.',options:['application form','home address','open window'],correct:0,explanation:'application form 是用来申请加入、使用服务或获得资格的表格。',core:core('form','n.','application form 强调申请用途；registration form 强调登记用途。')}
 ],prompt:'Tell a friend where to go, what information to write, and how to get a seat.',reference:'Go to the community centre near the bus stop. Fill in a form with your name and home address. Ask the volunteer for a free seat.'
 },
 {
 id:'b1:core-community:02:v1',level:'B1',title:'Making room for more people',zh:'第二幕：让更多人进入学习室',
 series:{title:series,episode:2,reading:[
 {en:'A few weeks later, Mia returns to the centre with her friend Leo. The application form is easy to complete, but all six seats are taken. Two students are waiting outside. Mia realises that this is a common issue: many people want a quiet place to study, while the centre has very little space.',zh:'几周后，米娅和朋友利奥回到社区中心。申请表很容易填写，但六个座位都被占满了。两名学生在外面等候。米娅意识到这是一个普遍问题：许多人想要安静的学习场所，而中心的空间十分有限。'},
 {en:'Instead of asking for a bigger room immediately, she suggests a practical approach. The volunteers could create a simple booking system. People who cannot use a smartphone should still have access to the service, so Mia offers to help develop a plan that includes paper bookings at the front desk.',zh:'她没有立刻要求更大的房间，而是提出了一种实用的方法。志愿者可以建立一个简单的预约系统。无法使用智能手机的人也应该能够使用这项服务，因此米娅主动帮忙制定一份计划，将前台纸质预约纳入其中。'},
 {en:'The manager likes her idea, but asks how the centre can address the issue of people booking seats and then failing to arrive. Mia proposes a short trial: if a person is more than fifteen minutes late, a waiting visitor can take the seat. Everyone agrees to try the system for two weeks and discuss the results afterwards.',zh:'经理认可她的想法，但询问中心如何处理预约后未到场的问题。米娅提议进行短期试行：如果有人迟到超过十五分钟，等待中的访客就可以使用这个座位。大家同意试行两周，之后再讨论结果。'}
 ]},
 items:[
 {id:'approach-method',phrase:'a practical approach',meaning:'一种实用的方法',example:'We need a practical approach to reducing waste.',translation:'我们需要一种减少浪费的实用方法。',question:'The team needs ____ to solving the parking problem.',options:['a practical approach','a home address','an application form'],correct:0,explanation:'approach 作名词表示处理问题的方法；常用 approach to + 名词或动名词。',core:core('approach','n.','approach 作动词表示接近或着手处理；作名词强调采用的方法。')},
 {id:'access-service',phrase:'have access to',meaning:'能够获取或使用',example:'All students should have access to the online library.',translation:'所有学生都应该能够使用在线图书馆。',question:'Without a computer, many residents do not ____ the online service.',options:['have access on','have access to','have access at'],correct:1,explanation:'access 作名词时常用 to 引出可获取的服务、信息或设施。',core:core('access','n.','access 作动词时直接接宾语：access the service。')},
 {id:'develop-plan',phrase:'develop a plan',meaning:'制定、逐步完善计划',example:'The school will develop a plan to improve its reading programme.',translation:'学校将制定计划来改进阅读项目。',question:'Before the project starts, the team must ____ for the next three months.',options:['close a plan','fill a plan','develop a plan'],correct:2,explanation:'develop 强调从初步构想逐步形成较完整的方案。',core:core('develop','v.','develop 也可指发展技能、研发产品或逐渐出现某种状况。')},
 {id:'address-issue',phrase:'address the issue',meaning:'着手处理问题',example:'The council introduced a new policy to address the issue of noise.',translation:'市政委员会推出新政策来处理噪音问题。',question:'Complaints keep increasing, so management must ____ rather than delay action.',options:['address the issue','write the address','change the position'],correct:0,explanation:'address 作及物动词，强调正视并处理问题；issue 此处表示有待解决的问题。',core:core('address','v.','第一幕中的 home address 是住址；address an issue 属于动词义项。')}
 ],prompt:'Propose a booking rule that gives more people access to a small public study room.',reference:'We could develop a plan that allows everyone to book one hour a day. To address the issue of late arrivals, we should release unused seats after fifteen minutes.'
 },
 {
 id:'b2:core-community:03:v1',level:'B2',title:'What the numbers really mean',zh:'第三幕：数字背后的真相',
 series:{title:series,episode:3,reading:[
 {en:'After two weeks, Mia and Leo meet the manager to review the trial. The booking system appears to have improved access: the room is usually full, and fewer visitors leave without a seat. However, Mia notices that some people book several consecutive sessions. A full room does not necessarily mean that the centre is serving a wider range of residents.',zh:'两周后，米娅和利奥与经理会面，回顾试行情况。预约系统似乎改善了服务的可及性：学习室通常坐满，因没有座位而离开的访客减少了。然而，米娅发现有些人连续预约多个时段。学习室坐满并不必然意味着中心正在为更多不同的居民提供服务。'},
 {en:'To measure the effect of the new approach, Leo proposes counting distinct visitors as well as occupied seats. The team must also account for changes in opening hours and the school holiday, which may have increased demand independently of the booking system. Without this context, they could easily attribute every improvement to the trial.',zh:'为了衡量新方法的效果，利奥建议除了统计已占用的座位，还要统计不同访客的人数。团队也必须考虑开放时间的变化和学校假期，因为即使没有预约系统，这些因素也可能提高需求。缺少这些背景，他们很容易将所有改善都归因于试行。'},
 {en:'The centre has reached its seating capacity during the busiest hours, so the manager decides to take measures to reduce long bookings rather than promise an immediate expansion. Mia suggests limiting each initial booking to one hour and allowing extensions only when there is no queue. The team agrees to collect evidence for another month before deciding whether to invest in a larger room.',zh:'中心在高峰时段已经达到座位容量上限，因此经理决定采取措施限制长时间预约，而非承诺立即扩建。米娅建议首次预约限制为一小时，只有无人排队时才允许延长。团队同意再收集一个月的证据，然后决定是否投资建设更大的学习室。'}
 ]},
 items:[
 {id:'measure-effect',phrase:'measure the effect',meaning:'衡量效果、影响',example:'Researchers use several indicators to measure the effect of the policy.',translation:'研究人员利用多项指标衡量政策的效果。',question:'The survey was designed to ____ of the new transport policy on travel times.',options:['take the effect','measure the effect','make the effect'],correct:1,explanation:'measure 作动词表示以数据或指标衡量；effect 作名词表示产生的效果。',core:core('measure','v.','measure 作名词还可表示措施或计量单位，如 safety measures。')},
 {id:'account-factors',phrase:'account for',meaning:'解释；将相关因素纳入分析',example:'The analysis must account for seasonal changes in demand.',translation:'分析必须考虑需求的季节性变化。',question:'To compare these results fairly, the researchers must ____ differences in age.',options:['account for','account on','account at'],correct:0,explanation:'account for 在此表示分析时考虑并解释某一因素；也可表示占某比例。',core:core('account','phr. v.','account 作名词可指账户或叙述；account for 40% 表示占40%。')},
 {id:'capacity-limit',phrase:'seating capacity',meaning:'座位容量、可容纳座位数',example:'The hall has a seating capacity of two hundred.',translation:'大厅可以容纳两百个座位。',question:'Fire safety rules limit the ____ of the auditorium to 300 people.',options:['learning capacity','storage capacity','seating capacity'],correct:2,explanation:'seating capacity 指一个场所可容纳的就座人数。',core:core('capacity','n.','capacity to do sth 表示做某事的能力；生产语境中的 capacity 可指产能。')},
 {id:'measure-action',phrase:'take measures',meaning:'采取措施',example:'The company must take measures to protect customer data.',translation:'公司必须采取措施保护客户数据。',question:'If the problem continues, the authorities will have to ____ to improve safety.',options:['take measures','do measures','make measures'],correct:0,explanation:'take measures to do sth 表示采取措施以实现某一目的。',core:core('measure','n.','同一词头的 measure the effect 是动词义项，take measures 是名词义项。')}
 ],prompt:'Explain what evidence is needed before expanding the community room and suggest a fair booking policy.',reference:'We should measure the effect of the trial by counting distinct visitors, not just occupied seats. We also need to account for changes in opening hours. If the centre regularly reaches its seating capacity, it should take measures to improve access before investing in expansion.'
 }
 ,...expansionCoreUnits,
 ...themeCoreUnits,
 ...consensusCoreUnits,
 ...advancedConsensusUnits,
 ...finalConsensusUnits
];
