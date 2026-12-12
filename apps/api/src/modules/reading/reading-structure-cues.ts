import type {MorphToken} from '../../shared/english-morphology';
import {normalizeStoryTerm} from '../story/story-forms';

export const structureKinds=['connector','clause-entry','infinitive','participle','interruption'] as const;
export type StructureKind=typeof structureKinds[number];
type Cue={kind:StructureKind;start:number;end:number;text:string};
type SourceToken={text:string;start:number;end:number};
const connectors=[
 ['even','though'],['even','if'],['as','long','as'],['provided','that'],['so','that'],
 ['although'],['though'],['because'],['unless'],['if'],['whereas'],['while'],['when'],['until'],['before'],['after']
];
const clauseEntries=new Set(['who','whom','whose','which','whether','what']);
const afterThat=new Set(['i','you','he','she','it','we','they','there','the','a','an','this','these','those']);
export function readingStructureCues(text:string,tokens:readonly MorphToken[]){
 const source:SourceToken[]=[...text.matchAll(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)].map(m=>({text:normalizeStoryTerm(m[0]),start:m.index!,end:m.index!+m[0].length}));
 const aligned=source.length===tokens.length&&source.every((s,i)=>s.text===tokens[i].text);
 const hits:Cue[]=[];
 const add=(kind:StructureKind,start:number,end:number)=>{
  if(start>=0&&end>start&&end<=text.length&&!hits.some(c=>c.kind===kind&&c.start===start&&c.end===end))hits.push({kind,start,end,text:text.slice(start,end)});
 };
 const adjacent=(i:number,j:number)=>!!source[i]&&!!source[j]&&/^\s+$/u.test(text.slice(source[i].end,source[j].start));
 const phraseAt=(i:number,words:readonly string[])=>words.every((word,j)=>source[i+j]?.text===word&&(j===0||adjacent(i+j-1,i+j)));
 for(let i=0;i<source.length;i++){
  const s=source[i],next=source[i+1],token=aligned?tokens[i]:undefined,nextToken=aligned?tokens[i+1]:undefined;
  const phrase=connectors.find(p=>phraseAt(i,p));
  // "because of" is a prepositional expression; avoid labeling it as a clause entry.
  if(phrase&&!(s.text==='because'&&next?.text==='of'&&adjacent(i,i+1))){
   add('connector',s.start,source[i+phrase.length-1].end);
   i+=phrase.length-1;continue;
  }
  // A demonstrative "that book" is omitted; even the remaining hits are only entry cues.
  if(clauseEntries.has(s.text)||(s.text==='that'&&next&&adjacent(i,i+1)&&(afterThat.has(next.text)||nextToken?.pos==='verb'||nextToken?.pos==='be-verb'||nextToken?.tags.includes('ProperNoun'))))add('clause-entry',s.start,s.end);
  if(s.text==='to'&&next&&adjacent(i,i+1)&&nextToken&&(nextToken.pos==='verb'||nextToken.pos==='be-verb')&&!nextToken.tags.some(t=>['Gerund','PastTense','Participle','Modal'].includes(t)))add('infinitive',s.start,next.end);
  if(token&&(token.pos==='verb'||token.pos==='be-verb')&&token.tags.some(t=>t==='Gerund'||t==='Participle'))add('participle',s.start,s.end);
 }
 // Show paired punctuation, without asserting that its contents are a syntactic parenthetical.
 for(const m of text.matchAll(/\([^()\r\n]{1,240}\)|—[^—\r\n]{1,240}—/gu))if(/[A-Za-z]/.test(m[0]))add('interruption',m.index!,m.index!+m[0].length);
 const kinds=structureKinds.filter(k=>hits.some(c=>c.kind===k));
 // Reserve room for each type; keep the original offsets rather than fabricating a parse tree.
 const cues=structureKinds.flatMap(k=>hits.filter(c=>c.kind===k).sort((a,b)=>a.start-b.start).slice(0,3)).sort((a,b)=>a.start-b.start||a.end-b.end||a.kind.localeCompare(b.kind));
 return {kinds,total:hits.length,cues,morphologyAligned:aligned,limited:cues.length<hits.length};
}
