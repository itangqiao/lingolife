import { advancedConsensusUnits } from './core-consensus-advanced';
type Draft=[string,string,string,string,string,0|1|2];
type Pair=[string,Draft,Draft];
const pairs:Pair[]=[
 ['curriculum-course',['教育','The college revised the ____ to include more practical activities.','opening hours','seating capacity','学院修订课程体系，加入更多实践活动。',1],['培训','The ____ includes both theory and supervised practice.','bank account','travel route','课程体系包括理论与有指导的实践。',0]],
 ['reluctant-sign',['社交','He is ____ speak in public because he feels nervous.','reluctant at','reluctant of','他因为紧张而不太愿意公开发言。',2],['职场','Some employees are ____ try unfamiliar software.','reluctant on','reluctant with','部分员工不太愿意尝试不熟悉的软件。',1]],
 ['objective-clear',['项目管理','Before beginning the research, the team should establish ____.','a bus stop','a private room','开始研究前，团队应确定一个明确目标。',0],['学习','The student set ____ for each week of preparation.','a damp towel','a train ticket','学生为每周备考设定了一个明确目标。',2]],
 ['permit-special',['环境管理','Researchers need ____ to enter the protected area.','a shopping list','a school uniform','研究人员进入保护区需要特别许可。',1],['工作场所','Only staff with ____ can access the restricted workshop.','a bus route','a course textbook','只有持特别许可的员工可以进入限制区域的工作坊。',0]],
 ['domestic-market',['商业','The manufacturer currently sells within its own country, focusing on ____.','the foreign market','the export market','这家制造商目前在本国销售产品，专注国内市场。',1],['经济','Rising household demand may strengthen ____.','the overseas market','the international market','家庭需求上升可能提振国内市场。',2]],
 ['explicit-instructions',['科技','The app should provide ____ about each step of the registration process.','vague suggestions','unrelated comments','应用应明确说明注册流程的每个步骤。',0],['教育','The exam supervisor gave ____ explaining exactly what students should do.','ambiguous hints','conflicting messages','监考人员给出明确说明，详细解释学生应该做什么。',1]],
 ['fundamental-principle',['公共政策','Equal access is ____ of the proposed public service.','a minor error','a short delay','平等使用是拟议公共服务的一项基本原则。',2],['科研','Transparency is ____ of responsible research.','a random detail','a temporary obstacle','透明度是负责任研究的一项基本原则。',0]],
 ['obligation-legal',['商业','A company’s duty to comply with applicable law is a ____.','personal preference','optional hobby','公司遵守适用法律的责任是一项法定义务。',1],['公共管理','A requirement imposed by law creates a ____.','casual suggestion','personal wish','法律规定的要求产生法定义务。',2]],
 ['estate-country',['旅游','The family visited ____ with a large historic house and gardens.','a train carriage','a shopping receipt','一家人参观了拥有大型历史宅邸和花园的乡间庄园。',0],['历史','The old manor and its farmland were part of ____.','a bank account','a classroom','旧宅邸及其农田属于一座乡间庄园。',1]],
 ['altitude-of',['地理','The town stands at ____ 1,500 metres.','an altitude at','an altitude on','这座城镇位于海拔1500米处。',2],['旅游','The mountain station is at ____ 2,000 metres.','an altitude from','an altitude in','山间站点位于海拔2000米处。',0]],
 ['enormous-area',['地理','The desert covers ____ of the continent.','a short journey','a small ticket','沙漠覆盖大陆上极大的一片区域。',1],['城市发展','The project would require ____ of unused land.','a short break','a small amount of time','该项目需要极大的一片闲置土地。',2]],
 ['habitat-natural',['自然保护','The wetland is ____ for many migratory birds.','a school uniform','a booking system','湿地是许多候鸟的天然栖息地。',0],['海洋','Coral reefs provide ____ for numerous marine species.','a legal obligation','a training course','珊瑚礁为许多海洋物种提供天然栖息地。',1]],
 ['erode-soil',['农业','Repeated heavy rain can ____ on unprotected farmland.','preserve the soil','restore the vegetation','反复强降雨可能侵蚀缺乏保护的农田土壤。',2],['环境研究','Strong winds may ____ where vegetation has been removed.','protect the soil','plant trees','植被被清除后，强风可能侵蚀土壤。',0]],
 ['accelerate-decline',['经济','Falling demand could ____ of an already struggling industry.','reverse the decline','prevent every loss','需求下降可能加速本已陷入困境的行业衰退。',1],['自然保护','Habitat loss may ____ of vulnerable animal populations.','guarantee recovery','prevent extinction','栖息地丧失可能加速脆弱动物种群的衰退。',2]],
 ['isolate-effects',['研究','The experimental design attempts to ____ of the two treatments.','combine all results','ignore the variables','实验设计试图分离两种处理方式的影响。',0],['经济分析','Researchers control for seasonal changes to ____ of the policy.','discard the findings','hide the results','研究人员控制季节性变化，以分离政策本身的影响。',1]],
 ['extract-information',['数据分析','The software can ____ from a large collection of documents.','erase all evidence','ignore the records','软件可以从大量文档中提取信息。',2],['历史研究','Historians ____ from letters and archived reports.','discard all records','remove every source','历史学家从信件和归档报告中提取信息。',0]]
];
export const advancedConsensusTransfers=pairs.map(([itemId,first,second])=>{
 const item=advancedConsensusUnits.flatMap(u=>u.items).find(i=>i.id===itemId)!;
 function make(d:Draft){const [domain,sentence,a,b,translation,correct]=d;const options=[a,b];options.splice(correct,0,item.phrase);return {domain,sentence,options:options as [string,string,string],correct,translation,why:item.explanation}}
 return {itemId,scenes:[make(first),make(second)] as [ReturnType<typeof make>,ReturnType<typeof make>]};
});
