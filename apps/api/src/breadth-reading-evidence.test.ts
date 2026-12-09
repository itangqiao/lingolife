import test from 'node:test';
import assert from 'node:assert/strict';
import {readingSampleEvidence,potentialReadingCoverage} from './breadth-reading-evidence';
const tokenize=(s:string)=>s.toLowerCase().match(/[a-z]+/g)??[];
test('full unique documents count exact candidate positions without duplicate body inflation',()=>{
 const result=readingSampleEvidence([{id:'1',text:'Gain gain other'},{id:'2',text:' gain gain other ' .replace('gain gain','Gain gain')},{id:'3',text:'gain new new'},{id:'4',text:null},{id:'5',text:'  '}],new Set(['gain','new']),tokenize);
 assert.deepEqual(result.scope,{sampled:5,analyzed:2,duplicate:1,oversized:1,empty:1,tokens:6});
 assert.deepEqual([...result.evidence],[['gain',{documents:2,positions:3}],['new',{documents:1,positions:2}]]);
 assert.deepEqual(potentialReadingCoverage([{id:'a',reading:result.evidence.get('gain')},{id:'a',reading:result.evidence.get('gain')},{id:'b',reading:result.evidence.get('new')}],6),{positions:5,percent:83.3});
});
test('bounded sample, oversized and non-English documents do not distort denominator',()=>{
 const docs=[{id:'large',text:'x'.repeat(100001)},{id:'empty',text:'123 中文'},...Array.from({length:10},(_,i)=>({id:String(i),text:'gain '+i}))];
 const result=readingSampleEvidence(docs,new Set(['gain']),tokenize);
 assert.deepEqual(result.scope,{sampled:10,analyzed:8,duplicate:0,oversized:1,empty:1,tokens:8});
 assert.deepEqual(result.evidence.get('gain'),{documents:8,positions:8});
 assert.deepEqual(potentialReadingCoverage([],0),{positions:0,percent:null});
});
