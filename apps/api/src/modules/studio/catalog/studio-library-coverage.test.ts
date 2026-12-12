import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readingPassages} from '../../reading/materials/reading-lab-content';
import {createReadingLabPassageEnvelope} from '../../reading/materials/reading-lab-publication-contract';
import {readLibraryCoverageEvidence} from './studio-library-coverage';
import {prioritizeCoverageGaps} from './studio-library-coverage-rules';

test('published independent Lab snapshots contribute body evidence without inventing listed vocabulary or counting revisions twice',async()=>{
 const id='cms:12345678-1234-4123-8123-123456789abc';
 const passage={...readingPassages[0],id,paragraphs:['Emma studies English after work.']};
 const revised={...passage,title:'Revised fixture'};
 const rows=[passage,revised].map((p,i)=>{
  const candidate=createReadingLabPassageEnvelope(p);
  return {assetId:'lab:'+id,documentId:'doc-'+i,level:p.level,digest:candidate.digest,candidate};
 });
 const corrupt={...rows[0],documentId:'corrupt',digest:'0'.repeat(64)};
 const tx={studioReadingPublication:{findMany:async()=>[...rows,corrupt]},studioBatchTask:{findMany:async()=>[]}};
 const db={$transaction:async(fn:(t:typeof tx)=>unknown)=>fn(tx)} as unknown as Parameters<typeof readLibraryCoverageEvidence>[0];
 const words=[{id:'english',text:'English',meaning:'英语',mastery:'NEW'},{id:'missing',text:'garden',meaning:'花园',mastery:'NEW'}];
 const evidence=await readLibraryCoverageEvidence(db,words);
 assert.equal(evidence.publicationCount,2);
 assert.equal(evidence.assetCount,1);
 assert.equal(evidence.invalidPublications,1);
 assert.deepEqual(evidence.metrics.get('english'),{bodyAssets:1,listedAssets:0,generated:false,matchable:true});
 assert.equal(evidence.metrics.get('missing')?.bodyAssets,0);
 assert.deepEqual(prioritizeCoverageGaps(words,evidence.metrics).map(w=>w.id),['missing','english']);
});

import {performance} from 'node:perf_hooks';
import {coverageScaleFixture} from './studio-library-coverage-fixture';
import {createLibraryCoverageAccumulator,measureLibraryCoverage} from './studio-library-coverage-rules';
test('10k word index accumulates 641 revisions and 320 tasks across 128-row pages',()=>{
 const {words,documents,tasks}=coverageScaleFixture();
 const start=performance.now(),a=createLibraryCoverageAccumulator(words);
 for(let i=0;i<documents.length;i+=128)for(const d of documents.slice(i,i+128))a.addDocument(d);
 for(let i=0;i<tasks.length;i+=128)for(const t of tasks.slice(i,i+128))a.addGenerated(t);
 const {metrics,assetCount}=a.finish(),elapsed=performance.now()-start;
 assert.equal(assetCount,320);
 for(let i=0;i<words.length;i++)assert.deepEqual(metrics.get(words[i].id),{bodyAssets:i<9600?1:0,listedAssets:i<9600?1:0,generated:i>=9600&&i<9920,matchable:true});
 assert.deepEqual(metrics,measureLibraryCoverage(words,[...documents].reverse(),tasks));
 console.log('Coverage 10000 words / 641 revisions / 320 tasks: '+elapsed.toFixed(1)+' ms pure accumulation; all word counts verified');
});
test('pagination preserves old evidence, revision deduplication and same-version listing; errors reject instead of returning partial metrics',async()=>{
 const {words,documents,tasks}=coverageScaleFixture();
 const pubs=documents.map(d=>({assetId:d.assetId,documentId:d.documentId,digest:d.documentId,level:'A2',candidate:{format:1,mode:'reading',level:'A2',title:d.documentId,paragraphs:d.paragraphs,vocabulary:d.vocabulary.length?d.vocabulary.slice(0,20).map(v=>({...v,meaning:'fixture'})):[{text:words[9999].text,meaning:'fixture'}],mainIdea:'Synthetic coverage',questions:[{prompt:'First?',options:['a','b','c'],answer:0,explanation:'fixture'},{prompt:'Second?',options:['a','b','c'],answer:1,explanation:'fixture'}]}}));
 let pubCalls=0,taskCalls=0;
 function page<T>(rows:T[],take:number,skip:number|undefined,cursor:string|undefined,id:(row:T)=>string){const from=cursor?rows.findIndex(r=>id(r)===cursor)+(skip??0):0;return rows.slice(from,from+take)}
 const tx={studioReadingPublication:{findMany:async(q:{take:number;skip?:number;cursor?:{documentId:string}})=>{pubCalls++;assert.equal(q.take,128);return page(pubs,q.take,q.skip,q.cursor?.documentId,r=>r.documentId)}},studioBatchTask:{findMany:async(q:{take:number;skip?:number;cursor?:{id:string}})=>{taskCalls++;assert.equal(q.take,128);return page(tasks,q.take,q.skip,q.cursor?.id,r=>r.id)}}};
 const db={$transaction:async(fn:(t:typeof tx)=>unknown,options:{isolationLevel:string})=>{assert.equal(options.isolationLevel,'RepeatableRead');return fn(tx)}} as unknown as Parameters<typeof readLibraryCoverageEvidence>[0];
 const result=await readLibraryCoverageEvidence(db,words);
 assert.equal(pubCalls,6);assert.equal(taskCalls,3);
 assert.equal(result.publicationCount,641);assert.equal(result.assetCount,320);assert.equal(result.taskCount,320);
 assert.equal(result.invalidPublications,0);assert.equal(result.publicationLimited,false);assert.equal(result.taskLimited,false);
 for(let i=0;i<words.length;i++)assert.deepEqual(result.metrics.get(words[i].id),{bodyAssets:i<9600?1:0,listedAssets:i<9600&&i%30<20?1:0,generated:i>=9600&&i<9920,matchable:true});
 const fail={$transaction:async(fn:(t:typeof tx)=>unknown)=>fn({...tx,studioBatchTask:{findMany:async()=>{throw Error('fixture scan failure')}}})} as unknown as Parameters<typeof readLibraryCoverageEvidence>[0];
 await assert.rejects(()=>readLibraryCoverageEvidence(fail,words),/fixture scan failure/);
});
