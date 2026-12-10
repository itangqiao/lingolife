// Filename-based retrieval: directory affinity is a weak continuity signal, not visual verification.
const stop=new Set('a an the and or of to in on at for with from by is are was were be been it its he she they his her their this that these those as but into after before story media image images chapter scene cover png jpeg jpg webp avif'.split(' '));
function tokens(text:string){
 return new Set(text.normalize('NFKC').replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().match(/[a-z]{2,}|[\p{Script=Han}]+/gu)?.filter(x=>!stop.has(x))??[]);
}
const directory=(path:string)=>path.slice(0,path.lastIndexOf('/'));
export function recommendReadingImages(paths:readonly string[],context:string,title:string,used:readonly string[]){
 const local=tokens(context),heading=tokens(title),occupied=new Set(used),dirs=new Set(used.map(directory));
 return [...new Set(paths)].filter(path=>!occupied.has(path)).flatMap(path=>{
  const words=[...tokens(path)],paragraph=words.filter(w=>local.has(w)),article=words.filter(w=>heading.has(w)&&!local.has(w));
  if(!paragraph.length&&!article.length)return [];
  const continuity=directory(path)!=='/media/story'&&dirs.has(directory(path));
  return [{path,score:paragraph.length*5+article.length*2+(continuity?1:0),paragraph,article,continuity}];
 }).sort((a,b)=>b.score-a.score||(a.path<b.path?-1:a.path>b.path?1:0)).slice(0,6);
}
