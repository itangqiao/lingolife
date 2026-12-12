export type EnglishLocale='en-US'|'en-GB';
export type VoiceInfo={lang:string;name:string;localService:boolean};
export function preferredVoice<T extends VoiceInfo>(voices:readonly T[],locale:EnglishLocale):T|undefined{
  const exact=voices.filter(v=>v.lang.replace(/_/g,'-').toLowerCase()===locale.toLowerCase());
  return exact.find(v=>v.localService)||exact[0];
}
export function normalizeListeningAnswer(value:string){
  return value.trim().replace(/\s+/gu,' ').replace(/[’‘]/g,"'").toLocaleLowerCase('en-US');
}
export function eligibleListeningTargets<T extends {text:string}>(pool:readonly T[]){
  const unique=new Set(pool.map(item=>normalizeListeningAnswer(item.text)).filter(Boolean));
  const initials=new Map<string,number>();
  for(const key of unique)initials.set(key[0],(initials.get(key[0])||0)+1);
  return pool.filter(item=>{const key=normalizeListeningAnswer(item.text);return !!key&&unique.size-(initials.get(key[0])||0)>=2});
}
export function listeningChoices<T extends {text:string}>(target:T,pool:readonly T[],random=Math.random){
  const key=normalizeListeningAnswer(target.text);
  if(!key)return [];
  const unique=new Map<string,string>();
  for(const item of pool){
    const normalized=normalizeListeningAnswer(item.text);
    if(normalized&&normalized!==key&&!unique.has(normalized))unique.set(normalized,item.text);
  }
  // Prefer visibly distinct word forms for introductory listening recognition.
  // Spelling alone cannot establish that options are phonologically distinct.
  const distinct=[...unique.entries()].filter(([normalized])=>normalized[0]!==key[0]);
  const shuffle=<V>(items:V[])=>{for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}return items};
  const options=shuffle(distinct).slice(0,3).map(([,text])=>text);
  return options.length>=2?shuffle([target.text,...options]):[];
}
