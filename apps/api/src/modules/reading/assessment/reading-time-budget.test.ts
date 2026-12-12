import test from 'node:test';
import assert from 'node:assert/strict';
import {readingPace,timedPortfolios,type PaceSample} from './reading-time-budget';
const now=new Date('2026-12-10T00:00:00Z'),date=new Date('2026-12-09T00:00:00Z');
const s=(id:string,extra:Partial<PaceSample>={}):PaceSample=>({bodyKey:id,strategy:'full',tokenCount:200,readingSeconds:120,correct:4,total:5,finishedAt:date,...extra});
test('insufficient and invalid samples use explicit fallback, dedup repeated body',()=>{
 const pace=readingPace([s('a'),s('a'),s('b',{strategy:'scan'}),s('c',{readingSeconds:1}),s('d',{finishedAt:new Date('2026-10-01')})],now);
 assert.equal(pace.source,'fallback');assert.equal(pace.samples,1);assert.equal(pace.planningWpm,60);assert.equal(pace.measuredWpm,null);
});
test('observed pace weighted by actual reading seconds and question counts',()=>{
 const pace=readingPace([s('a'),s('b',{tokenCount:300}),s('c',{tokenCount:100})],now);
 assert.equal(pace.source,'observed');assert.equal(pace.measuredWpm,100);assert.equal(pace.accuracy,80);assert.equal(pace.planningWpm,100);
});
test('low understanding accuracy discounts planning speed',()=>{
 const pace=readingPace([s('a',{correct:2}),s('b',{correct:2}),s('c',{correct:2})],now);
 assert.equal(pace.accuracy,40);assert.equal(pace.planningWpm,75);
});
test('timed combinations preserve actual word and time budgets',()=>{
 const pace=readingPace([],now);
 const plans=timedPortfolios([{id:'a',title:'a',kind:'lab',level:'B1',coverage:96,tokens:300,ready:['a'],targets:[]}],pace);
 assert.equal(plans.length,16);assert.equal(plans.find(p=>p.minutes===5)?.budget,180);assert.equal(plans.find(p=>p.minutes===10)?.tokens,300);
 assert.ok(plans.every(p=>p.tokens<=p.budget&&p.estimatedReadingSeconds+p.reservedSeconds<=p.minutes*60));
});
