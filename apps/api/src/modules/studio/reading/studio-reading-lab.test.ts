import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readingPassages} from '../../reading/materials/reading-lab-content';
import {createReadingLabPassageEnvelope} from '../../reading/materials/reading-lab-publication-contract';
import {listReadingLabSources,parseLabDraftInput,readReadingLabSource} from './studio-reading-lab';

test('Reading Lab draft accepts only a known stable source identity',()=>{
 const passage=readingPassages[0];
 const envelope=createReadingLabPassageEnvelope(passage);
 const parsed=parseLabDraftInput({assetId:passage.id,envelope});
 assert.equal(parsed.assetId,passage.id);
 assert.equal(parsed.passage.id,passage.id);
 assert.equal(parsed.envelope.digest,envelope.digest);
});

test('Reading Lab draft rejects a mismatched identity and unknown source',()=>{
 const passage=readingPassages[0];
 const envelope=createReadingLabPassageEnvelope(passage);
 assert.throws(()=>parseLabDraftInput({assetId:'unknown-reading',envelope}),/阅读材料 ID 不属于固定教材或独立教材命名空间/);
 assert.throws(()=>parseLabDraftInput({assetId:readingPassages[1].id,envelope}),/身份与原始目录不匹配/);
});

test('Reading Lab draft rejects invalid optimistic version and malformed envelope',()=>{
 const passage=readingPassages[0];
 const envelope=createReadingLabPassageEnvelope(passage);
 assert.throws(()=>parseLabDraftInput({assetId:passage.id,envelope,expectedVersion:0}),/草稿版本无效/);
 assert.throws(()=>parseLabDraftInput({assetId:passage.id,envelope:{...envelope,digest:'0'.repeat(64)}}),/digest mismatch/);
});

test('all static Reading Lab items fit the persistent publication envelope limit',()=>{
 for(const passage of readingPassages){
  const envelope=createReadingLabPassageEnvelope(passage);
  assert.ok(envelope.passageJson.length<=1_000_000,passage.id);
  assert.equal(JSON.parse(envelope.passageJson).id,passage.id);
 }
});

test('Reading Lab CMS source directory reports history and publication metadata only',async()=>{
 const passage=readingPassages[0],envelope=createReadingLabPassageEnvelope(passage);
 const db={
  readingLabSession:{groupBy:async()=>[{passageId:passage.id,passageDigest:'legacy',level:passage.level,_count:{_all:4}}]},
  studioReadingPublication:{findMany:async()=>[{assetId:'lab:'+passage.id,digest:envelope.digest,level:passage.level,candidate:envelope,createdAt:new Date(),documentId:'published'}]},
  readingDocument:{findMany:async()=>[]}
 } as unknown as Parameters<typeof listReadingLabSources>[0];
 const result=await listReadingLabSources(db);
 const item=result.items.find(x=>x.id===passage.id)!;
 assert.equal(item.historySessions,4);
 assert.equal(item.publishedVersions,1);
 assert.equal(item.draftId,null);
 assert.equal('answers' in item,false);
});

test('Reading Lab CMS source detail returns a digest-checked current envelope',async()=>{
 const passage=readingPassages[0];
 const db={studioReadingPublication:{findMany:async()=>[]}} as unknown as Parameters<typeof readReadingLabSource>[0];
 const result=await readReadingLabSource(db,passage.id);
 assert.equal(result.assetId,passage.id);
 assert.equal(result.envelope.digest,createReadingLabPassageEnvelope(passage).digest);
 assert.equal(JSON.parse(result.envelope.passageJson).id,passage.id);
});
