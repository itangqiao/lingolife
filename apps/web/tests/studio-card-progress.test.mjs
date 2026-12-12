import test from 'node:test';
import assert from 'node:assert/strict';
import {cardPlanProgress,missingCardBrief} from '../src/features/studio/production/model/studio-card-progress.ts';
test('card plan progress separates checked, usable, missing, ambiguous and ungenerated targets',()=>{
 const targets=['a','b','c'].map(id=>({id,text:id,part:'n.',meaning:id}));
 const done={status:'succeeded',targets,coverage:{kind:'cards',rows:[{id:'a',count:1},{id:'b',count:0},{id:'c',count:2}],extra:1,invalid:2}};
 const pending={status:'pending',targets:[targets[0]],coverage:null};
 assert.deepEqual(cardPlanProgress([done,pending]),{planned:4,checked:3,usable:1,missing:1,ambiguous:1,extra:1,invalid:2,unchecked:1});
 const brief=missingCardBrief(done);
 assert.ok(brief.includes('"word":"b"'));assert.ok(!brief.includes('"word":"a"'));assert.ok(!brief.includes('"word":"c"'));
 assert.equal(missingCardBrief(pending),'');
});
