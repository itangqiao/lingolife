import test from 'node:test';
import assert from 'node:assert/strict';
import {readingStage} from '../src/features/reading/model/reading-stage.ts';
const row=(id,extra={})=>({id,level:'B1',strategy:'full',startedAt:'2026-12-10T00:00:00Z',correct:4,total:5,exactCoverage:90,wpm:100,skills:[{key:'reason',correct:2,total:2}],...extra});
test('empty and insufficient evidence preserve null metrics and collect status',()=>{
 const a=readingStage([],[],'B1');assert.equal(a.nextStatus,'collect');assert.equal(a.medianWpm,null);assert.equal(a.meanCoverage,null);
 const b=readingStage([row('x')],[],'B1');assert.equal(b.dimensions[0].status,'collect');assert.equal(b.dimensions[0].accuracy,80);
});
test('selected level, strategy and IDs isolate scores; poor supported evidence wins priority',()=>{
 const full=[row('a',{wpm:90}),row('b',{wpm:110}),row('c',{wpm:150}),row('a'),row('other',{level:'B2',correct:0})];
 const skim=['d','e','f'].map(id=>row(id,{strategy:'skim',skills:[{key:'gist',correct:0,total:2}]}));
 const a=readingStage([...full,...skim],[],'B1');
 assert.equal(a.dimensions[0].samples,3);assert.equal(a.dimensions[0].status,'ready');assert.equal(a.medianWpm,110);assert.equal(a.next,'gist');assert.equal(a.nextStatus,'focus');
});
test('scan uses matched valid timing and question-weighted seconds, excludes legacy',()=>{
 const rows=['a','b','c','legacy'].map(id=>row(id,{strategy:'scan'}));
 const scans=[{id:'a',level:'B1',correct:1,total:1,millis:10000},{id:'b',level:'B1',correct:2,total:2,millis:40000},{id:'c',level:'B1',correct:2,total:2,millis:50000},{id:'stray',level:'B1',correct:0,total:10,millis:1},{id:'legacy',level:'B2',correct:0,total:10,millis:1}];
 const a=readingStage(rows,scans,'B1');assert.equal(a.dimensions[3].samples,3);assert.equal(a.dimensions[3].status,'ready');assert.equal(a.locationSeconds,20);assert.equal(a.locationQuestions,5);assert.equal(a.medianWpm,null);
});
