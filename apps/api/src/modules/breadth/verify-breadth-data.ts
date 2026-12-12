import { readFileSync,statSync } from 'node:fs';
import { planOancBanks } from '../vocabulary/imports/oanc-frequency-import';
import { planSpoken } from '../vocabulary/imports/oanc-spoken-import';
import { planCollocations } from '../collocations/oanc-collocation-import';
import { selectDictionaryEntries,fillCandidates } from '../vocabulary/imports/ecdict-import';
import { createHash } from 'node:crypto';
export function prepareBreadthFiles(written:Buffer,spoken:Buffer,collocations:Buffer,dictionary:Buffer,existing:readonly string[]=[]){
 if(dictionary.length>256*1024*1024)throw Error('Dictionary CSV exceeds 256 MiB');
 const w=planOancBanks(written),s=planSpoken(spoken),c=planCollocations(collocations);
 const frequencyTargets=new Set([...w.ranked,...s.ranked].map(r=>r.lexemeKey));
 const targets=new Set([...frequencyTargets,...existing]);
 const d=selectDictionaryEntries(new TextDecoder('utf-8',{fatal:true}).decode(dictionary),targets);
 const meanings=new Set(d.entries.filter(e=>e.translation.trim()).map(e=>e.normalized));
 const fillable=new Set(d.entries.filter(e=>fillCandidates(e).meaning).map(e=>e.normalized));
 const dictionarySha256=createHash('sha256').update(dictionary).digest('hex');
 const summary={written:{snapshot:w.snapshot,ranked:w.ranked.length,withChinese:w.ranked.filter(r=>meanings.has(r.lexemeKey)).length,fillableChinese:w.ranked.filter(r=>fillable.has(r.lexemeKey)).length},spoken:{snapshot:s.snapshot,ranked:s.ranked.length,withChinese:s.ranked.filter(r=>meanings.has(r.lexemeKey)).length,fillableChinese:s.ranked.filter(r=>fillable.has(r.lexemeKey)).length},collocations:c.snapshot,dictionary:{sourceSha256:dictionarySha256,sourceRows:d.sourceRows,matched:d.entries.length,ambiguous:d.ambiguous,targetCount:targets.size,withChinese:meanings.size,fillableChinese:fillable.size}};
 return {written:w,spoken:s,collocations:c,dictionary:d.entries,dictionarySha256,summary};
}
export function verifyBreadthFiles(written:Buffer,spoken:Buffer,collocations:Buffer,dictionary:Buffer){
 return prepareBreadthFiles(written,spoken,collocations,dictionary).summary;
}
export function readBreadthFiles(paths:readonly string[]){
 if(paths.length!==4)throw Error('Expected four source files');
 const bytes=paths.map((path,i)=>{
  const stat=statSync(path);if(!stat.isFile()||stat.size>(i===3?256:16)*1024*1024)throw Error('Invalid or oversized file: '+path);
  return readFileSync(path);
 });
 return bytes as [Buffer,Buffer,Buffer,Buffer];
}
if(require.main===module){
 try{
  const args=process.argv.slice(2);if(args.length!==4)throw Error('Usage: verify-breadth-data <written.csv> <spoken.csv> <collocations.json> <ecdict.csv>');
  const [w,s,c,d]=readBreadthFiles(args);
  console.log(JSON.stringify(verifyBreadthFiles(w,s,c,d),null,2));
 }catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1}
}
