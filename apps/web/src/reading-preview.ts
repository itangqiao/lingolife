export const MAX_PREVIEW_CHARS=30000;
export type PreviewWord={id:string;text:string;meaning:string;mastery:string};
export type PreviewState='known'|'recorded'|'unassessed';
export type PreviewGap={token:string;start:number;end:number;state:Exclude<PreviewState,'known'>};
export type PreviewPart={text:string;start:number;gap:PreviewGap|null};
export const normalizeToken=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[‘’]/g,"'").replace(/‐|‑/g,'-').trim();
export function analyzeReadingPreview(text:string,words:readonly PreviewWord[]){
 if(text.length>MAX_PREVIEW_CHARS)throw Error('正文超过 30,000 字符，请分段分析。');
 const index=new Map<string,PreviewWord[]>();
 for(const word of words){
  const key=normalizeToken(word.text);
  if(!key)continue;
  const existing=index.get(key);
  if(existing)existing.push(word);else index.set(key,[word]);
 }
 const rows=new Map<string,{token:string;count:number;state:PreviewState;word:PreviewWord|null;context:string}>();
 const counts={known:0,recorded:0,unassessed:0};
 const gaps:PreviewGap[]=[];
 let tokens=0;
 for(const match of text.matchAll(/[A-Za-z]+(?:['‘’‐‑-][A-Za-z]+)*/g)){
  const token=normalizeToken(match[0]);
  const matches=index.get(token)??[];
  const state:PreviewState=!matches.length?'unassessed':matches.every(w=>['PASSIVE','LEARNING','ACTIVE'].includes(w.mastery))?'known':'recorded';
  counts[state]++;tokens++;
  const at=match.index??0;
  if(state!=='known')gaps.push({token,start:at,end:at+match[0].length,state});
  const row=rows.get(token);
  if(row){row.count++;continue}
  const context=text.slice(Math.max(0,at-65),Math.min(text.length,at+match[0].length+65)).replace(/\s+/g,' ').trim();
  rows.set(token,{token,count:1,state,word:matches.length===1?matches[0]:null,context});
 }
 const candidates=[...rows.values()].filter(r=>r.state!=='known').sort((a,b)=>b.count-a.count||a.token.localeCompare(b.token));
 return {tokens,unique:rows.size,counts,candidates,gaps,exactPercent:tokens?Math.round(counts.known*1000/tokens)/10:0};
}
// Use the analyzer's original offsets so displayed highlights and coverage share one tokenization.
export function previewPassage(text:string,gaps:readonly PreviewGap[]):PreviewPart[]{
 const parts:PreviewPart[]=[];
 let cursor=0;
 for(const gap of gaps){
  if(gap.start>cursor)parts.push({text:text.slice(cursor,gap.start),start:cursor,gap:null});
  parts.push({text:text.slice(gap.start,gap.end),start:gap.start,gap});
  cursor=gap.end;
 }
 if(cursor<text.length)parts.push({text:text.slice(cursor),start:cursor,gap:null});
 return parts;
}
export function previewProjection(tokens:number,known:number,selected:readonly {count:number}[]){
 if(tokens<=0)return 0;
 return Math.min(100,Math.round((known+selected.reduce((n,row)=>n+row.count,0))*1000/tokens)/10);
}
