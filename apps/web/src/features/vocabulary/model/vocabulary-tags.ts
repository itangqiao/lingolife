import examSources from '../../../../../../packages/contracts/exam-sources.json' with { type: 'json' };
export type VocabularyBank={id:string;name:string;words:{id:string}[]};
const sourceLabels:Record<typeof examSources[number]['id'],string>={
 'liu-2025':'你还在背考研英语单词吗 2025',
 'tang-2025':'词汇的逻辑 2025',
 'red-2025':'红宝书 2025',
 'ielts-core':'7天搞定雅思高频核心词',
 'ielts-reading':'剑桥雅思阅读考点词真经',
 'ielts-duck':'鸭圈雅思核心词 2.0'
};
export type VocabularyTag={key:string;label:string;kind:'exam'|'source'|'group'|'bank';detail:string};
export function bankLabel(name:string){return name.replace(/ \[(?:[a-f0-9]{40}|[a-f0-9]{64})\]$/,'')}
export function examBankInfo(name:string){
  const title=bankLabel(name),candidate=examSources.find(row=>row.title===title);
  // A title can describe the exam, but only the pinned snapshot identifies a source.
  const exam=candidate?.exam==='graduate'?'考研':'雅思';
  const source=candidate&&name===candidate.title+' ['+candidate.sha+']'
    ?{exam,label:sourceLabels[candidate.id]}:undefined;
  const label=source?.label??(candidate?(title===name?'自定义 · ':'未核验 · ')+title:title);
  const group=/^(雅思考研|考研|雅思) · (双侧多源核心|共同词汇|多源共同收录)$/.test(title);
  const declaredTitle=title.replace(/^20\d{2}\s*/, '');
  const declaredExams=[...(/^(?:雅思|IELTS\b)/i.test(declaredTitle)?['雅思']:[]),...(/^(?:考研|雅思考研|雅思\s*[+＋/、]\s*考研)/.test(declaredTitle)?['考研']:[])];
  const exams=candidate?[exam]:group?(title.startsWith('雅思考研')?['雅思','考研']:[title.startsWith('雅思')?'雅思':'考研']):declaredExams;
 return {title,label,source,group,exams};
}
export function buildVocabularyTags(banks:VocabularyBank[]){
 const index=new Map<string,Map<string,VocabularyTag>>();
 for(const bank of banks){
  const {label,source,group,exams}=examBankInfo(bank.name);
  const tag:VocabularyTag={key:'bank:'+bank.id,label,kind:source?'source':group?'group':'bank',detail:bank.name};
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

export type CoverageWord={id:string;mastery:string;meaning:string};
type CoverageCounts={total:number;known:number;fresh:number;active:number;missingMeaning:number;unavailable:number;percent:number|null};
function coverageCounts(ids:ReadonlySet<string>,words:ReadonlyMap<string,CoverageWord>):CoverageCounts{
 const counts:CoverageCounts={total:ids.size,known:0,fresh:0,active:0,missingMeaning:0,unavailable:0,percent:null};
 for(const id of ids){
  const word=words.get(id);
  if(!word||!['NEW','PASSIVE','LEARNING','ACTIVE'].includes(word.mastery)){counts.unavailable++;continue}
  if(word.mastery==='NEW')counts.fresh++;else counts.known++;
  if(word.mastery==='ACTIVE')counts.active++;
  if(!hasMeaning(word))counts.missingMeaning++;
 }
 if(counts.total&&!counts.unavailable)counts.percent=Math.round(counts.known/counts.total*1000)/10;
 return counts;
}
// Membership is the same as the word-list tag filter. Live word records supply mastery;
// duplicate links across source banks never increase the unique-word denominator.
export function examCoverage(banks:VocabularyBank[],words:readonly CoverageWord[]){
 const tags=buildVocabularyTags(banks),live=new Map(words.map(w=>[w.id,w]));
 const ielts=new Set<string>(),graduate=new Set<string>();
 for(const [id,list] of tags){
  if(list.some(t=>t.key==='exam:雅思'))ielts.add(id);
  if(list.some(t=>t.key==='exam:考研'))graduate.add(id);
 }
 const shared=new Set([...ielts].filter(id=>graduate.has(id)));
 const rows=[
  {key:'exam:雅思',label:'雅思',...coverageCounts(ielts,live)},
  {key:'exam:考研',label:'考研',...coverageCounts(graduate,live)},
  {key:'exam:both',label:'雅思 · 考研共同词汇',...coverageCounts(shared,live)},
 ];
 const sources=banks.flatMap(bank=>{
  const info=examBankInfo(bank.name);
  if(!info.exams.length)return [];
  return [{key:'bank:'+bank.id,label:info.label,exams:info.exams,kind:info.source?'source':info.group?'group':'custom',...coverageCounts(new Set(bank.words.map(w=>w.id)),live)}];
 }).sort((a,b)=>a.kind.localeCompare(b.kind)||a.label.localeCompare(b.label,'zh-CN')||a.key.localeCompare(b.key));
 return {rows,sources,combined:coverageCounts(new Set([...ielts,...graduate]),live)};
}
