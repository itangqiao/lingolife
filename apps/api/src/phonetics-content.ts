export const phoneticsKinds=['minimal-pair','syllables','stress'] as const;
export type PhoneticsKind=typeof phoneticsKinds[number];
type Question={id:string;kind:PhoneticsKind;word:string;options:string[];answer:number;explanation:string};
const pairs=[
  ['ship','sheep','/ɪ/ 与 /iː/','船；绵羊'],
  ['sit','seat','/ɪ/ 与 /iː/','坐；座位'],
  ['bed','bad','/ɛ/ 与 /æ/','床；坏的'],
  ['fan','van','/f/ 与 /v/','风扇；厢式货车'],
  ['thin','tin','/θ/ 与 /t/','薄的；锡'],
  ['light','right','/l/ 与 /r/','光；正确的'],
  ['fine','vine','/f/ 与 /v/','好的；藤蔓'],
  ['rice','lice','/r/ 与 /l/','米饭；虱子']
] as const;
const syllables=[
  ['book',1],['school',1],['apple',2],['hotel',2],['banana',3],['computer',3],['tomorrow',3],['education',4],['information',4],['animal',3]
] as const;
const stress=[
  ['table',['ta','ble'],1],['about',['a','bout'],2],['begin',['be','gin'],2],
  ['banana',['ba','na','na'],2],['computer',['com','pu','ter'],2],
  ['important',['im','por','tant'],2],['tomorrow',['to','mor','row'],2],
  ['expensive',['ex','pen','sive'],2],['animal',['an','i','mal'],1],
  ['holiday',['hol','i','day'],1],['education',['ed','u','ca','tion'],3],
  ['information',['in','for','ma','tion'],3]
] as const;
export const phoneticsQuestions:Question[]=[
  ...pairs.flatMap(([a,b,contrast,meaning],i)=>[a,b].map((word,index)=>({id:'v1-pair-'+(i+1)+'-'+index,kind:'minimal-pair' as const,word,options:[a,b],answer:index,explanation:a+' / '+b+'：注意 '+contrast+' 的区别。词义：'+meaning+'。'}))),
  ...syllables.map(([word,count],i)=>({id:'v1-syllable-'+(i+1),kind:'syllables' as const,word,options:['1 个','2 个','3 个','4 个'],answer:count-1,explanation:word+' 在本练习的常见读法中有 '+count+' 个音节。按实际发音中的音节核计算。'})),
  ...stress.map(([word,segments,position],i)=>({id:'v1-stress-'+(i+1),kind:'stress' as const,word,options:segments.map((_,j)=>'第 '+(j+1)+' 音节'),answer:position-1,explanation:segments.map((part,j)=>j===position-1?part.toUpperCase():part).join(' · ')+'：主重音在第 '+position+' 音节。这里的拼写分组仅用于辅助记忆。'}))
];
export function publicPhoneticsQuestion(q:Question){return {id:q.id,kind:q.kind,word:q.word,options:q.options}}
export function gradePhonetics(id:string,selected:number){
  const q=phoneticsQuestions.find(item=>item.id===id);
  if(!q||!Number.isInteger(selected)||selected<0||selected>=q.options.length)return null;
  return {question:q,correct:selected===q.answer,answer:q.answer,explanation:q.explanation};
}
