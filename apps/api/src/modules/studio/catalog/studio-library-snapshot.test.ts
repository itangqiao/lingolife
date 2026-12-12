import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSnapshotRequest,assertSnapshotVersion,decodeStudioLibrary} from './studio-library-snapshot';
const library={version:1,sessions:[{id:'s',mode:'cards',level:'B1',provider:'codex',turns:[{role:'user',content:'word'},{role:'assistant',content:'book'}],draft:'',updatedAt:'2026-12-10T00:00:00Z',unexpected:'strip'}],assets:[]};
test('valid backup canonicalizes known fields and preserves original conversation',()=>{
 const result=parseSnapshotRequest({expectedVersion:0,library});
 assert.equal(result.expectedVersion,0);
 assert.equal(decodeStudioLibrary(result.payload).sessions[0].turns[1].content,'book');
 assert.equal(result.payload.includes('unexpected'),false);
});
test('invalid snapshots and stale version checks are rejected',()=>{
 for(const expectedVersion of [-1,1.5,'1',2147483647])assert.throws(()=>parseSnapshotRequest({expectedVersion,library}));
 assert.throws(()=>parseSnapshotRequest({expectedVersion:1,library:{...library,version:2}}));
 assert.throws(()=>parseSnapshotRequest({expectedVersion:1,library:{...library,sessions:[library.sessions[0],library.sessions[0]]}}));
 assert.doesNotThrow(()=>assertSnapshotVersion(2,2));assert.throws(()=>assertSnapshotVersion(1,2));
});
