import test from 'node:test';
import assert from 'node:assert/strict';
import {paceEfficiency,readingEfficiency,repeatedCoverage} from '../src/features/learning/model/learning-efficiency.ts';
test('distinct promotion yield, action yield and empty denominators',()=>{
 const base={days:7,activeDays:3,actions:200,uniqueWords:100,uniquePromoted:60,promotionEvents:75,dailyWords:130,perCalendarDay:18.6,perActiveDay:43.3};
 const r=paceEfficiency(base);
 assert.equal(r.uniqueYield,60);assert.equal(r.promotionYield,37.5);assert.equal(r.activeRate,42.9);
 assert.equal(paceEfficiency({...base,uniqueWords:0,actions:0}).uniqueYield,null);
 assert.equal(paceEfficiency({...base,uniqueWords:0,actions:0}).promotionYield,null);
});
const series=[{key:'a',title:'A',level:'B1',tokens:100,points:[{id:'1',exact:50,withForms:60},{id:'2',exact:70,withForms:80}]},{key:'b',title:'B',level:'B1',tokens:200,points:[{id:'3',exact:80,withForms:90}]},{key:'c',title:'C',level:'B2',tokens:150,points:[{id:'4',exact:65,withForms:70}]}];
const sample=(id,seconds,level='B1',strategy='full')=>({id,seconds,level,strategy,date:'2026-12-01',correct:3,total:4,lookups:5});
test('reading efficiency weights tokens by actual recorded time and filters strategy',()=>{
 const rows=[sample('1',60),sample('3',120),sample('2',60,'B1','skim'),sample('4',30,'B2'),sample('1',60)];
 const r=readingEfficiency(rows,series,'B1','full');
 assert.equal(r.attempts,2);assert.equal(r.timed,2);assert.equal(r.minutes,3);assert.equal(r.tokens,300);assert.equal(r.wpm,100);assert.equal(r.accuracy,75);assert.equal(r.lookupPer100,3.3);
});
test('missing time and unknown token counts are excluded from timed metrics',()=>{
 const r=readingEfficiency([sample('1',null),sample('missing',30)],series,'all','all');
 assert.equal(r.attempts,2);assert.equal(r.timed,0);assert.equal(r.wpm,null);assert.equal(r.minutes,null);assert.equal(r.accuracy,75);assert.equal(r.lookupSamples,1);
 assert.equal(readingEfficiency([],series,'all','all').accuracy,null);
});
test('repeat comparison uses only fixed version series, preserves signed differences',()=>{
 assert.deepEqual(repeatedCoverage(series).map(r=>[r.key,r.delta,r.withFormsDelta,r.attempts]),[['a',20,20,2]]);
 const row={...series[0],points:[...series[0].points].reverse()};
 assert.equal(repeatedCoverage([row])[0].delta,-20);
});
