import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {publishedReadingPassage,allPublishedReadingPassages,latestPublishedReadingPassages,readReadingPassages,resolvePublishedReadingPassage,type ReadingPublicationRow} from './reading-lab-publications';
import {passageDigest} from './reading-lab';

const body='A quiet library can help people study. Emma visits the library after work. She reads a book and writes a short note. The library stays open late on two evenings.';
const candidate=(title:string,lab=true)=>({
 format:1,mode:'reading',level:'A2',title,paragraphs:[body,'The staff keep the room clean. People can book a seat online and study in a quiet place.'],vocabulary:[{text:'library',meaning:'图书馆'}],mainIdea:'A community library supports study.',
 questions:[
  {prompt:'What does Emma do after work?',options:['She studies at the library.','She watches television.','She takes a long trip.'],answer:0,explanation:'The passage says Emma visits the library.',...(lab?{focus:'detail',quote:'Emma visits the library after work.'}:{})},
  {prompt:'What helps people study?',options:['A quiet place','A noisy street','A closed room'],answer:0,explanation:'A quiet place supports study.',...(lab?{focus:'main-idea',quote:'A quiet library can help people study.'}:{})}
 ],
 ...(lab?{lab:{zh:'下班后的图书馆',theme:'生活与社区',source:'LingoLife 原创教学文章 · A2'}}:{})
});
const row=(documentId:string,assetId:string,createdAt:string,raw=candidate(documentId))=>({documentId,assetId,level:'A2',candidate:raw as unknown as ReadingPublicationRow['candidate'],createdAt:new Date(createdAt)});
test('published passages use immutable document and question identities with deterministic digests',()=>{
 const r=row('doc-a','asset-a','2026-12-01T00:00:00Z'),p=publishedReadingPassage(r);
 assert.ok(p);assert.equal(p.id,'doc-a');assert.equal(p.questions[0].id,'doc-a:q1');assert.equal(p.questions[1].id,'doc-a:q2');
 const reordered=JSON.parse(JSON.stringify(r.candidate));
 const reversed=Object.fromEntries(Object.entries(reordered).reverse());
 const p2=publishedReadingPassage({...r,candidate:reversed as ReadingPublicationRow['candidate']});
 assert.ok(p2);assert.equal(passageDigest(p),passageDigest(p2));
});
test('latest publication controls catalog visibility while old lab versions remain resolvable',()=>{
 const v1=row('doc-v1','asset-a','2026-12-01T00:00:00Z'),v2=row('doc-v2','asset-a','2026-12-02T00:00:00Z',{...candidate('v2'),title:'v2'});
 const ordinary=row('doc-v3','asset-a','2026-12-03T00:00:00Z',candidate('v3',false));
 assert.deepEqual(latestPublishedReadingPassages([v1,v2]).map(p=>p.id),['doc-v2']);
 assert.deepEqual(latestPublishedReadingPassages([v1,v2,ordinary]),[]);
 assert.deepEqual(allPublishedReadingPassages([v1,v2,ordinary]).map(p=>p.id),['doc-v2','doc-v1']);
});
test('invalid or incomplete training metadata is excluded from the published training catalog',()=>{
 const noLab=row('doc-normal','asset-normal','2026-12-01T00:00:00Z',candidate('normal',false));
 const badQuote=row('doc-bad','asset-bad','2026-12-01T00:00:00Z',{...candidate('bad'),questions:[{...candidate('bad').questions[0],quote:'This sentence is absent.'},candidate('bad').questions[1]]});
 const wrongOptions=row('doc-options','asset-options','2026-12-01T00:00:00Z',{...candidate('bad'),questions:[{...candidate('bad').questions[0],options:['One','Two']},candidate('bad').questions[1]]});
 assert.equal(publishedReadingPassage(noLab),null);assert.equal(publishedReadingPassage(badQuote),null);assert.equal(publishedReadingPassage(wrongOptions),null);
});
test('database reader returns current and historical published versions and resolves exact document IDs',async()=>{
 const rows=[row('doc-old','asset-a','2026-12-01T00:00:00Z'),row('doc-new','asset-a','2026-12-02T00:00:00Z',{...candidate('new'),title:'new'})];
 const db={studioReadingPublication:{findMany:async()=>rows,findUnique:async({where}:{where:{documentId:string}})=>rows.find(r=>r.documentId===where.documentId)??null}} as never;
 const result=await readReadingPassages(db);
 assert.ok(result.current.some(p=>p.id==='doc-new'));assert.ok(!result.current.some(p=>p.id==='doc-old'));
 assert.ok(result.all.some(p=>p.id==='doc-old'));
 assert.equal((await resolvePublishedReadingPassage(db,'doc-old'))?.title,'doc-old');
 assert.equal(await resolvePublishedReadingPassage(db,'missing'),null);
});
