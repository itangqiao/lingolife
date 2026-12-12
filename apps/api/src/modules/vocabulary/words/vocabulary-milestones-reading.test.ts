import test from 'node:test';
import assert from 'node:assert/strict';
import { formIndex,wordEvidence,analyzeCoverage,countFamilies } from './vocabulary-milestones';
import { planKnownWords } from '../imports/known-word-import';
import { longPassages } from '../../reading/materials/reading-lab-content';
import { gradeReading,passageDigest } from '../../reading/materials/reading-lab';
test('explicit inflections are grouped only when unique, no mastery propagation over explicit new',()=>{
 const {aliases,ambiguous}=formIndex([{normalized:'work',forms:['worked','working']},{normalized:'other',forms:['working']}],[{normalized:'went',exchange:'0:go/1:p'},{normalized:'go',exchange:'p:went/3:goes'}]);
 assert.equal(aliases.get('went'),'go');assert.equal(aliases.get('worked'),'work');assert.ok(ambiguous.has('working'));
 const words=wordEvidence([{normalized:'work',meaning:'工作',mastery:'PASSIVE'},{normalized:'worked',meaning:'工作',mastery:'NEW'},{normalized:'go',meaning:'',mastery:'PASSIVE'}]);
 const result=analyzeCoverage('work worked went working unknown',words,aliases);
 assert.equal(result.exactKnown,1);assert.equal(result.mappedKnown,1);assert.equal(result.recordedNew,1);assert.equal(result.unassessed,2);
});
test('known list preview uses selected column, deduplicates and rejects invalid rows',()=>{
 const base={format:'csv' as const,column:1,header:true,sourceName:'export.csv'};
 const plan=planKnownWords({...base,text:'id,word\n1,Book\n2,book\n3,make a decision\n4,汉字'});
 assert.deepEqual(plan.words,['book','make a decision']);assert.equal(plan.duplicates,1);assert.equal(plan.invalidCount,1);
 assert.equal(plan.id,planKnownWords({...base,text:'id,word\n3,make a decision\n1,book'}).id);
});
test('long reading materials contain evidence and grade fixed objective questions',()=>{
 for(const p of longPassages){
  assert.ok(p.paragraphs.join(' ').split(/\s+/).length>=250);
  assert.equal(p.questions.length,5);
  for(const q of p.questions)assert.ok(p.paragraphs.join(' ').includes(q.quote),q.id);
  const correct=p.questions.map(q=>q.correct);assert.equal(gradeReading(p,correct).correct,5);assert.throws(()=>gradeReading(p,[0]));
  assert.equal(passageDigest(p),passageDigest(p));
 }
});

test('family coverage uses actual independent recognized members',()=>{
 const coverage=countFamilies(new Set(['develop','development','working','decide']));
 assert.equal(coverage.coveredGroups,2);
 assert.equal(coverage.multipleKnownMembers,1);
 assert.equal(coverage.knownMembers,3);
 assert.equal(coverage.groups.find(g=>g.root==='develop')?.known.length,2);
});
