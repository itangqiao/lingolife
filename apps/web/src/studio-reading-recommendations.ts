// Filename and curated metadata retrieval: directory affinity is a weak continuity signal, not visual verification.
const stop=new Set('a an the and or of to in on at for with from by is are was were be been it its he she they his her their this that these those as but into after before story media image images chapter scene cover png jpeg jpg webp avif'.split(' '));
function tokens(text:string){
 return new Set(text.normalize('NFKC').replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().match(/[a-z]{2,}|[\p{Script=Han}]+/gu)?.filter(x=>!stop.has(x))??[]);
}
const directory=(path:string)=>path.slice(0,path.lastIndexOf('/'));
export function recommendReadingImages(paths:readonly string[],context:string,title:string,used:readonly string[],metadata:ReadonlyMap<string,{tags?:readonly string[];note?:string}>=new Map()){
 const local=tokens(context),heading=tokens(title),occupied=new Set(used),dirs=new Set(used.map(directory));
 return [...new Set(paths)].filter(path=>!occupied.has(path)).flatMap(path=>{
  const words=[...tokens(path)],paragraph=words.filter(w=>local.has(w)),article=words.filter(w=>heading.has(w)&&!local.has(w));
  const m=metadata.get(path),tagWords=[...tokens((m?.tags??[]).join(' '))],noteWords=[...tokens(m?.note??'')];
  const matchedTags=tagWords.filter(w=>local.has(w)||heading.has(w)),matchedNote=noteWords.filter(w=>local.has(w)||heading.has(w));
  if(!paragraph.length&&!article.length&&!matchedTags.length&&!matchedNote.length)return [];
  const continuity=directory(path)!=='/media/story'&&dirs.has(directory(path));
  const tagged=new Set(matchedTags),seen=new Set([...paragraph,...article,...matchedTags]);
  return [{path,score:paragraph.filter(w=>!tagged.has(w)).length*5+article.filter(w=>!tagged.has(w)).length*2+matchedTags.reduce((n,w)=>n+(local.has(w)?6:3),0)+Math.min(3,matchedNote.filter(w=>!seen.has(w)).length)+(continuity?1:0),paragraph,article,matchedTags,matchedNote,continuity}];
 }).sort((a,b)=>b.score-a.score||(a.path<b.path?-1:a.path>b.path?1:0)).slice(0,6);
}

export type ReadingImageSuggestion=ReturnType<typeof recommendReadingImages>[number]&{slot:number};
export function planReadingImages(paths:readonly string[],paragraphs:readonly string[],title:string,existing:readonly {paragraph:number;src:string}[],metadata:ReadonlyMap<string,{tags?:readonly string[];note?:string}>=new Map()):ReadingImageSuggestion[]{
 const used=existing.map(x=>x.src),occupied=new Set(existing.map(x=>x.paragraph));
 const remaining=Math.max(0,4-existing.length),result:ReadingImageSuggestion[]=[];
 // Reserve paragraph-specific matches first; the cover uses the title only.
 const slots=Array.from({length:paragraphs.length+1},(_,i)=>i).filter(i=>!occupied.has(i));
 while(result.length<remaining){
  const candidates=slots.filter(slot=>!result.some(x=>x.slot===slot)).flatMap(slot=>{
   const context=slot===0?'':paragraphs[slot-1]??'';
   const best=recommendReadingImages(paths,context,slot===0?title:'',used,metadata)[0];
   return best?[{...best,slot}]:[];
  }).sort((a,b)=>b.score-a.score||a.slot-b.slot);
  const best=candidates[0];if(!best)break;
  result.push(best);used.push(best.path);
 }
 return result.sort((a,b)=>a.slot-b.slot);
}
