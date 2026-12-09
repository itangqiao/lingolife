import { readFileSync,statSync } from 'node:fs';
import { planOancBanks } from './oanc-frequency-import';
import { planSpoken } from './oanc-spoken-import';
import { planCollocations } from './oanc-collocation-import';
import { selectDictionaryEntries } from './ecdict-import';
export function verifyBreadthFiles(written:Buffer,spoken:Buffer,collocations:Buffer,dictionary:Buffer){
 const w=planOancBanks(written),s=planSpoken(spoken),c=planCollocations(collocations);
 const targets=new Set([...w.ranked,...s.ranked].map(r=>r.lexemeKey));
 const d=selectDictionaryEntries(new TextDecoder('utf-8',{fatal:true}).decode(dictionary),targets);
 const meanings=new Set(d.entries.filter(e=>e.translation.trim()).map(e=>e.normalized));
 return {written:{snapshot:w.snapshot,ranked:w.ranked.length,withChinese:w.ranked.filter(r=>meanings.has(r.lexemeKey)).length},spoken:{snapshot:s.snapshot,ranked:s.ranked.length,withChinese:s.ranked.filter(r=>meanings.has(r.lexemeKey)).length},collocations:c.snapshot,dictionary:{sourceRows:d.sourceRows,matched:d.entries.length,ambiguous:d.ambiguous,targetCount:targets.size,withChinese:meanings.size}};
}
if(require.main===module){
 try{
  const args=process.argv.slice(2);if(args.length!==4)throw Error('Usage: verify-breadth-data <written.csv> <spoken.csv> <collocations.json> <ecdict.csv>');
  for(const [i,path] of args.entries())if(statSync(path).size>(i===3?256:16)*1024*1024)throw Error('File too large: '+path);
  const [w,s,c,d]=args.map(x=>readFileSync(x));
  console.log(JSON.stringify(verifyBreadthFiles(w,s,c,d),null,2));
 }catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1}
}
