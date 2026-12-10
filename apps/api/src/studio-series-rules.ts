export type SeriesTask={id:string;ordinal:number;title:string;status:string};
export type SeriesPublication={assetId:string;documentId:string;title:string;createdAt:string;attempts:number};
export function seriesPrompt(title:string,premise:string,topics:readonly string[],index:number,base:string){
 const outline=JSON.stringify(topics);
 const prompt=base+'\n连续阅读课程：'+title+'\n共同人物、背景与情节设定：'+premise+'\n章节纲要（按顺序）：'+outline+'\n当前第 '+(index+1)+' / '+topics.length+' 章。保持人物、地点和事件连续，围绕当前章节推进一个完整场景。'+(index===0?'建立人物目标和背景。':'根据上一章候选延续事件，简短交代必要前情，不重复整篇。')+(index===topics.length-1?'收束本课程主线。':'自然引出后续发展，当前章节的理解题只依赖本章正文。');
 if(prompt.length>3000)throw Error('连续课程创作要求过长，请缩短章节纲要或共同要求');
 return prompt;
}
export function canStartSeriesChapter(tasks:readonly Pick<SeriesTask,'ordinal'|'status'>[],ordinal:number){
 if(!Number.isInteger(ordinal)||ordinal<0)return false;
 const earlier=tasks.filter(t=>t.ordinal<ordinal);
 return earlier.length===ordinal&&new Set(earlier.map(t=>t.ordinal)).size===ordinal&&earlier.every(t=>t.ordinal>=0&&t.status==='succeeded');
}
export function seriesReadingIndex(tasks:readonly SeriesTask[],publications:readonly SeriesPublication[],currentDocumentId:string){
 const chapters=[...tasks].sort((a,b)=>a.ordinal-b.ordinal).map(t=>{
  const versions=publications.filter(p=>p.assetId==='batch-asset:'+t.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.documentId.localeCompare(a.documentId));
  const latest=versions[0]??null;
  const current=versions.find(p=>p.documentId===currentDocumentId);
  return {ordinal:t.ordinal,title:t.title,documentId:latest?.documentId??null,documentTitle:latest?.title??null,current:!!current,versions:versions.length,answered:versions.some(p=>p.attempts>0),latestAnswered:!!latest&&latest.attempts>0};
 });
 return {chapters,published:chapters.filter(c=>c.documentId).length,answered:chapters.filter(c=>c.answered).length};
}
