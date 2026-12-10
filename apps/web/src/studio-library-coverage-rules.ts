export type CoverageWord={id:string;text:string;meaning:string;mastery:string};
export type CoverageDocument={assetId:string;documentId:string;paragraphs:string[];vocabulary:{text:string}[]};
export type GeneratedCoverage={targets:unknown;coverage:unknown};
export type WordCoverage={bodyAssets:number;listedAssets:number;generated:boolean;matchable:boolean};
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'");
const key=(s:string)=>norm(s).trim().replace(/\s+/gu,' ');
const parts=(s:string)=>{const p=key(s).split(' ');return p.every(t=>/^[a-z]+(?:['-][a-z]+)*$/.test(t))?p:null};
type Trie={next:Map<string,Trie>;ids:string[]};
const node=():Trie=>({next:new Map(),ids:[]});
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function measureLibraryCoverage(words:readonly CoverageWord[],documents:readonly CoverageDocument[],generated:readonly GeneratedCoverage[]){
 const trie=node(),metrics=new Map<string,WordCoverage>(),byId=new Map(words.map(w=>[w.id,w]));
 for(const word of words){
  const p=parts(word.text);metrics.set(word.id,{bodyAssets:0,listedAssets:0,generated:false,matchable:!!p});
  if(!p)continue;let current=trie;for(const token of p){let next=current.next.get(token);if(!next){next=node();current.next.set(token,next)}current=next}current.ids.push(word.id);
 }
 const bodyByAsset=new Map<string,Set<string>>(),listedByAsset=new Map<string,Set<string>>();
 for(const doc of documents){
  const hits=new Set<string>(),listed=new Set(doc.vocabulary.map(v=>key(v.text)));
  for(const paragraph of doc.paragraphs){
   const text=norm(paragraph),tokens=[...text.matchAll(/[a-z'-]+/g)];
   for(let i=0;i<tokens.length;i++){
    let current:Trie|undefined=trie;
    for(let j=i;j<tokens.length;j++){
     if(j>i&&!/^\s+$/u.test(text.slice(tokens[j-1].index!+tokens[j-1][0].length,tokens[j].index)))break;
     current=current.next.get(tokens[j][0]);if(!current)break;
     for(const id of current.ids)hits.add(id);
    }
   }
  }
  const body=bodyByAsset.get(doc.assetId)||new Set<string>(),explicit=listedByAsset.get(doc.assetId)||new Set<string>();
  for(const id of hits){body.add(id);if(listed.has(key(byId.get(id)!.text)))explicit.add(id)}
  bodyByAsset.set(doc.assetId,body);listedByAsset.set(doc.assetId,explicit);
 }
 for(const ids of bodyByAsset.values())for(const id of ids)metrics.get(id)!.bodyAssets++;
 for(const ids of listedByAsset.values())for(const id of ids)metrics.get(id)!.listedAssets++;
 for(const task of generated){
  if(!Array.isArray(task.targets)||!record(task.coverage)||task.coverage.valid!==true||!Array.isArray(task.coverage.rows))continue;
  const targets=new Set(task.targets.filter(t=>record(t)&&typeof t.id==='string'&&typeof t.text==='string').map(t=>JSON.stringify([t.id,key(t.text as string)])));
  for(const row of task.coverage.rows){
   if(!record(row)||typeof row.id!=='string'||typeof row.text!=='string'||row.listed!==true||typeof row.count!=='number'||row.count<1)continue;
   const word=byId.get(row.id);if(word&&key(word.text)===key(row.text)&&targets.has(JSON.stringify([row.id,key(row.text)]))&&metrics.get(word.id)?.matchable)metrics.get(word.id)!.generated=true;
  }
 }
 return metrics;
}
export function coverageSummary(words:readonly CoverageWord[],metrics:ReadonlyMap<string,WordCoverage>){
 let matchable=0,body=0,listed=0,generated=0,uncovered=0,recognized=0,missingMeaning=0;
 for(const w of words){const m=metrics.get(w.id);if(w.meaning.trim()&&['PASSIVE','LEARNING','ACTIVE'].includes(w.mastery))recognized++;if(!w.meaning.trim())missingMeaning++;if(!m?.matchable)continue;matchable++;if(m.bodyAssets)body++;else uncovered++;if(m.listedAssets)listed++;if(m.generated)generated++}
 return {total:words.length,matchable,unsupported:words.length-matchable,body,listed,generated,uncovered,recognized,missingMeaning,bodyRate:matchable?Math.round(body/matchable*1000)/10:null};
}
export function prioritizeCoverageGaps<T extends CoverageWord>(pool:readonly T[],metrics:ReadonlyMap<string,WordCoverage>){
 const tier=(w:T)=>{const m=metrics.get(w.id);return !m?.matchable?3:m.bodyAssets?2:m.generated?1:0};
 return [...pool].sort((a,b)=>tier(a)-tier(b));
}
export type CoverageSummary=ReturnType<typeof coverageSummary>;
