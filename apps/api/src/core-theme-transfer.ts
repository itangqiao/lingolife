import { themeCoreUnits } from './core-theme-content';
type Draft=[string,string,string,string,string,0|1|2];
type Pair=[string,Draft,Draft];
const pairs:Pair[]=[
 ['course-take',['职业培训','To learn basic accounting, I want to ____.','open a bank account','take a walk','为了学习基础会计，我想参加一门课程。',1],['兴趣学习','My sister hopes to ____ in photography this summer.','take a seat','take a bus','我姐姐希望今年夏天参加摄影课程。',2]],
 ['individual-needs',['教育','A good tutor adapts lessons to students’ ____.','bus routes','daily weather','好的辅导老师会根据学生的个人需求调整课程。',0],['生活服务','The support centre offers help based on each visitor’s ____.','phone calls','opening hours','服务中心根据每位访客的个人需求提供帮助。',2]],
 ['participate-activity',['社区','Residents can ____ the weekend clean-up.','participate on','participate at','居民可以参加周末清洁活动。',1],['教育','Everyone is welcome to ____ the school discussion.','participate at','participate with','欢迎每个人参与学校讨论。',0]],
 ['community-local',['公共服务','The new playground is open to the ____.','bank account','train station','新游乐场向当地社区开放。',1],['购物','Small shops often serve the ____ around them.','application form','phone number','小商店经常服务于周边的当地社区。',2]],
 ['data-personal',['网络安全','Never share unnecessary ____ on an unfamiliar website.','public signs','opening hours','在陌生网站上，切勿分享不必要的个人数据。',0],['医疗服务','The clinic collects ____ when patients register.','bus tickets','public holidays','诊所会在患者登记时收集个人数据。',1]],
 ['process-booking',['旅游','The hotel shortened the ____ from six steps to three.','seating capacity','home address','酒店将预约流程从六个步骤缩短到三个。',2],['公共服务','Clear instructions make the ____ easier for library users.','local economy','individual income','清晰的说明让图书馆用户更容易完成预约流程。',0]],
 ['efficient-system',['职场','The team needs ____ to handle more orders with less time.','a holiday plan','a new address','团队需要一个高效的系统，以更少的时间处理更多订单。',1],['交通','Good planning can help the city build ____ for public transport.','a printed ticket','a local issue','良好的规划可以帮助城市建立高效的公共交通系统。',2]],
 ['access-verb',['教育','Students log in with a password to ____.','access to the service','access on the service','学生使用密码登录以访问该服务。',0],['银行服务','Customers can ____ through the mobile app.','access with the service','access to the service','客户可以通过移动应用使用该服务。',1]],
 ['income-low',['住房政策','Rent subsidies can support households on ____.','a high price','a full-time position','租金补贴可以帮助低收入家庭。',2],['经济新闻','Rising food prices particularly affect people on ____.','a travel plan','a train route','食品价格上涨尤其影响低收入人群。',0]],
 ['economy-local',['旅游研究','Visitor spending makes a contribution to the ____.','booking process','seating capacity','游客消费为地方经济作出贡献。',1],['商业评论','Investment in small businesses may strengthen the ____.','personal data','individual needs','投资小企业可能增强地方经济活力。',2]],
 ['potential-benefits',['研究','Before conducting the trial, the team discussed its ____.','established results','confirmed outcomes','开展试验前，团队讨论了它的潜在收益。',0],['企业管理','The proposal sets out the ____ of flexible working arrangements.','past losses','existing complaints','提案阐述了灵活工作安排的潜在收益。',1]],
 ['evaluate-programme',['教育研究','Researchers will ____ using attendance and learning outcomes.','avoid the feedback','ignore the evidence','研究人员将依据出勤和学习结果评估该项目。',2],['公共政策','The council must ____ before deciding whether to fund it again.','delay the report','discard the evidence','市政委员会必须先评估项目，再决定是否继续资助。',0]],
 ['patient-new',['医疗登记','The receptionist asks each ____ to fill in a form.','bus driver','hotel guest','接待员请每位新患者填写表格。',1],['牙科','The dentist needs a medical history from every ____.','new teacher','new neighbour','牙医需要了解每位新患者的病史。',2]],
 ['range-activities',['旅游','The holiday camp offers ____ for children.','a bank account','a single ticket','度假营地为儿童提供多种活动。',0],['社区','Visitors can choose from ____ at the festival, including music, games and sports.','a home address','a bank account','游客可以在节庆活动中选择多种活动，包括音乐、游戏和体育。',1]],
 ['alternative-option',['出行','Taking a train is ____ flying.','an alternative of','an alternative at','乘火车是乘飞机的一种替代选择。',2],['生活','Borrowing a book is ____ buying one.','an alternative on','an alternative of','借书是买书的一种替代选择。',0]],
 ['issue-common-health',['工作','Back pain is ____ among some office workers.','a full-time position','a range of courses','背部疼痛是一些办公室职员普遍遇到的问题。',1],['生活','Many people in the building complain about noise. It is ____.','a bank account','a new patient','楼内许多人抱怨噪声。这是一个普遍问题。',2]],
 ['involve-residents',['城市规划','The planners want everyone in the neighbourhood to have a voice, so they plan to ____ in the park redesign.','exclude local residents','ignore local residents','规划人员希望社区每个人都能表达意见，因此计划让当地居民参与公园重新设计。',0],['社区服务','The charity wants its services to reflect the community’s needs, so it hopes to ____ in decisions about its services.','ignore local residents','exclude local residents','慈善组织希望服务反映社区需求，因此希望让当地居民参与服务决策。',1]],
 ['distribute-leaflets',['公共宣传','To announce the free event, staff will ____ at the station.','close a road','open accounts','为了宣传免费活动，工作人员将在车站分发传单。',2],['健康宣传','Volunteers ____ containing information about the health centre.','close the park','take a seat','志愿者分发包含健康中心信息的传单。',0]],
 ['influence-choices',['消费','Product reviews can ____.','influence on people’s choices','influence at people’s choices','商品评价可以影响人们的选择。',1],['交通','Ticket prices may ____ about how to travel.','influence to people’s choices','influence at people’s choices','票价可能影响人们对出行方式的选择。',2]],
 ['policy-local',['教育管理','The council has introduced ____ on school transport.','a personal address','a short course','市政委员会出台了关于校车交通的一项地方政策。',0],['公共空间','The park’s opening arrangements follow ____.','a bank account','a shopping list','公园的开放安排遵循一项地方政策。',1]],
 ['climate-change',['环境研究','Long-term shifts in rainfall patterns may be linked to ____.','daily traffic','a single shower','降雨模式的长期变化可能与气候变化有关。',2],['农业','Farmers are adapting their practices to the effects of ____.','a bus timetable','a booking process','农民正在调整生产方式，以适应气候变化的影响。',0]],
 ['sustainable-alternatives',['商业','Manufacturers are investigating ____ to disposable materials.','temporary delays','confirmed losses','制造商正在研究一次性材料的可持续替代方案。',1],['公共政策','The city seeks ____ to high-emission transport systems.','rising costs','daily schedules','城市正在寻找高排放交通系统的可持续替代方案。',2]],
 ['consume-energy',['科技','Data centres ____ to operate and cool their equipment.','distribute leaflets','establish a link','数据中心消耗能源来运行设备并进行冷却。',0],['建筑','Poorly insulated buildings often ____ to maintain indoor temperatures.','evaluate the programme','provide evidence','隔热性能较差的建筑常消耗能源来维持室内温度。',1]],
 ['impact-environment',['商业','The company will assess the ____ of its packaging choices.','individual needs','personal income','公司将评估其包装选择的环境影响。',2],['交通研究','The study compares the ____ of rail and road freight.','bank account','application form','研究比较铁路货运和公路货运的环境影响。',0]]
];
export const themeTransferEntries=pairs.map(([itemId,first,second])=>{
 const item=themeCoreUnits.flatMap(u=>u.items).find(i=>i.id===itemId)!;
 function make(d:Draft){
  const [domain,sentence,wrong1,wrong2,translation,correct]=d;
  const options=[wrong1,wrong2];options.splice(correct,0,item.phrase);
  return {domain,sentence,options:options as [string,string,string],correct,translation,why:item.explanation};
 }
 return {itemId,scenes:[make(first),make(second)] as [ReturnType<typeof make>,ReturnType<typeof make>]};
});
