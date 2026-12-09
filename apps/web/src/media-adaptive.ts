import { mediaIndex, mediaTokens } from './media-vocabulary.ts';
import { formLookup, resolveForm } from './media-forms.ts';
export type AdaptiveWord={id:string;text:string;meaning:string;mastery:string;bankIds:string[];forms?:string[]};
export type AdaptiveCue={id:string;start:number;end:number;text:string};
export type FitBand='fit'|'review'|'stretch'|'insufficient';
export type FitOptions={minimumCoverage:number;maxChallenge:number;targetBankId:string|null;mediaDuration:number|null;includeRecorded?:boolean};
const recognized=new Set(['PASSIVE','LEARNING','ACTIVE']);
export function assessMediaCues(cues:readonly AdaptiveCue[],words:readonly AdaptiveWord[],options:FitOptions,latest:ReadonlyMap<string,number>){
 const lookup=formLookup(words);
 // Count each token position once. Multiword entries are separate learning targets,
 // and never convert their constituent unmatched tokens into presumed known words.
 const targets=words.filter(w=>!options.targetBankId||w.bankIds.includes(options.targetBankId));
 const targetById=new Map(targets.map(w=>[w.id,w]));
 const scan=mediaIndex(targets);
 const rows=cues.map((cue,index)=>{
  const tokens=mediaTokens(cue.text),distinctChallenge=new Set<string>();
  let familiar=0,trackedChallenge=0,untracked=0,recordedFamiliar=0,recordedPositions=0;
  const recordedTargets=new Set<string>();
  for(const token of tokens){
   const resolution=resolveForm(lookup,token);
   const recorded=options.includeRecorded&&resolution.kind==='recorded';
   const entries=resolution.kind==='exact'||recorded?resolution.words:[];
   if(recorded){recordedPositions++;for(const word of entries)if(targetById.has(word.id))recordedTargets.add(word.id)}
   if(!entries.length){untracked++;distinctChallenge.add(token)}
   else if(entries.every(w=>recognized.has(w.mastery)&&!!w.meaning.trim())){familiar++;if(recorded)recordedFamiliar++}
   else{trackedChallenge++;distinctChallenge.add(token)}
  }
  const hits=[...new Set([...scan(cue.text).keys(),...recordedTargets])].map(id=>targetById.get(id)).filter((w):w is AdaptiveWord=>!!w);
  const learningTargets=hits.filter(w=>w.mastery!=='ACTIVE'||!w.meaning.trim());
  const coverage=tokens.length?familiar/tokens.length:0;
  const challengeCount=distinctChallenge.size;
  const playable=options.mediaDuration===null||(Number.isFinite(options.mediaDuration)&&cue.start>=0&&cue.end<=options.mediaDuration&&cue.end>cue.start);
  let band:FitBand='stretch';
  if(tokens.length<5||tokens.length>200||!playable)band='insufficient';
  else if(challengeCount===0)band='review';
  else if(coverage>=options.minimumCoverage&&challengeCount<=options.maxChallenge)band='fit';
  const lastWer=latest.get(cue.id)??null;
  return {id:cue.id,index,start:cue.start,end:cue.end,total:tokens.length,familiar,recordedFamiliar,recordedPositions,trackedChallenge,untracked,coverage,challengeCount,band,playable,targetHits:hits.length,learningTargets:learningTargets.length,lastWer};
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
