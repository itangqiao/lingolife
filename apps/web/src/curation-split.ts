import type { CurationDraft } from './curation-batch';
const pairs:Record<string,string>={'(':')','（':'）','[':']','【':'】','{':'}','“':'”','「':'」','『':'』'};
const closers=new Set(Object.values(pairs));
export function splitGloss(meaning:string):string[]{
 const stack:string[]=[],segments:string[]=[];
 let current='',quoted=false;
 for(const char of meaning){
  if(char==='"'){quoted=!quoted;current+=char;continue}
  if(!quoted){
   if(pairs[char])stack.push(pairs[char]);
   else if(closers.has(char)){if(stack.pop()!==char)return []}
   else if(!stack.length&&/[;；\r\n]/u.test(char)){if(current.trim())segments.push(current.trim());current='';continue}
  }
  current+=char;
 }
 if(quoted||stack.length)return [];
 if(current.trim())segments.push(current.trim());
 const unique=[...new Set(segments)];
 return unique.length>=2&&unique.length<=12&&unique.every(x=>x.length<=2000)?unique:[];
}
export function stageSplitDrafts(drafts:readonly CurationDraft[],index:number,existing:readonly {part:string;meaning:string}[]){
 const original=drafts[index],part=original?.part.trim();
 if(!original||!part||part.length>100||original.splitParent)return {drafts:[...drafts],added:0};
 const segments=splitGloss(original.meaning);
 const used=new Set([...drafts,...existing].map(d=>JSON.stringify([d.part.trim(),d.meaning.trim()])));
 const additions=segments.filter(meaning=>!used.has(JSON.stringify([part,meaning]))).map(meaning=>({part,meaning,example:'',selected:false}));
 if(!additions.length)return {drafts:[...drafts],added:0};
 return {drafts:[...drafts.map((draft,i)=>i===index?{...draft,selected:false,splitParent:true}:draft),...additions],added:additions.length};
}
