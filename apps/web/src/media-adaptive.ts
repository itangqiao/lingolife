import { mediaIndex, mediaTokens, validMediaTerm } from './media-vocabulary.ts';
export type AdaptiveWord={id:string;text:string;meaning:string;mastery:string;bankIds:string[]};
export type AdaptiveCue={id:string;start:number;end:number;text:string};
export type FitBand='fit'|'review'|'stretch'|'insufficient';
export type FitOptions={minimumCoverage:number;maxChallenge:number;targetBankId:string|null;mediaDuration:number|null};
const recognized=new Set(['PASSIVE','LEARNING','ACTIVE']);
export function assessMediaCues(cues:readonly AdaptiveCue[],words:readonly AdaptiveWord[],options:FitOptions,latest:ReadonlyMap<string,number>){
 const single=new Map<string,AdaptiveWord[]>();
 for(const w of words){
  if(!validMediaTerm(w.text))continue;
  const tokens=mediaTokens(w.text);
  if(tokens.length===1){const list=single.get(tokens[0])||[];list.push(w);single.set(tokens[0],list)}
 }
 // Count each token position once. Multiword entries are separate learning targets,
 // and never convert their constituent unmatched tokens into presumed known words.
 const targets=words.filter(w=>!options.targetBankId||w.bankIds.includes(options.targetBankId));
 const targetById=new Map(targets.map(w=>[w.id,w]));
 const scan=mediaIndex(targets);
 const rows=cues.map((cue,index)=>{
  const tokens=mediaTokens(cue.text),distinctChallenge=new Set<string>();
  let familiar=0,trackedChallenge=0,untracked=0;
  for(const token of tokens){
   const entries=single.get(token);
   if(!entries?.length){untracked++;distinctChallenge.add(token)}
   else if(entries.every(w=>recognized.has(w.mastery)&&!!w.meaning.trim()))familiar++;
   else{trackedChallenge++;distinctChallenge.add(token)}
  }
  const hits=[...scan(cue.text).keys()].map(id=>targetById.get(id)).filter((w):w is AdaptiveWord=>!!w);
  const learningTargets=hits.filter(w=>w.mastery!=='ACTIVE'||!w.meaning.trim());
  const coverage=tokens.length?familiar/tokens.length:0;
  const challengeCount=distinctChallenge.size;
  const playable=options.mediaDuration===null||(Number.isFinite(options.mediaDuration)&&cue.start>=0&&cue.end<=options.mediaDuration&&cue.end>cue.start);
  let band:FitBand='stretch';
  if(tokens.length<5||tokens.length>200||!playable)band='insufficient';
  else if(challengeCount===0)band='review';
  else if(coverage>=options.minimumCoverage&&challengeCount<=options.maxChallenge)band='fit';
  const lastWer=latest.get(cue.id)??null;
  return {id:cue.id,index,start:cue.start,end:cue.end,total:tokens.length,familiar,trackedChallenge,untracked,coverage,challengeCount,band,playable,targetHits:hits.length,learningTargets:learningTargets.length,lastWer};
 });
 const priority:Record<FitBand,number>={fit:0,review:1,stretch:2,insufficient:3};
 return rows.sort((a,b)=>priority[a.band]-priority[b.band]
  ||Number(b.playable)-Number(a.playable)
  ||Number((b.lastWer??0)>0)-Number((a.lastWer??0)>0)
  ||Number(a.lastWer===0)-Number(b.lastWer===0)
  ||b.learningTargets-a.learningTargets
  ||Math.abs(a.challengeCount-1)-Math.abs(b.challengeCount-1)
  ||b.coverage-a.coverage||a.index-b.index);
}
