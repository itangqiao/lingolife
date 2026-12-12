import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readingPassages} from './reading-lab-content';
import {createReadingLabPassageEnvelope} from './reading-lab-publication-contract';
import {parseLabDraftInput} from './studio-reading-lab';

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
 assert.throws(()=>parseLabDraftInput({assetId:'unknown-reading',envelope}),/固定阅读材料不存在/);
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
