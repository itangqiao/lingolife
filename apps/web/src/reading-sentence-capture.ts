export type SentenceCandidate={start:number;end:number;text:string};
type Segment={segment:string;index:number};
type SegmenterConstructor=new(locale:string,options:{granularity:'sentence'})=>{segment:(value:string)=>Iterable<Segment>};
export function isCapturableSentence(value:string){
 return value.length>0&&value.length<=2000&&value===value.trim()&&/[A-Za-z]/.test(value)&&!value.includes('\0')&&(value.match(/\S+\s*|\s+/gu)||[]).length<=180;
}
export function captureCandidates(text:string,from=0,to=text.length){
 const start=Math.min(text.length,Math.max(0,Math.trunc(from))),end=Math.min(text.length,Math.max(start,Math.trunc(to)));
 if(!Number.isFinite(start)||!Number.isFinite(end)||start===end)return {items:[] as SentenceCandidate[],total:0,heuristic:false};
 // Bounded context handles sentences across the reader's fixed-width pages.
 const left=Math.max(0,start-2001),right=Math.min(text.length,end+2001),window=text.slice(left,right);
 const Segmenter=(Intl as unknown as {Segmenter?:SegmenterConstructor}).Segmenter;
 const chunks:Segment[]=Segmenter?[...new Segmenter('en',{granularity:'sentence'}).segment(window)]:[...window.matchAll(/[^.!?\n]+(?:[.!?]+["'”’)]*|(?=\n|$))|[.!?]+/gu)].map(m=>({segment:m[0],index:m.index!}));
 const items:SentenceCandidate[]=[];
 for(const {segment,index} of chunks){
  const rawStart=left+index,rawEnd=rawStart+segment.length;
  // Window-edge segments may have started/ended outside the material supplied to the segmenter.
  if((left>0&&rawStart===left)||(right<text.length&&rawEnd===right))continue;
  const value=segment.trim(),a=rawStart+segment.length-segment.trimStart().length,b=a+value.length;
  if(a>=end||b<=start||!isCapturableSentence(value))continue;
  if(text.slice(a,b)!==value)continue;
  items.push({start:a,end:b,text:value});
 }
 return {items:items.slice(0,150),total:items.length,heuristic:!Segmenter};
}

export function paragraphNumberAt(text:string,offset:number){
 const end=Math.max(0,Math.min(text.length,Math.trunc(offset)));
 return (text.slice(0,end).match(/\r?\n[ \t]*\r?\n+/gu)||[]).length+1;
}
