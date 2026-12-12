import test from 'node:test';
import assert from 'node:assert/strict';
import {canSendChat,shouldSendOnEnter,needsChatLeaveConfirmation,chatRequestId} from '../src/features/immersion/model/chat-compose.ts';
import {studioGroups,studioSection,studioManagementLinks,recentStudioDrafts,studioGroupFor,studioPageLabel,isActionableStudioDraft} from '../src/features/studio/model/content-studio.ts';
const event={key:'Enter',shiftKey:false,altKey:false,ctrlKey:false,metaKey:false,isComposing:false,keyCode:13,repeat:false};
test('enter submits only when ordinary unmodified key outside composition',()=>{
 assert.equal(shouldSendOnEnter(event),true);
 for(const flag of ['shiftKey','altKey','ctrlKey','metaKey','isComposing','repeat'])assert.equal(shouldSendOnEnter({...event,[flag]:true}),false);
 assert.equal(shouldSendOnEnter({...event,keyCode:229}),false);
});
test('reject blank, oversized, loading and duplicate submissions',()=>{
 assert.equal(canSendChat('hello',false,false),true);
 assert.equal(canSendChat('  ',false,false),false);
 assert.equal(canSendChat('x'.repeat(3001),false,false),false);
 assert.equal(canSendChat('hello',true,false),false);
 assert.equal(canSendChat('hello',false,true),false);
 assert.equal(needsChatLeaveConfirmation('hello',false),true);
 assert.equal(needsChatLeaveConfirmation('',true),true);
 assert.equal(needsChatLeaveConfirmation(' ',false),false);
});
test('content navigation has stable sections and preview belongs to editor',()=>{
 assert.deepEqual(studioGroups.flatMap(g=>g.items.map(i=>i.id)),['overview','catalog','search','banks','dictionary','contexts','edit','readingLab','training','assets','relations','production','cards','assistant','import','batch','lifecycle','quality','coverage','usage','efficiency','health']);
 assert.equal(studioSection('preview'),'edit');
 assert.equal(studioSection('quality'),'quality');
});

test('content studio links expose management tools only',()=>{
 assert.deepEqual(studioManagementLinks.map(item=>item.route),['banks','words']);
});
test('draft queue excludes published and missing revisions and sorts recent drafts',()=>{
 const chapter=(id,createdAt,publishedAt=null)=>({id,level:'A2',latest:{title:id,zh:'',version:2,createdAt,publishedAt}});
 const rows=[chapter('old','2026-12-01T00:00:00Z'),chapter('new','2026-12-03T00:00:00Z'),chapter('published','2026-12-04T00:00:00Z','2026-12-04T00:00:00Z'),{id:'missing',level:'B1',latest:null}];
 assert.deepEqual(recentStudioDrafts(rows).map(row=>row.id),['new','old']);
 assert.deepEqual(recentStudioDrafts(rows,1).map(row=>row.id),['new']);
 assert.deepEqual(recentStudioDrafts(rows,0),[]);
 assert.deepEqual(recentStudioDrafts([]),[]);
});

test('chat request id works without randomUUID in ordinary HTTP contexts',()=>{
 const id=chatRequestId({getRandomValues(bytes){bytes.fill(255);return bytes}});
 assert.equal(id,'ffffffff-ffff-4fff-bfff-ffffffffffff');
 assert.match(chatRequestId(),/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('batch card production belongs to production and review, not study links',()=>{
 const group=studioGroups.find(g=>g.items.some(i=>i.id==='cards'));
 assert.equal(group?.title,'生产与审核');
 assert.equal(studioSection('cards'),'cards');
 assert.ok(!studioManagementLinks.some(item=>item.route==='chat'));
});

test('grouped navigation resolves cross-module destinations and keeps every page unique',()=>{
 const ids=studioGroups.flatMap(g=>g.items.map(i=>i.id));
 assert.equal(new Set(ids).size,22);
 assert.deepEqual(studioGroups.map(g=>g.title),['总览','内容资源','生产与审核','分析与治理']);
 assert.equal(studioGroupFor('preview').title,'内容资源');
 assert.equal(studioPageLabel('preview'),'阅读与故事');
 assert.equal(studioGroupFor('health').title,'分析与治理');
 assert.equal(studioGroupFor('readingLab').title,'内容资源');
 assert.equal(studioPageLabel('readingLab'),'分级阅读');
});
test('archived latest drafts are excluded from actionable overview queues',()=>{
 const latest={title:'A',zh:'',version:1,createdAt:'2026-12-10T00:00:00Z',publishedAt:null,reviewWorkflow:{state:'archived'}};
 assert.equal(isActionableStudioDraft(latest),false);
 assert.equal(isActionableStudioDraft({...latest,reviewWorkflow:{state:'approved'}}),true);
 assert.deepEqual(recentStudioDrafts([{id:'a',level:'A2',latest}]),[]);
});

test('context maintenance is a content resource',()=>{assert.equal(studioGroupFor('contexts').title,'内容资源');assert.equal(studioSection('contexts'),'contexts')});
