export type ShelfDocument={id:string;seriesKey?:string|null;chapterIndex?:number|null;completedAt?:string|null};
export function buildReadingShelves<T extends ShelfDocument>(docs:readonly T[]){
 const groups=new Map<string,T[]>();
 for(const item of docs){const key=item.seriesKey?'series:'+item.seriesKey:'doc:'+item.id;const group=groups.get(key)||[];group.push(item);groups.set(key,group)}
 return [...groups.values()].map(items=>{
  const chapters=items.slice().sort((a,b)=>(a.chapterIndex??0)-(b.chapterIndex??0));
  const completed=chapters.filter(c=>!!c.completedAt).length;
  const resume=chapters.find(c=>!c.completedAt)??chapters[chapters.length-1];
  return {item:items[0],chapters,resume,completed};
 });
}
