export const readingBands={A1:[100,180],A2:[180,300],B1:[300,500],B2:[450,700],C1:[600,900],C2:[700,1100]} as const;
export type Level=keyof typeof readingBands;
export type QualityTarget={text:string;count:number};
export type QualityMetric={key:'length'|'paragraphs'|'targets'|'questions';label:string;earned:number;max:number;detail:string};
export type QualityReport={score:number;wordCount:number;sentenceCount:number;averageSentenceWords:number|null;targetRange:readonly [number,number];metrics:QualityMetric[];warnings:string[]};
export type LearnerCounts={total:number;recognized:number;newTokens:number;inferredRecognized:number;inferredNew:number;unassessed:number;unrecorded:number;conflicting:number};
export type FitReport={exactKnownPercent:number|null;exactNewPercent:number|null;uncertainPercent:number|null;status:'no-evidence'|'insufficient'|'preview'|'try-reading';recommendations:string[]};
const normalize=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
const words=(v:string)=>v.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[];
function ratio(part:number,total:number){return total>0?Math.round(1000*part/total)/10:null}
export function readingQuality(level:Level,paragraphs:readonly string[],targets:readonly QualityTarget[],questionCount:number):QualityReport{
 const targetRange=readingBands[level],wordCount=paragraphs.reduce((sum,p)=>sum+words(p).length,0);
 const sentences=paragraphs.flatMap(p=>p.split(/(?<=[.!?])\s+|\n+/u)).filter(p=>words(p).length);
 const sentenceCount=sentences.length,averageSentenceWords=sentenceCount?Math.round(wordCount/sentenceCount*10)/10:null;
 const paragraphKeys=paragraphs.map(normalize).filter(p=>p&&words(p).length>0),unique=new Set(paragraphKeys).size;
 const distinctTargets=new Map<string,QualityTarget>();for(const t of targets){const key=normalize(t.text);if(!distinctTargets.has(key))distinctTargets.set(key,t)}
 const covered=[...distinctTargets.values()].filter(t=>t.count>0).length;
 const rangeRatio=wordCount<targetRange[0]?wordCount/targetRange[0]:wordCount>targetRange[1]?targetRange[1]/wordCount:1;
 const metrics:QualityMetric[]=[
  {key:'length',label:'建议篇幅',max:40,earned:Math.round(40*Math.max(0,rangeRatio)),detail:wordCount+' 词次；建议 '+targetRange.join('–')+' 词次'},
  {key:'paragraphs',label:'正文段落',max:20,earned:Math.round(20*Math.min(1,unique/2)*(paragraphs.length?unique/paragraphs.length:0)),detail:unique+' 个不重复英文段落 / '+paragraphs.length+' 段'},
  {key:'targets',label:'目标词正文覆盖',max:30,earned:targets.length?Math.round(30*covered/targets.length):0,detail:covered+' 项不同目标词出现 / '+targets.length+' 项列出'},
  {key:'questions',label:'理解题数量',max:10,earned:Math.round(10*Math.max(0,Math.min(questionCount/3,1))),detail:questionCount+' 题；建议至少3题'}
 ];
 const warnings:string[]=[];
 if(wordCount<targetRange[0])warnings.push('篇幅低于本产品建议，可扩展场景、论述及衔接。');
 if(wordCount>targetRange[1])warnings.push('篇幅超过本产品建议，检查阅读任务时长。');
 if(unique<paragraphs.length)warnings.push('存在重复或无英文词次的段落。');
 if(distinctTargets.size<targets.length)warnings.push('词汇表含重复目标词。');
 if(covered<distinctTargets.size)warnings.push('部分目标词未以指定词形出现在正文。');
 if(questionCount<3)warnings.push('建议至少3道理解题，覆盖主旨、定位与推断。');
 return {score:metrics.reduce((sum,m)=>sum+m.earned,0),wordCount,sentenceCount,averageSentenceWords,targetRange,metrics,warnings};
}
export function learnerFit(c:LearnerCounts):FitReport{
 const exactKnownPercent=ratio(c.recognized,c.total),exactNewPercent=ratio(c.newTokens,c.total);
 const uncertain=c.inferredRecognized+c.inferredNew+c.unassessed+c.unrecorded+c.conflicting;
 const uncertainPercent=ratio(uncertain,c.total);
 const recommendations:string[]=[];
 if(c.total<=0)return {exactKnownPercent,exactNewPercent,uncertainPercent,status:'no-evidence',recommendations:['正文没有可分析英文词次。']};
 if(c.newTokens/c.total>.05)recommendations.push('明确标记生词超过5%词次，建议先预习重点词或降低负担。');
 if(uncertain/c.total>.1)recommendations.push('超过10%词次缺少精确掌握证据，请优先抽查未收录、未评估及推断词形。');
 if(c.conflicting)recommendations.push('存在冲突的词汇记录，建议核对个人词库。');
 const status=uncertain/c.total>.1?'insufficient':c.newTokens/c.total>.05?'preview':'try-reading';
 if(!recommendations.length)recommendations.push('当前词级记录支持试读，结合实际理解与阅读速度进一步确认难度。');
 return {exactKnownPercent,exactNewPercent,uncertainPercent,status,recommendations};
}
