import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventStatus, relationshipFor, type WorldEvent } from './story-world';
const event:WorldEvent={id:'follow',chapterId:'a2-01',characterId:'a2:mia',chapterIndex:0,title:'Library',category:'friendship',message:'Shall we go?',choices:[],after:{eventId:'first',choices:[0],delayDays:1},minTrust:2};
const decision=(choice=0,relationship?:string)=>({id:'d',eventId:'first',day:1,choice,revisionId:'a2-01:v1',snapshot:{characterId:'a2:mia',trust:2,closeness:2,cooperation:0,relationship}});
test('world event gates by chapter, actual prior choice, simulated day and trust',()=>{
 const completed=[{chapterIndex:0,revisionId:'a2-01:v1'}];
 assert.equal(eventStatus(event,1,[],[]),'chapter-locked');
 assert.equal(eventStatus(event,1,completed,[]),'choice-locked');
 assert.equal(eventStatus(event,1,completed,[decision(1)]),'alternate-path');
 assert.equal(eventStatus(event,1,completed,[decision()]),'waiting');
 assert.equal(eventStatus(event,2,completed,[decision()]),'ready');
 assert.equal(eventStatus({...event,minTrust:3},2,completed,[decision()]),'relationship-locked');
 assert.equal(eventStatus(event,2,completed,[decision(),{...decision(),eventId:'follow'}]),'completed');
});
test('relationship milestones are derived from unique recorded choices, never from language grades or other characters',()=>{
 const first=decision(),second={...decision(),id:'d2',eventId:'next'};
 assert.equal(relationshipFor('a2:mia',[first]).relationship,'familiar');
 assert.equal(relationshipFor('a2:mia',[first,second]).relationship,'friends');
 assert.equal(relationshipFor('b1:mia',[first,second]).trust,0);
 assert.equal(relationshipFor('a2:mia',[first,{...second,snapshot:{...second.snapshot,relationship:'dating'}}]).relationship,'dating');
 assert.equal(relationshipFor('a2:mia',[first,{...second,snapshot:{...second.snapshot,relationship:'study-partners'}}]).relationship,'study-partners');
});
