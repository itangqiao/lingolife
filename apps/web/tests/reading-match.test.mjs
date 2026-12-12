import test from 'node:test';
import assert from 'node:assert/strict';
import {readingFit,recommendReading,recommendTargetReading} from '../src/features/reading/model/reading-match.ts';
const item=(id,level,p,previous=null)=>({id,level,coverage:{tokens:100,exactPercent:p-2,withFormsPercent:p,recordedNew:1,unassessed:Math.max(0,99-p)},previous});
test('growth uses explicit coverage range and unknown word occurrences',()=>{
 const r=readingFit(item('a','B1',96),'growth');
 assert.equal(r.state,'match');assert.equal(r.unknown,4);assert.equal(r.unassessedRate,3);
 assert.equal(readingFit(item('b','B1',94),'growth').state,'harder');
 assert.equal(readingFit(item('c','B1',99),'growth').state,'easier');
 assert.equal(readingFit({...item('x','B1',90),coverage:{tokens:0,exactPercent:0,withFormsPercent:0,recordedNew:0,unassessed:0}},'growth').state,'unavailable');
});
test('adjacent CEFR filter preserves level labels and prioritizes fit',()=>{
 const rows=[item('a','A1',97),item('b','A2',96),item('c','B1',89),item('d','B2',99),item('e','C1',97)];
 assert.deepEqual(recommendReading(rows,'B1','growth',true).map(r=>r.item.id),['b','d','c']);
 assert.deepEqual(recommendReading(rows,'B1','growth',false).map(r=>r.item.id),['c']);
});
test('within target, unfinished or low accuracy articles outrank mastered attempts',()=>{
 const rows=[item('a','B1',96,{correct:5,total:5}),item('b','B1',97),item('c','B1',96,{correct:2,total:5})];
 assert.deepEqual(recommendReading(rows,'B1','growth',false).map(r=>r.item.id),['c','b','a']);
});
test('modes select different lexical difficulty; zero matches do not masquerade as fit',()=>{
 const rows=[item('a','B1',99),item('b','B1',96),item('c','B1',92)];
 assert.equal(recommendReading(rows,'B1','comfortable',false)[0].item.id,'a');
 assert.equal(recommendReading(rows,'B1','challenge',false)[0].item.id,'c');
 assert.equal(recommendReading([rows[2]],'B1','growth',false)[0].state,'harder');
});

test('target reading filters nonmatches and respects level and lexical fit before target counts',()=>{
 const target=(id,level,p,hits)=>({...item(id,level,p),targetHits:hits.map(([term,count])=>({term,count}))});
 const rows=[target('none','B1',97,[]),target('single','B1',96,[['a',9]]),target('multiple','B1',97,[['a',1],['b',1]]),target('hard','B1',82,[['a',99],['b',10]]),target('outside','C2',96,[['a',99]])];
 assert.deepEqual(recommendTargetReading(rows,'B1','growth',false).map(r=>r.item.id),['multiple','single','hard']);
 assert.deepEqual(recommendTargetReading([rows[0]],'all','growth',true),[]);
});

test('unopened targeted practice only admits explicitly unchecked-by-start-history matches',()=>{
 const target=(id,unopened,level='B1')=>({...item(id,level,96),unopened,targetHits:[{term:'action',count:1}]});
 const rows=[target('started',false),target('unknown',null),target('missing',undefined),target('fresh',true),target('outside',true,'C2')];
 assert.deepEqual(recommendTargetReading(rows,'B1','growth',false,true).map(r=>r.item.id),['fresh']);
 assert.equal(recommendTargetReading(rows,'all','growth',true,true).length,2);
 assert.equal(recommendTargetReading(rows,'B1','growth',false).length,4);
});
