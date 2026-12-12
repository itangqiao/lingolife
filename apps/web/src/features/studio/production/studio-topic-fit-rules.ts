export type TopicHint={source:'headword'|'meaning'|'collocation'|'example';cue:string;score:number};
export type ContextWord={id:string;text:string;meaning:string;part:string;example?:string;contexts?:{source:'collocation'|'example';text:string}[]};
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().trim();
const stop=new Set('a an the and or to of in on for with by at is are be how why what when from into about as this that their your our can do does new more'.split(' '));
const words=(s:string)=>new Set((norm(s).match(/[a-z]+(?:['-][a-z]+)*/g)||[]).filter(t=>t.length>=3&&!stop.has(t)));
// Small, explicit bilingual cue groups; never infer membership from spelling or a suffix.
const cues=[
 ['租房 房租 租赁 房东 租客 合同','rent lease landlord tenant housing contract'],
 ['面试 求职 招聘 职业 入职','interview recruitment recruit career job employee'],
 ['团队 协作 沟通 远程','team teamwork collaboration communication remote colleague'],
 ['预算 成本 价格 费用 薪资','budget cost price expense salary wage'],
 ['商业 客户 市场 产品 订阅','business customer client market product subscription'],
 ['交通 通勤 旅行 出行','transport transit commute travel journey passenger'],
 ['科技 技术 数字 人工智能 数据 隐私','technology digital software data privacy computer'],
 ['教育 学习 学校 图书馆 技能','education learning school library skill training'],
 ['环境 节能 能源 污染 浪费','environment energy pollution waste sustainable'],
 ['社区 社会 公共 城市 住房','community society public urban city housing'],
 ['供应链 延迟 物流 库存','supply delivery delay logistics inventory'],
 ['健康 医疗 医院 运动','health medical hospital exercise patient'],
 ['食物 超市 商品 饮食','food grocery supermarket nutrition meal']
].map(([zh,en])=>({zh:zh.split(' '),en:en.split(' ')}));
export function topicCues(topic:string){
 const t=norm(topic),en=words(t),zh=new Set<string>();
 for(const g of cues)if(g.zh.some(c=>t.includes(c))||g.en.some(c=>en.has(c))){for(const c of g.zh)zh.add(c);for(const c of g.en)en.add(c)}
 return {en,zh};
}
export function matchTopic(word:ContextWord,topic:ReturnType<typeof topicCues>):TopicHint|null{
 const sources:{source:TopicHint['source'];text:string;score:number}[]=[{source:'headword',text:word.text,score:4},{source:'meaning',text:word.meaning,score:3},...(word.contexts??[]).map(c=>({...c,score:c.source==='collocation'?2:1})),{source:'example',text:word.example??'',score:1}];
 let best:TopicHint|null=null;
 for(const s of sources){const text=norm(s.text),tokens=words(text);const cue=[...topic.en].find(c=>tokens.has(c))??[...topic.zh].find(c=>text.includes(c));if(cue&&(!best||s.score>best.score))best={source:s.source,cue,score:s.score}}
 return best;
}
export function orderTopicPool<T extends {id:string}>(pool:readonly T[],hints:ReadonlyMap<string,TopicHint>,tiers:ReadonlyMap<string,number>=new Map()){
 return [...pool].sort((a,b)=>(tiers.get(a.id)??0)-(tiers.get(b.id)??0)||(hints.get(b.id)?.score??0)-(hints.get(a.id)?.score??0));
}
