export type RelatedWord={id:string;text:string;normalized:string;mastery:string;meaning:string;part:string};
type Family={root:string;members:{text:string;normalized:string;meaning:string;part:string;personal:RelatedWord|null}[]};
type Relation={base:string;derived:string;affix:string;evidence:string;other:string;otherWord:RelatedWord|null};
type Semantic={id:string;title:string;kind:string;words:string[]};
type GraphInput={normalized:string;families:Family[];relations:Relation[];semantic:Semantic[]};
export type RelatedState='new'|'uncollected'|'unassessed'|'known';
export type RelatedCandidate={key:string;text:string;meaning:string;part:string;state:RelatedState;personal:RelatedWord|null;sources:string[]};
const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
export function relatedCandidates(graph:GraphInput){
 const rows=new Map<string,RelatedCandidate>(),focus=normalize(graph.normalized);
 function add(text:string,key:string,source:string,personal:RelatedWord|null,observed:boolean,meaning='',part=''){
  key=normalize(key);
  if(!key||key===focus)return;
  const old=rows.get(key);
  const word=personal??old?.personal??null;
  const state:RelatedState=word?(word.mastery==='NEW'?'new':['PASSIVE','LEARNING','ACTIVE'].includes(word.mastery)?'known':'unassessed'):(observed||old?.state==='uncollected'?'uncollected':'unassessed');
  rows.set(key,{key,text:word?.text||old?.text||text,meaning:word?.meaning||old?.meaning||meaning,part:word?.part||old?.part||part,state,personal:word,sources:[...new Set([...(old?.sources??[]),source])]});
 }
 for(const family of graph.families)for(const member of family.members)add(member.text,member.normalized,'词族 · '+family.root,member.personal,true,member.meaning,member.part);
 for(const relation of graph.relations)if(relation.evidence==='accepted')add(relation.other,relation.other,'已确认派生 · '+relation.affix,relation.otherWord,true);
 for(const group of graph.semantic)for(const word of group.words)add(word,word,'教学辨析 · '+group.title,null,false);
 const priority:Record<RelatedState,number>={new:0,uncollected:1,unassessed:2,known:3};
 return [...rows.values()].sort((a,b)=>priority[a.state]-priority[b.state]||b.sources.length-a.sources.length||a.key.localeCompare(b.key));
}
