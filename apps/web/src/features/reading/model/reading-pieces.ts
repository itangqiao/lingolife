import { parseReadingIllustrations, type ReadingIllustration } from '../../../shared/learning/reading/illustrations.ts';

const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export type ReadingPiece={kind:'text'|'word';text:string;index:number}|{kind:'image';image:ReadingIllustration};
export function readingPieces(content:string,segments:readonly string[],offset:number,candidate:unknown):ReadingPiece[]{
 const plain=()=>segments.map((text,index):ReadingPiece=>({kind:index%2?'word':'text',text,index}));
 if(!record(candidate)||!Array.isArray(candidate.paragraphs)||!candidate.paragraphs.every(p=>typeof p==='string')||candidate.paragraphs.join('\n\n')!==content)return plain();
 let images:ReadingIllustration[];try{images=parseReadingIllustrations(candidate.illustrations,candidate.paragraphs.length)}catch{return plain()}
 if(!images.length)return plain();
 const starts=[0];let position=0;for(const p of candidate.paragraphs){starts.push(position);position+=p.length+2}
 const end=offset+segments.reduce((n,s)=>n+s.length,0);
 const anchors=images.map(image=>({image,at:starts[image.paragraph]})).filter(a=>a.at>=offset&&a.at<end);
 const pieces:ReadingPiece[]=[];let at=offset,k=0;
 for(const [index,text] of segments.entries()){
  const next=at+text.length;
  if(index%2){while(k<anchors.length&&anchors[k].at<=at){pieces.push({kind:'image',image:anchors[k++].image})}pieces.push({kind:'word',text,index});}
  else{let from=at;while(k<anchors.length&&anchors[k].at<=next){const anchor=anchors[k++];const cut=Math.max(from,anchor.at);if(cut>from)pieces.push({kind:'text',text:text.slice(from-at,cut-at),index});pieces.push({kind:'image',image:anchor.image});from=cut}if(from<next)pieces.push({kind:'text',text:text.slice(from-at),index});}
  at=next;
 }
 return pieces;
}
