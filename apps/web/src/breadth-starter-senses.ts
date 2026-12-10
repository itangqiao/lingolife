// Project-authored starter material; illustrative examples, not dictionary quotations.
// A matching headword/POS is only a review suggestion, not a verified sense match.
export type StarterSense={word:string;part:string;meaning:string;example:string;translation:string};
export const starterSenses:readonly StarterSense[]=[
 {word:'run',part:'v.',meaning:'经营；管理',example:'They run a small café near the station.',translation:'他们在车站附近经营一家小咖啡馆。'},
 {word:'run',part:'v.',meaning:'运行；运转',example:'The machine can run for six hours on one charge.',translation:'这台机器充一次电可以运行六小时。'},
 {word:'run',part:'n.',meaning:'跑步；短距离跑步活动',example:'I went for a run before breakfast.',translation:'早餐前我出去跑了一会儿步。'},
 {word:'set',part:'v.',meaning:'设定；确定',example:'We need to set a clear deadline for the project.',translation:'我们需要为项目设定明确的截止日期。'},
 {word:'set',part:'n.',meaning:'一套；一组',example:'She bought a set of kitchen knives.',translation:'她买了一套厨房用刀。'},
 {word:'point',part:'n.',meaning:'要点；观点',example:'The main point of the article is easy to miss.',translation:'这篇文章的主要观点很容易被忽略。'},
 {word:'point',part:'v.',meaning:'指向',example:'Please point to the correct answer.',translation:'请指出正确答案。'},
 {word:'issue',part:'n.',meaning:'问题；议题',example:'Housing is a major issue for young workers.',translation:'住房是年轻劳动者面临的一个重大问题。'},
 {word:'issue',part:'v.',meaning:'发布；签发',example:'The council will issue a new report next week.',translation:'委员会将在下周发布一份新报告。'},
 {word:'case',part:'n.',meaning:'情况；实例',example:'In this case, the cheaper option makes sense.',translation:'在这种情况下，更便宜的选择是合理的。'},
 {word:'case',part:'n.',meaning:'案件',example:'The court will hear the case on Monday.',translation:'法院将在周一审理此案。'},
 {word:'charge',part:'n.',meaning:'费用',example:'There is an extra charge for delivery.',translation:'送货需要额外收费。'},
 {word:'charge',part:'v.',meaning:'收费',example:'Some banks charge a fee for international transfers.',translation:'有些银行会对国际转账收取手续费。'},
 {word:'charge',part:'v.',meaning:'给……充电',example:'I need to charge my phone before we leave.',translation:'我们出发前我需要给手机充电。'},
 {word:'field',part:'n.',meaning:'领域；专业范围',example:'She wants to work in the field of education.',translation:'她希望在教育领域工作。'},
 {word:'field',part:'n.',meaning:'田地；场地',example:'The children played in a field behind the school.',translation:'孩子们在学校后面的一片空地上玩耍。'},
 {word:'term',part:'n.',meaning:'术语；用语',example:'The term refers to a type of computer network.',translation:'这个术语指的是一种计算机网络。'},
 {word:'term',part:'n.',meaning:'学期',example:'The new term begins in September.',translation:'新学期九月开始。'},
 {word:'matter',part:'n.',meaning:'事情；问题',example:'We discussed the matter during the meeting.',translation:'我们在会议期间讨论了这件事。'},
 {word:'matter',part:'v.',meaning:'要紧；有重要性',example:'Your opinion does matter to us.',translation:'你的意见对我们确实很重要。'},
 {word:'address',part:'v.',meaning:'处理；应对',example:'The new policy aims to address the housing shortage.',translation:'新政策旨在应对住房短缺。'},
 {word:'address',part:'n.',meaning:'地址',example:'Please write your address on the form.',translation:'请在表格上填写你的地址。'},
 {word:'account',part:'n.',meaning:'账户',example:'You can open an account online.',translation:'你可以在网上开设账户。'},
 {word:'account',part:'n.',meaning:'叙述；描述',example:'Her account of the event was very detailed.',translation:'她对这件事的描述非常详细。'},
 {word:'subject',part:'n.',meaning:'主题；话题',example:'The subject of the talk is climate change.',translation:'演讲的主题是气候变化。'},
 {word:'subject',part:'n.',meaning:'学科；科目',example:'History was my favourite subject at school.',translation:'历史是我上学时最喜欢的科目。'},
 {word:'support',part:'v.',meaning:'支持；赞成',example:'Many residents support the new transport plan.',translation:'许多居民支持新的交通方案。'},
 {word:'support',part:'n.',meaning:'帮助；支持',example:'New students often need extra support.',translation:'新生通常需要额外的帮助。'},
 {word:'process',part:'n.',meaning:'过程；流程',example:'The application process takes about two weeks.',translation:'申请流程大约需要两周。'},
 {word:'process',part:'v.',meaning:'处理（数据、申请等）',example:'The system can process thousands of requests per hour.',translation:'该系统每小时可以处理数千个请求。'}
];
export function starterSuggestions(word:string,part:string):StarterSense[]{
 const key=word.trim().toLowerCase(),pos=part.trim().toLowerCase();
 return starterSenses.filter(s=>s.word===key&&s.part===pos);
}
