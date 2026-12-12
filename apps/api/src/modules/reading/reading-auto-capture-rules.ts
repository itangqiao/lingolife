import {normalizeStoryTerm} from '../story/story-forms';
// Validate the clicked token against the original document, including page edges.
export function clickedReadingToken(text:string,offset:number,pageStart:number,raw:string){
 if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(pageStart)||pageStart<0||offset<pageStart||offset>=text.length||offset>=pageStart+4000||typeof raw!=='string'||raw.length>200)return null;
 const start=Math.max(0,offset-202),end=Math.min(text.length,offset+202);
 const window=text.slice(start,end);
 for(const m of window.matchAll(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)){
  if(start+(m.index??0)!==offset)continue;
  const token=normalizeStoryTerm(m[0]);
  if(token!==normalizeStoryTerm(raw)||token.length>200||offset+m[0].length>pageStart+4000)return null;
  return token;
 }
 return null;
}
