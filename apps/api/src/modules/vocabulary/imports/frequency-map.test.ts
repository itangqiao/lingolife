import test from 'node:test';
import assert from 'node:assert/strict';
import {frequencyMap} from './frequency-map';
test('map keeps exact mastery, readiness, missing source and unrecorded disjoint',()=>{
 const now=new Date('2026-12-09T00:00:00Z');
 const entries=['a','b','c','d','e','f'].map((lexemeKey,i)=>({lexemeKey,rank:i+1})).concat([{lexemeKey:'g',rank:1001}]);
 const row=(normalized:string,mastery='NEW',meaning='义',dueAt:Date|null=null)=>({normalized,mastery,meaning,dueAt});
 const map=frequencyMap(entries,[row('a','PASSIVE'),row('b'),row('c','NEW','义',now),row('d','NEW','义',new Date(now.getTime()+1)),row('e','NEW',' '),row('g')],now);
 assert.deepEqual(map.bands[0],{band:1,start:1,end:1000,total:6,known:1,ready:1,due:1,cooling:1,missingMeaning:1,unrecorded:1,unranked:994});
 assert.equal(map.bands[1].ready,1);assert.equal(map.bands[9].unranked,1000);assert.equal(map.recommendedBand,1);assert.equal(map.recommendedReason,'due');assert.equal(map.replenishBand,1);
});
test('global recommendation prefers due then highest-ranked ready; no data is not a learner gap',()=>{
 const now=new Date('2026-12-09T00:00:00Z');
 const entries=[{rank:1,lexemeKey:'a'},{rank:9001,lexemeKey:'b'}];
 const words=[{normalized:'a',mastery:'NEW',meaning:'义',dueAt:null},{normalized:'b',mastery:'NEW',meaning:'义',dueAt:now}];
 assert.equal(frequencyMap(entries,words,now).recommendedBand,10);
 assert.equal(frequencyMap(entries,words.slice(0,1),now).recommendedBand,1);
 const empty=frequencyMap([],[],now);assert.equal(empty.recommendedBand,null);assert.equal(empty.replenishBand,null);assert.equal(empty.ranked,0);
});

test('replenishment previews only actual source entries in rank order; whitespace needs editing',()=>{
 const now=new Date('2026-12-09T00:00:00Z'),entries=[{lexemeKey:'late',rank:1001},{lexemeKey:'missing',rank:3},{lexemeKey:'known',rank:1},{lexemeKey:'blank',rank:2},{lexemeKey:'whitespace',rank:4},{lexemeKey:'outside',rank:10001}];
 const words=[{normalized:'known',mastery:'PASSIVE',meaning:'',dueAt:null},{normalized:'blank',mastery:'NEW',meaning:'',dueAt:null},{normalized:'whitespace',mastery:'NEW',meaning:' ',dueAt:null}];
 const rows=frequencyMap(entries,words,now).replenishment;assert.equal(rows.length,2);assert.deepEqual(rows[0].unrecordedPreview,[{lexemeKey:'missing',rank:3}]);assert.deepEqual(rows[0].missingPreview,[{lexemeKey:'blank',rank:2}]);assert.equal(rows[0].fillable,1);assert.equal(rows[0].manualEdit,1);assert.equal(rows[1].unrecorded,1);
});
