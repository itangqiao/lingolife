import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditExamVocabulary, explicitPosGroups } from './exam-vocabulary-audit';
import { examSources } from './exam-wordlist-import';

const bankName=(index:number)=>examSources[index].title+' ['+examSources[index].sha+']';
const word=(id:string,text:string,part='',meaning='')=>({
 id,text,normalized:text.toLowerCase(),part,meaning,phonetic:'',example:'',
 personalSenses:[] as {part:string;archivedAt:Date|null}[],
 lexeme:null as {profiles:{pos:string}[];senses:{reviewedAt:Date|null}[]}|null
});
test('explicit POS grouping counts verb variants once and excludes unknown labels',()=>{
 assert.deepEqual([...explicitPosGroups(['v.; vt.; vi.','名词','adj.','unknown constructor'])],['verb','noun','adjective']);
});
test('pinned sources, absent snapshots, cross-exam overlap and canonical aliases are distinct',()=>{
 const a=word('1','plan','n.; v.','计划'),b=word('2','can’t',' ','');
 const c=word('3',"can't",'unknown','不能');
 b.personalSenses.push({part:'v.',archivedAt:new Date(0)});
 a.personalSenses.push({part:'n.',archivedAt:null});
 const r=auditExamVocabulary([
  {name:bankName(0),words:[a,b]},
  {name:bankName(3),words:[a,c]},
  {name:'custom',words:[word('4','other')]}
 ],[],[],true);
 assert.equal(r.presentSources,2);
 assert.equal(r.sources[1].coverage,null);
 assert.equal(r.sources[0].memberCountMatches,false);
 assert.equal(r.sharedWords,1);
 assert.equal(r.combined.uniqueWords,3);
 assert.equal(r.combined.missingPart,1);
 assert.equal(r.combined.unclassifiedNonemptyPart,1);
 assert.equal(r.combined.noActivePersonalSense,2);
 assert.equal(r.combined.multipleExplicitPersonalPosGroups,1);
 assert.equal(r.combined.canonicalCollisionGroups,1);
 assert.deepEqual(r.combined.details?.missingPart,['can’t']);
});
test('dictionary references are not counted as current personal data or active senses',()=>{
 const a=word('1','plan');
 a.lexeme={profiles:[{pos:'n.'}],senses:[{reviewedAt:new Date(0)}]};
 const r=auditExamVocabulary([{name:bankName(0),words:[a]}],
  [{id:'s1',sourceSha256:'hash1',sourceUrl:'https://example.org'},{id:'s2',sourceSha256:'hash2',sourceUrl:'https://example.org'}],
  [{snapshotId:'s1',normalized:'plan',part:'n.',translation:'计划',filledFields:['part']},
   {snapshotId:'s2',normalized:'plan',part:'',translation:'计划',filledFields:[]}]);
 assert.equal(r.combined.missingPart,1);
 assert.equal(r.combined.withSharedProfilePos,1);
 assert.equal(r.combined.withReviewedSharedSense,1);
 assert.equal(r.combined.noActivePersonalSense,1);
 assert.equal(r.combined.withDictionaryReference,1);
 assert.equal(r.combined.missingPartWithExplicitDictionaryLabel,1);
 assert.equal(r.combined.snapshotCoverage[0].historicallyFilledPart,1);
 assert.equal(r.combined.snapshotCoverage[1].explicitPart,0);
 assert.equal(r.combined.details,undefined);
});
