import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exactReadingOccurrence,planReadingRecurrence } from './reading-capture-recurrence';
const now=new Date('2026-12-09T00:00:00Z');
const base={id:'a',wordId:'address',unitId:'a2:adaptive:parcel:v1',level:'A2',paragraph:1,surface:'home address',meaning:'家庭住址',context:'Anna used her old home address.',createdAt:now,word:{text:'home address',meaning:'住所',mastery:'NEW',reviewSchedule:{dueAt:new Date('2026-12-08T00:00:00Z')}}};
test('exact recurrence respects punctuation, inflections and word boundaries',()=>{
 assert.ok(exactReadingOccurrence('Your HOME   ADDRESS is here.','home address'));
 assert.ok(exactReadingOccurrence("She doesn’t know.", "doesn't"));
 for(const s of ['home, address','home addresses','myhome address','home address-book'])assert.equal(exactReadingOccurrence(s,'home address'),false);
});
test('captures group by personal word, retain contexts and isolate current level',()=>{
 const report=planReadingRecurrence('A2',[base,{...base,id:'b',meaning:'住所'},{...base,id:'other',level:'B1'},{...base,id:'new',wordId:'shoes',surface:'shoes',context:'The shoes are here.',word:{text:'shoes',meaning:'鞋子',mastery:'NEW',reviewSchedule:null} as unknown as typeof base.word},{...base,id:'missing',wordId:'flat',surface:'flat',context:'Her flat is small.',word:{text:'flat',meaning:'',mastery:'NEW',reviewSchedule:null} as unknown as typeof base.word}],now);
 assert.deepEqual(report.summary,{total:3,due:1,new:1,missing:1,upcoming:0,withOtherContexts:3});
 assert.equal(report.items[0].wordId,'address');assert.equal(report.items[0].capturedContexts,1);
 assert.ok(report.items[0].otherContexts.some(c=>c.unitId==='a2:core-community:01:v1'));
 assert.ok(report.items[0].otherContexts.every(c=>!(c.unitId===base.unitId&&c.paragraph===1)));
 const upcoming=planReadingRecurrence('A2',[{...base,word:{...base.word,reviewSchedule:{dueAt:new Date('2026-12-10')}}}],now);
 assert.equal(upcoming.items[0].state,'upcoming');
 assert.equal(planReadingRecurrence('B2',[base],now).summary.total,0);
});
