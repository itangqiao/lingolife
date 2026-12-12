import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendCompositionSupport } from './collocation-composition-adaptive';
const now=new Date('2026-12-09T12:00:00Z'),available={full:4,meaning:3,independent:2};
const sample=(unitId:string,hits:number,day=1,response=unitId)=>({unitId,response,hits,total:3,answeredAt:new Date(now.getTime()-day*86400000)});
test('requires three distinct recent complete hits to reduce support',()=>{
 const strong=['a','b','c'].map((id,i)=>sample(id,3,i+1));
 assert.equal(recommendCompositionSupport('full',strong,available,now).recommended,'meaning');
 assert.equal(recommendCompositionSupport('meaning',strong,available,now).recommended,'independent');
 assert.equal(recommendCompositionSupport('full',[sample('a',3),sample('a',3,2),sample('b',3)],available,now).recommended,'full');
 assert.equal(recommendCompositionSupport('full',[sample('a',3),sample('b',3,2,'a'),sample('c',3,31)],available,now).sampleCount,1);
});
test('optional assistance and availability, without overriding unsupported levels',()=>{
 assert.equal(recommendCompositionSupport('independent',[sample('a',0),sample('b',1)],available,now).recommended,'meaning');
 assert.equal(recommendCompositionSupport('full',['a','b','c'].map(id=>sample(id,3)),{full:4,meaning:0,independent:2},now).reason,'next-unavailable');
 assert.equal(recommendCompositionSupport('independent',[],{full:4,meaning:0,independent:0},now).recommended,'full');
 assert.equal(recommendCompositionSupport('full',[],{full:0,meaning:0,independent:0},now).reason,'unavailable');
});
