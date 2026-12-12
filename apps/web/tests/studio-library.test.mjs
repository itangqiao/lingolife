import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyStudioLibrary,decodeStudioLibrary,encodeStudioLibrary,upsertStudioSession,upsertStudioAsset,filterStudioLibrary,sessionContentKey,studioSessionTitle} from '../src/features/studio/catalog/model/studio-library.ts';
const session={id:'s',mode:'cards',level:'B1',provider:'codex',turns:[{role:'user',content:'  职场词汇  '},{role:'assistant',content:'book\tn.\t书'}],draft:'下一轮',updatedAt:'2026-12-10T00:00:00Z'};
const asset={id:'a',sessionId:'s',turnIndex:1,mode:'cards',level:'B1',title:'职场词卡',content:'book\tn.\t书',updatedAt:'2026-12-10T00:00:01Z'};
test('session roundtrip, update by identity and preserve unsent instruction',()=>{
 const lib=upsertStudioSession(emptyStudioLibrary(),session);
 const next=upsertStudioSession(lib,{...session,draft:'更新',updatedAt:'2026-12-10T00:00:02Z'},sessionContentKey(session));
 assert.equal(next.sessions.length,1);
 assert.equal(decodeStudioLibrary(encodeStudioLibrary(next)).sessions[0].draft,'更新');
 assert.equal(lib.sessions[0].draft,'下一轮');
 assert.equal(studioSessionTitle(session),'职场词汇');
 assert.notEqual(sessionContentKey(session),sessionContentKey(next.sessions[0]));
});
test('editing asset preserves original conversation and prevents duplicate origin',()=>{
 const lib=upsertStudioAsset(upsertStudioSession(emptyStudioLibrary(),session),asset);
 const edited=upsertStudioAsset(lib,{...asset,title:'修正版',content:'book\tv.\t预订'});
 assert.equal(edited.assets[0].content,'book\tv.\t预订');
 assert.equal(edited.sessions[0].turns[1].content,asset.content);
 assert.throws(()=>upsertStudioAsset(lib,{...asset,id:'duplicate'}));
 assert.throws(()=>upsertStudioAsset(lib,{...asset,turnIndex:3}));
 assert.deepEqual(decodeStudioLibrary(encodeStudioLibrary(edited)),edited);
});
test('search title, body and session; filter mode and level independently',()=>{
 const lib=upsertStudioAsset(upsertStudioSession(emptyStudioLibrary(),session),asset);
 assert.equal(filterStudioLibrary(lib,'BOOK','cards','B1').assets.length,1);
 assert.equal(filterStudioLibrary(lib,'职场','all','B1').sessions.length,1);
 assert.equal(filterStudioLibrary(lib,'','reading','all').assets.length,0);
 assert.equal(filterStudioLibrary(lib,'','all','C1').sessions.length,0);
});
test('reject corrupt or oversized library and preserve source identity',()=>{
 assert.throws(()=>decodeStudioLibrary('{"version":2,"sessions":[],"assets":[]}'));
 assert.throws(()=>upsertStudioSession(emptyStudioLibrary(),{...session,turns:[session.turns[0]]}));
 assert.throws(()=>upsertStudioAsset(emptyStudioLibrary(),{...asset,content:'x'.repeat(12001)}));
 const lib={...emptyStudioLibrary(),sessions:Array.from({length:50},(_,i)=>({...session,id:'s'+i}))};
 assert.throws(()=>upsertStudioSession(lib,{...session,id:'new'}));
 assert.throws(()=>decodeStudioLibrary(JSON.stringify({...lib,sessions:[session,session]})));
});

import {mergeStudioLibraries} from '../src/features/studio/catalog/model/studio-library.ts';
test('backup merge preserves distinct identities and rejects divergent snapshots',()=>{
 const a=upsertStudioAsset(upsertStudioSession(emptyStudioLibrary(),session),asset);
 const b=upsertStudioSession(emptyStudioLibrary(),{...session,id:'s2'});
 assert.equal(mergeStudioLibraries(a,b).sessions.length,2);
 assert.deepEqual(mergeStudioLibraries(a,a),a);
 assert.throws(()=>mergeStudioLibraries(a,{...a,sessions:[{...session,draft:'changed'}]}));
 assert.throws(()=>mergeStudioLibraries(a,{...a,assets:[{...asset,content:'changed'}]}));
 assert.throws(()=>mergeStudioLibraries(a,{...a,assets:[{...asset,id:'duplicate-origin'}]}));
});


test('saving after reloading a concurrently changed or deleted session preserves both copies',()=>{
 const old=upsertStudioSession(emptyStudioLibrary(),session);
 const baseline=sessionContentKey(session);
 const other={...session,turns:[session.turns[0],{role:'assistant',content:'另一页回复'}]};
 const updated=upsertStudioSession(old,other,baseline);
 const local={...session,draft:'这一页尚未保存'};
 assert.throws(()=>upsertStudioSession(updated,local,baseline),/其他页面修改或删除/);
 assert.throws(()=>upsertStudioSession(emptyStudioLibrary(),local,baseline),/其他页面修改或删除/);
 const result=upsertStudioSession(updated,{...local,id:'local-copy'});
 assert.deepEqual(result.sessions,[{...local,id:'local-copy'},other]);
 assert.equal(sessionContentKey({...session,turns:session.turns.map(t=>({content:t.content,role:t.role}))}),baseline);
});
