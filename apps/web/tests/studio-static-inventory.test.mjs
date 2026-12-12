import assert from 'node:assert/strict';
import test from 'node:test';
import {caseFiles,caseLevels} from '../src/case-content.ts';
import {studioBrowserLibraryInventory,studioFrontendStaticInventory} from '../src/studio-static-inventory.ts';

test('case content has stable identities and valid evidence questions',()=>{
 assert.deepEqual(caseLevels,['A2','B1','B2','C1']);
 const ids=caseLevels.map(level=>caseFiles[level].id);
 assert.equal(new Set(ids).size,caseLevels.length);
 for(const level of caseLevels){
  const item=caseFiles[level];
  assert.ok(item.id.startsWith('case-'));
  assert.equal(item.evidence.length,3,level);
  assert.equal(item.options.length,3,level);
  assert.ok(item.answer>=0&&item.answer<item.options.length,level);
  assert.ok(item.prompt.trim()&&item.model.trim(),level);
 }
});

test('frontend static inventory enumerates every interactive game content family',()=>{
 const rows=studioFrontendStaticInventory(),ids=rows.map(row=>row.id);
 assert.equal(new Set(ids).size,ids.length);
 for(const row of rows)assert.ok(row.total>=0,row.id);
 for(const id of ['challengeModules','challengeQuestions','caseFiles','journeyScenes','spatialStages','explorationSites','explorationClues','nightScenes','nightChoices','nightCharacters','greyhavenIllustrations'])assert.ok(ids.includes(id),id);
});

test('browser-local candidate inventory exposes counts only and preserves unreadable cache state',()=>{
 const raw=JSON.stringify({version:1,sessions:[{id:'session-1',mode:'reading',level:'A2',provider:'codex',turns:[],draft:'draft',updatedAt:'2026-12-12T00:00:00.000Z'}],assets:[{id:'asset-1',sessionId:'session-1',turnIndex:1,mode:'reading',level:'A2',title:'Candidate',content:'Draft text',updatedAt:'2026-12-12T00:00:00.000Z'}]});
 const valid=studioBrowserLibraryInventory(raw);
 assert.deepEqual(valid.map(row=>row.total),[1,1]);
 assert.ok(valid.every(row=>row.note?.includes('不上传')));
 const invalid=studioBrowserLibraryInventory('{invalid');
 assert.deepEqual(invalid.map(row=>row.total),[null,null]);
 assert.ok(invalid.every(row=>row.note?.includes('保留原始缓存')));
});
