type Entry={lexemeKey:string;rank:number};
type Word={normalized:string;mastery:string;meaning:string;dueAt:Date|null};
export function frequencyMap(entries:Entry[],words:Word[],now:Date){
 const index=new Map(words.map(w=>[w.normalized,w]));
 const buckets=Array.from({length:10},(_,i)=>({band:i+1,start:i*1000+1,end:(i+1)*1000,total:0,known:0,ready:0,due:0,cooling:0,missingMeaning:0,unrecorded:0,unranked:0}));
 for(const e of entries){
  if(!Number.isInteger(e.rank)||e.rank<1||e.rank>10000)continue;
  const b=buckets[Math.floor((e.rank-1)/1000)],word=index.get(e.lexemeKey);b.total++;
  if(!word)b.unrecorded++;
  else if(word.mastery!=='NEW')b.known++;
  else if(!word.meaning.trim())b.missingMeaning++;
  else if(word.dueAt&&word.dueAt>now)b.cooling++;
  else if(word.dueAt)b.due++;
  else b.ready++;
 }
 for(const b of buckets)b.unranked=1000-b.total;
 const recommended=buckets.find(b=>b.due>0)??buckets.find(b=>b.ready>0)??null;
 const replenish=buckets.find(b=>b.missingMeaning+b.unrecorded>0)??null;
 const replenishment=buckets.filter(b=>b.missingMeaning+b.unrecorded>0).map(b=>{
  const ranked=entries.filter(e=>Number.isInteger(e.rank)&&e.rank>=b.start&&e.rank<=b.end).sort((a,b)=>a.rank-b.rank||a.lexemeKey.localeCompare(b.lexemeKey));
  const absent=ranked.filter(e=>!index.has(e.lexemeKey)),blank=ranked.filter(e=>{const w=index.get(e.lexemeKey);return w?.mastery==='NEW'&&w.meaning===''});
  return {band:b.band,unrecorded:b.unrecorded,missingMeaning:b.missingMeaning,fillable:blank.length,manualEdit:b.missingMeaning-blank.length,unrecordedPreview:absent.slice(0,20),missingPreview:blank.slice(0,20)};
 });
 return {bands:buckets,replenishment,recommendedBand:recommended?.band??null,recommendedReason:recommended?(recommended.due>0?'due':'ready'):null,replenishBand:replenish?.band??null,ranked:buckets.reduce((n,b)=>n+b.total,0),known:buckets.reduce((n,b)=>n+b.known,0)};
}
