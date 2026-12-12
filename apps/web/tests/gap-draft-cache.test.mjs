import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeGapDrafts,gapIdentity,upsertGapDraft,validGapDraft} from '../src/features/breadth/model/gap-draft-cache.ts';
const sense={kind:'sense',wordId:'w',expectedText:'record',snapshotId:'dict',sourceLine:'n. 记录',part:'n.',meaning:'记录',example:''};
const chunk={kind:'collocation',wordId:'w',expectedText:'record',snapshotId:'corpus',pos:'NOUN',relation:'verb',partner:'keep',senseId:'s',senseFingerprint:'v1',phrase:'keep a record',meaning:'保存记录'};
test('restore preserves sources and order, ignores unknown fields',()=>{
 const input=[{...sense,extra:'ignore'},chunk];
 assert.deepEqual(decodeGapDrafts(JSON.stringify({version:1,items:input})),[sense,chunk]);
 assert.deepEqual(decodeGapDrafts(null),[]);
});
test('reject corrupt, oversized, duplicate and stale format cache rather than dropping silently',()=>{
 for(const items of [[{...chunk,senseFingerprint:''}],[{...sense,meaning:' '}],[sense,sense],Array(51).fill(sense)])assert.throws(()=>decodeGapDrafts(JSON.stringify({version:1,items})));
 assert.throws(()=>decodeGapDrafts('{"version":2,"items":[]}'));
 assert.equal(validGapDraft({...sense,example:'x'.repeat(4001)}),false);
});
test('distinct senses, source versions and actual phrases remain separate; exact candidate can be updated at limit',()=>{
 const variants=[sense,{...sense,meaning:'唱片'},chunk,{...chunk,phrase:'keep records'},{...chunk,senseFingerprint:'v2'}];
 assert.equal(new Set(variants.map(gapIdentity)).size,5);
 const items=Array.from({length:50},(_,i)=>({...sense,wordId:String(i)}));
 assert.equal(upsertGapDraft(items,{...items[0],example:'example'})[0].example,'example');
 assert.throws(()=>upsertGapDraft(items,sense));
});
