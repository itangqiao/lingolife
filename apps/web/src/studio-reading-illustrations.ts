export type ReadingIllustration={paragraph:number;src:string;alt:string;caption:string};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function safeIllustrationPath(path:unknown):path is string{
 return typeof path==='string'&&path.length<=300&&path.startsWith('/media/story/')&&!/[\u0000-\u001f\u007f?#%\\]/u.test(path)&&!path.includes('..')&&!path.includes('//')&&!path.split('/').includes('.')&&/\.(?:png|jpe?g|webp|avif)$/i.test(path);
}
export function parseReadingIllustrations(raw:unknown,paragraphCount:number):ReadingIllustration[]{
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>4)throw Error('每篇最多4张配图');
 const slots=new Set<number>();
 return raw.map(v=>{
  if(!record(v)||typeof v.paragraph!=='number'||!Number.isInteger(v.paragraph)||v.paragraph<0||v.paragraph>paragraphCount||slots.has(v.paragraph)||!safeIllustrationPath(v.src)||typeof v.alt!=='string'||!v.alt.trim()||v.alt.trim().length>200||typeof v.caption!=='string'||v.caption.trim().length>300)throw Error('配图位置、图片路径、替代文本或图注无效（每个位置限一张）');
  slots.add(v.paragraph);return {paragraph:v.paragraph,src:v.src,alt:v.alt.trim(),caption:v.caption.trim()};
 }).sort((a,b)=>a.paragraph-b.paragraph);
}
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
export function removeIllustratedParagraph(images:readonly ReadingIllustration[],index:number){
 const paragraph=index+1;
 if(images.some(i=>i.paragraph===paragraph))throw Error('请先移除该段配图');
 return images.map(i=>({...i,paragraph:i.paragraph>paragraph?i.paragraph-1:i.paragraph}));
}
