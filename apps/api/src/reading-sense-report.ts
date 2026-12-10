export const readingRecognitionLimit=1000;
type Sense={id:string;fingerprint:string;part:string;meaning:string;mastery:string;word:{text:string;normalized:string}};
type Evidence={id:string;senseId:string;senseFingerprint:string;term:string;part:string;meaning:string;bodyHash:string;passageId:string;paragraph:number;context:string;result:string;createdAt:Date};
const eligibleMastery=new Set(['PASSIVE','LEARNING','ACTIVE']);
export function readingRecognitionEligible(sense:Sense){return eligibleMastery.has(sense.mastery)&&!!sense.meaning.trim()}
export function summarizeReadingSenseRecognition(senses:readonly Sense[],records:readonly Evidence[]){
 const eligible=senses.filter(readingRecognitionEligible),byId=new Map(eligible.map(s=>[s.id,s]));
 const recent=[...records].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||b.id.localeCompare(a.id)).slice(0,readingRecognitionLimit);
 const grouped=new Map<string,Map<string,{first:Evidence;last:Evidence;count:number}>>();let accepted=0;
 for(const row of recent){
  const sense=byId.get(row.senseId);
  if(!sense||sense.fingerprint!==row.senseFingerprint||sense.word.normalized!==row.term||sense.part!==row.part||sense.meaning!==row.meaning||!['recognized','reinforce'].includes(row.result)||!Number.isFinite(row.createdAt.getTime())||!/^[0-9a-f]{64}$/.test(row.bodyHash))continue;
  const bodies=grouped.get(sense.id)??new Map<string,{first:Evidence;last:Evidence;count:number}>();
  const existing=bodies.get(row.bodyHash);
  if(existing){existing.first=row;existing.count++}else bodies.set(row.bodyHash,{first:row,last:row,count:1});
  grouped.set(sense.id,bodies);accepted++;
 }
 const items=[...grouped].map(([senseId,bodies])=>{
  const sense=byId.get(senseId)!,samples=[...bodies.values()];
  const firstRecognized=samples.filter(s=>s.first.result==='recognized').length;
  const latestReinforce=samples.filter(s=>s.last.result==='reinforce').length;
  return {senseId,text:sense.word.text,part:sense.part,meaning:sense.meaning,bodies:samples.length,records:samples.reduce((n,s)=>n+s.count,0),firstRecognized,latestReinforce,lastAt:samples[0].last.createdAt.toISOString(),contexts:samples.slice(0,3).map(s=>({passageId:s.last.passageId,paragraph:s.last.paragraph,context:s.last.context,first:s.first.result,latest:s.last.result,records:s.count,lastAt:s.last.createdAt.toISOString()}))};
 }).sort((a,b)=>Number(b.latestReinforce>0)-Number(a.latestReinforce>0)||b.latestReinforce-a.latestReinforce||b.lastAt.localeCompare(a.lastAt)||a.senseId.localeCompare(b.senseId));
 return {summary:{eligible:eligible.length,observed:items.length,multiBody:items.filter(i=>i.bodies>=2).length,multiFirstRecognized:items.filter(i=>i.firstRecognized>=2).length,needsReinforcement:items.filter(i=>i.latestReinforce>0).length,senseBodyPairs:items.reduce((n,i)=>n+i.bodies,0),accepted,scanned:recent.length,limited:records.length>readingRecognitionLimit},items:items.slice(0,15)};
}
