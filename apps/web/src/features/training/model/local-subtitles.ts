export type SubtitleCue={id:string;start:number;end:number;text:string};
export const MAX_SUBTITLE_BYTES=2*1024*1024,MAX_CUES=20000;
export function parseTimestamp(value:string):number|null{
 const m=/^(?:(\d{1,3}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(value);
 if(!m)return null;
 return Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3])+Number(m[4])/1000;
}
function cleanText(lines:string[]){
 return lines.join('\n')
  .replace(/<\d{2}:\d{2}(?::\d{2})?\.\d{3}>/g,'')
  .replace(/<\/?(?:b|i|u|c|v|lang|ruby|rt)(?:[.\s][^<>]*)?>/gi,'')
  .replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g,(_,entity:string)=>({amp:'&',lt:'<',gt:'>',nbsp:' ',lrm:'',rlm:''} as Record<string,string>)[entity])
  .trim();
}
export function parseSubtitles(raw:string){
 const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(text.length>MAX_SUBTITLE_BYTES)throw Error('字幕文本超过 2 MiB 限制。');
 const vtt=/^WEBVTT(?:[ \t].*)?(?:\n|$)/.test(text);
 const blocks=text.split(/\n[ \t]*\n+/);
 const cues:SubtitleCue[]=[];let skipped=0;
 for(let i=0;i<blocks.length;i++){
  const lines=blocks[i].split('\n');
  if(vtt&&i===0&&/^WEBVTT(?:[ \t]|$)/.test(lines[0]))continue;
  if(vtt&&/^(?:NOTE(?:[ \t]|$)|STYLE$|REGION$)/.test(lines[0]))continue;
  const at=lines.findIndex(line=>line.includes('-->'));
  if(at<0||at>1){skipped++;continue}
  const match=/^\s*(\S+)\s+-->\s+(\S+)(?:\s+.*)?$/.exec(lines[at]);
  if(!match){skipped++;continue}
  const start=parseTimestamp(match[1]),end=parseTimestamp(match[2]),body=cleanText(lines.slice(at+1));
  if(start===null||end===null||end<=start||!body||body.length>4000){skipped++;continue}
  cues.push({id:'cue-'+(i+1),start,end,text:body});
  if(cues.length>MAX_CUES)throw Error('字幕超过 20,000 个有效片段，请分段导入。');
 }
 if(!cues.length)throw Error('没有有效字幕片段，请使用 UTF-8 编码的 SRT 或 WebVTT。');
 cues.sort((a,b)=>a.start-b.start||a.end-b.end);
 return {format:vtt?'VTT' as const:'SRT' as const,cues,skipped};
}
export function cueAt(cues:readonly SubtitleCue[],time:number){
 // Prefer the latest starting active cue, including overlapping subtitles.
 let lo=0,hi=cues.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(cues[mid].start<=time)lo=mid+1;else hi=mid}
 for(let i=lo-1;i>=0;i--)if(cues[i].end>time)return cues[i];
 return undefined;
}
export function playableCue(cue:SubtitleCue,duration:number){
 if(!Number.isFinite(duration)||duration<=0||cue.start>=duration)return null;
 const end=Math.min(cue.end,duration);
 return end>cue.start?{start:cue.start,end}:null;
}
export function formatMediaTime(seconds:number){
 if(!Number.isFinite(seconds)||seconds<0)return '—';
 const total=Math.floor(seconds),h=Math.floor(total/3600),m=Math.floor(total/60)%60,s=total%60;
 return (h?String(h)+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
