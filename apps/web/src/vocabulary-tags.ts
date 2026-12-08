export type VocabularyBank={id:string;name:string;words:{id:string}[]};
const sourceNames:Record<string,{exam:'雅思'|'考研';label:string}>={
 '2025你还在背考研英语单词吗':{exam:'考研',label:'你还在背考研英语单词吗 2025'},
 '2025考研英语词汇的逻辑':{exam:'考研',label:'词汇的逻辑 2025'},
 '2025考研英语词汇红宝书':{exam:'考研',label:'红宝书 2025'},
 '7天搞定雅思高频核心词':{exam:'雅思',label:'7天搞定雅思高频核心词'},
 '剑桥雅思阅读考点词真经 考点词':{exam:'雅思',label:'剑桥雅思阅读考点词真经'},
 '鸭圈雅思核心词2.0':{exam:'雅思',label:'鸭圈雅思核心词 2.0'}
};
export type VocabularyTag={key:string;label:string;kind:'exam'|'source'|'group'|'bank';detail:string};
export function bankLabel(name:string){return name.replace(/ \[(?:[a-f0-9]{40}|[a-f0-9]{64})\]$/,'')}
export function buildVocabularyTags(banks:VocabularyBank[]){
 const index=new Map<string,Map<string,VocabularyTag>>();
 for(const bank of banks){
  const title=bankLabel(bank.name),source=Object.hasOwn(sourceNames,title)?sourceNames[title]:undefined;
  const group=/^(雅思考研|考研|雅思) · (双侧多源核心|共同词汇|多源共同收录)$/.test(title);
  const declaredTitle=title.replace(/^20\d{2}\s*/, '');
  const declaredExams=[...(/^(?:雅思|IELTS\b)/i.test(declaredTitle)?['雅思']:[]),...(/^(?:考研|雅思考研|雅思\s*[+＋/、]\s*考研)/.test(declaredTitle)?['考研']:[])];
  const exams=source?[source.exam]:group?(title.startsWith('雅思考研')?['雅思','考研']:[title.startsWith('雅思')?'雅思':'考研']):declaredExams;
  const tag:VocabularyTag={key:'bank:'+bank.id,label:source?.label||title,kind:source?'source':group?'group':'bank',detail:bank.name};
  for(const word of bank.words){
   let tags=index.get(word.id);if(!tags){tags=new Map();index.set(word.id,tags)}
   for(const exam of exams)tags.set('exam:'+exam,{key:'exam:'+exam,label:exam,kind:'exam',detail:'依据词库收录关系，非真题频率或义项证据'});
   tags.set(tag.key,tag);
  }
 }
 const order={exam:0,source:1,group:2,bank:3};
 return new Map([...index].map(([id,tags])=>[id,[...tags.values()].sort((a,b)=>order[a.kind]-order[b.kind]||a.label.localeCompare(b.label,'zh-CN'))]));
}

// Rank by known collection membership; do not infer actual exam frequency.
export function collectionPriority(tags:VocabularyTag[]=[]){
 const group=tags.some(t=>t.kind==='group'&&t.label==='雅思考研 · 双侧多源核心');
 const both=tags.some(t=>t.key==='exam:雅思')&&tags.some(t=>t.key==='exam:考研');
 const sourceCount=new Set(tags.filter(t=>t.kind==='source').map(t=>t.label)).size;
 return (group?100:both?50:0)+sourceCount;
}
export function hasMeaning(word:{meaning:string}){return word.meaning.trim().length>0}
