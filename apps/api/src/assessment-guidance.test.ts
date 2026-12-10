import test from 'node:test';
import assert from 'node:assert/strict';
import {assessmentGuidance,type AssessmentEvidence} from './assessment-guidance';
const row=(id:string,extra:Partial<AssessmentEvidence>={}):AssessmentEvidence=>({id,body:id,level:'B1',strategy:'full',finishedAt:new Date('2026-12-10'),correct:4,total:5,gistCorrect:1,gistTotal:2,scanCorrect:null,scanTotal:null,...extra});
const available=[{level:'B1',body:'new1',locateQuestions:1},{level:'B2',body:'new2',locateQuestions:1},{level:'A2',body:'new3',locateQuestions:0},{level:'B2',body:' new2 ',locateQuestions:1}];
test('three distinct texts, ten questions and 80% recommend one adjacent level',()=>{
 const g=assessmentGuidance('B1','full',[row('a'),row('b'),row('c'),row('dup',{body:'a'}),row('different',{level:'B2'})],available);
 assert.equal(g.samples,3);assert.equal(g.rate,80);assert.equal(g.suggested,'B2');assert.equal(g.reason,'advance');assert.equal(g.counts.find(c=>c.level==='B2')!.count,1);
});
test('insufficient sample and no adjacent materials keep evidence and availability distinct',()=>{
 const g=assessmentGuidance('B1','full',[row('a'),row('b')],available);assert.equal(g.reason,'insufficient');assert.equal(g.suggested,'B1');
 const down=assessmentGuidance('B1','full',['a','b','c'].map(id=>row(id,{correct:2})),available.filter(p=>p.level!=='A2'));assert.equal(down.desired,'A2');assert.equal(down.suggested,null);assert.equal(down.reason,'reduce');
});
test('skim uses gist questions; scan requires timed valid location evidence and uses scan-eligible availability',()=>{
 const gist=assessmentGuidance('B1','skim',['a','b','c'].map(id=>row(id,{strategy:'skim',correct:5,gistCorrect:0})),available);assert.equal(gist.reason,'reduce');
 const scan=assessmentGuidance('B1','scan',[...['a','b','c'].map(id=>row(id,{strategy:'scan',scanCorrect:2,scanTotal:2})),row('legacy',{strategy:'scan'})],available);assert.equal(scan.samples,3);assert.equal(scan.suggested,'B2');assert.equal(scan.counts.find(c=>c.level==='A2')!.count,0);
});
test('recent five limit, bounds and malformed scores',()=>{
 const history=Array.from({length:6},(_,i)=>row(String(i),{finishedAt:new Date(Date.UTC(2026,11,i+1)),correct:i===0?0:5}));
 const g=assessmentGuidance('B1','full',history,available);assert.equal(g.samples,5);assert.equal(g.rate,100);
 const invalid=assessmentGuidance('B1','full',[row('invalid',{correct:6})],available);assert.equal(invalid.rate,null);
 const top=assessmentGuidance('C2','full',['a','b','c'].map(id=>row(id,{level:'C2',correct:5})),[]);assert.equal(top.desired,'C2');assert.equal(top.reason,'maintain');
});
