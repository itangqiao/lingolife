// Match only whole surface tokens; preserve contractions and hyphenated terms.
export function mediaTokens(text:string){
 return text.normalize('NFKC').replace(/[’‘]/gu,"'").toLocaleLowerCase('en-US').match(/[a-z]+(?:['-][a-z]+)*/g)||[];
}
export function validMediaTerm(text:string){
 return text.length<=200&&/^[a-zA-Z]+(?:['’‘-][a-zA-Z]+)*(?:\s+[a-zA-Z]+(?:['’‘-][a-zA-Z]+)*)*$/.test(text.trim())&&mediaTokens(text).length<=8;
}
export function containsMediaTerm(context:string,term:string){
 const words=mediaTokens(context),target=mediaTokens(term);
 return target.length>0&&target.length<=8&&words.some((_,i)=>target.every((token,j)=>words[i+j]===token));
}
type Node={next:Map<string,Node>;ids:string[]};
const node=():Node=>({next:new Map(),ids:[]});
export function mediaIndex(words:readonly {id:string;text:string}[]){
 const root=node();
 for(const word of words){
  if(!validMediaTerm(word.text))continue;
  let current=root;
  for(const token of mediaTokens(word.text)){let child=current.next.get(token);if(!child){child=node();current.next.set(token,child)}current=child}
  if(!current.ids.includes(word.id))current.ids.push(word.id);
 }
 return (context:string)=>{
  const tokens=mediaTokens(context),counts=new Map<string,number>();
  for(let i=0;i<tokens.length;i++){let current=root;for(let j=i;j<tokens.length&&j<i+8;j++){
   const next=current.next.get(tokens[j]);if(!next)break;current=next;
   for(const id of current.ids)counts.set(id,(counts.get(id)||0)+1);
  }}
  return counts;
 };
}
export function mediaCoverage(cues:readonly {text:string}[],words:readonly {id:string;text:string}[]){
 const scan=mediaIndex(words),hits=new Map<string,{occurrences:number;cues:number}>();let matchedCues=0;
 for(const cue of cues){const found=scan(cue.text);if(found.size)matchedCues++;
  for(const [id,occurrences] of found){const value=hits.get(id)||{occurrences:0,cues:0};value.occurrences+=occurrences;value.cues++;hits.set(id,value)}
 }
 return {hits,matchedCues,totalCues:cues.length};
}
