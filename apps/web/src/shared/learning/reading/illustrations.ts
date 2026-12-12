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
