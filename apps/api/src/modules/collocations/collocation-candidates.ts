import { topicUnits } from '../immersion/topic-vocabulary-content';

const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
type Source={id:string;text:string};
type Editorial={phrase:string;meaning:string;label:string;level:string;headword?:string;pos?:string};
export type ChunkCandidate={phrase:string;sourceExampleId:string;sourceText:string;occurrences:number;referenceMeaning?:string;referenceLabel?:string;referenceLevel?:string;kind:'editorial'|'fragment'};
const editorial:Editorial[]=topicUnits.flatMap(unit=>unit.items.map(item=>({phrase:item.phrase,meaning:item.meaning,label:unit.title+' · '+item.id,level:unit.level,headword:item.core?.headword,pos:item.core?.pos})));
const wordPattern=/[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
const weak=new Set(['a','an','the','and','or','but','to','of','in','on','at','for','with','from','as','by','is','am','are','was','were','be','been','being','it','he','she','they','we','i','you','this','that','these','those','my','your','his','her','our','their']);
// Permit short verb/adjective + particle/preposition fragments as candidates only.
const particles=new Set(['about','across','after','against','along','around','at','away','back','before','behind','by','down','for','forward','from','in','into','of','off','on','onto','out','over','through','to','toward','towards','under','up','upon','with','within','without']);
function isParticleFragment(head:string,part:string,words:readonly string[]){
 return /^(?:v|vt|vi|v\.t|v\.i|verb|adj|adjective)$/.test(part)&&words.length>=2&&words.length<=3&&words[0]===head&&words.slice(1).every(word=>particles.has(word));
}
export function suggestChunks(input:{word:string;part:string;sources:readonly Source[];existing:readonly string[]},contains:(context:string,phrase:string)=>boolean,refs:readonly Editorial[]=editorial){
  const head=norm(input.word),part=norm(input.part).replace(/\.$/,'');
  const used=new Set(input.existing.map(norm)),seen=new Set<string>(),results:ChunkCandidate[]=[];
  if(!head)return results;
  const sources=input.sources.slice(0,100);
  const matches=(phrase:string)=>sources.filter(s=>contains(s.text,phrase));
  for(const ref of refs){
    if(!ref.headword||norm(ref.headword)!==head||!ref.pos||norm(ref.pos).replace(/\.$/,'')!==part)continue;
    const key=norm(ref.phrase);
    if(key===head||used.has(key)||seen.has(key)||!contains(ref.phrase,input.word))continue;
    const found=matches(ref.phrase);if(!found.length)continue;
    // Conflicting editorial meanings remain visible only as an unlabelled fragment.
    const meanings=new Set(refs.filter(r=>norm(r.phrase)===key&&norm(r.headword||'')===head&&norm(r.pos||'').replace(/\.$/,'')===part).map(r=>norm(r.meaning)));
    const common={phrase:ref.phrase,sourceExampleId:found[0].id,sourceText:found[0].text,occurrences:new Set(found.map(s=>norm(s.text))).size};
    results.push(meanings.size===1?{...common,kind:'editorial',referenceMeaning:ref.meaning,referenceLabel:ref.label,referenceLevel:ref.level}:{...common,kind:'fragment'});
    seen.add(key);
  }
  // Literal contiguous windows; never cross punctuation or join separated tokens.
  const windows=new Map<string,{phrase:string;source:Source;documents:Set<string>;particle:boolean}>();
  if(/^[a-z]+(?:['’-][a-z]+)*$/u.test(head)){
    for(const source of sources){
      const tokens=[...source.text.matchAll(wordPattern)];
      for(let i=0;i<tokens.length;i++){
        if(norm(tokens[i][0])!==head)continue;
        for(let length=2;length<=4;length++)for(let left=Math.max(0,i-length+1);left<=i&&left+length<=tokens.length;left++){
          const chunk=tokens.slice(left,left+length),first=chunk[0],last=chunk[chunk.length-1];
          const particle=isParticleFragment(head,part,chunk.map(t=>norm(t[0])));
          if((weak.has(norm(first[0]))||weak.has(norm(last[0])))&&!particle)continue;
          const phrase=source.text.slice(first.index!,last.index!+last[0].length);
          if(!chunk.slice(1).every((t,j)=>/^\s+$/u.test(source.text.slice(chunk[j].index!+chunk[j][0].length,t.index!))))continue;
          const key=norm(phrase);
          if(used.has(key)||seen.has(key)||!contains(source.text,phrase))continue;
          const existing=windows.get(key)??{phrase,source,documents:new Set<string>(),particle};
          existing.documents.add(norm(source.text));windows.set(key,existing);
        }
      }
    }
  }
  const fragments=[...windows.values()].filter(w=>w.documents.size>=2).sort((a,b)=>b.documents.size-a.documents.size||Number(b.particle)-Number(a.particle)||a.phrase.split(/\s+/).length-b.phrase.split(/\s+/).length||norm(a.phrase).localeCompare(norm(b.phrase)));
  for(const row of fragments){
    if(results.length>=12)break;
    results.push({phrase:row.phrase,sourceExampleId:row.source.id,sourceText:row.source.text,occurrences:row.documents.size,kind:'fragment'});
  }
  return results.slice(0,12);
}
