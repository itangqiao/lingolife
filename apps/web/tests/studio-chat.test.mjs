import test from 'node:test';
import assert from 'node:assert/strict';
import {canSendChat,shouldSendOnEnter,needsChatLeaveConfirmation} from '../src/chat-compose.ts';
import {studioGroups,studioSection} from '../src/content-studio.ts';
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
 assert.deepEqual(studioGroups.flatMap(g=>g.items.map(i=>i.id)),['overview','dictionary','edit','assets','import','quality']);
 assert.equal(studioSection('preview'),'edit');
 assert.equal(studioSection('quality'),'quality');
});
