import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditExamVocabulary, explicitPosGroups, auditReferencePairs } from './exam-vocabulary-audit';
import { examSources } from './exam-wordlist-import';

const bankName=(index:number)=>examSources[index].title+' ['+examSources[index].sha+']';
const word=(id:string,text:string,part='',meaning='')=>({
 id,text,normalized:text.toLowerCase(),part,meaning,phonetic:'',example:'',
 personalSenses:[] as {part:string;meaning:string;archivedAt:Date|null}[],
 lexeme:null as {profiles:{pos:string}[];senses:{reviewedAt:Date|null}[]}|null
});
test('explicit POS grouping counts verb variants once and excludes unknown labels',()=>{
 assert.deepEqual([...explicitPosGroups(['v.; vt.; vi.','名词','adj.','unknown constructor'])],['verb','noun','adjective']);
});
test('pinned sources, absent snapshots, cross-exam overlap and canonical aliases are distinct',()=>{
 const a=word('1','plan','n.; v.','计划'),b=word('2','can’t',' ','');
 const c=word('3',"can't",'unknown','不能');
 b.personalSenses.push({part:'v.',meaning:'能',archivedAt:new Date(0)});
 a.personalSenses.push({part:'n.',meaning:'计划',archivedAt:null});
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

test('explicit reference pairs preserve gloss groups, deduplicate snapshots and separate archived records',()=>{
 const a=word('1','plan','n.','计划');
 a.personalSenses.push({part:'n',meaning:'计划',archivedAt:null},{part:'v.',meaning:'安排',archivedAt:new Date(0)});
 const refs=[{snapshotId:'s1',normalized:'plan',part:'',translation:'n. 计划\\nv. 安排\\nv. 策划；谋划\\n无明确词性\\nn. 方案; v. 计划',filledFields:[]},
 {snapshotId:'s2',normalized:'plan',part:'',translation:'n. 计划\\nv. 策划；谋划',filledFields:[]}];
 const pairs=auditReferencePairs(a.personalSenses,refs);
 assert.deepEqual(pairs.map(p=>[p.part,p.meaning,p.status,p.snapshotIds]),[['n.','计划','active',['s1','s2']],['v.','安排','archived',['s1']],['v.','策划；谋划','unmatched',['s1','s2']]]);
 const audit=auditExamVocabulary([{name:bankName(0),words:[a]}],[],refs,true).combined;
 assert.deepEqual(audit.referencePairs,{wordsWithCandidates:1,wordsWithUnmatched:1,wordsWithArchivedOnly:1,candidates:3,active:1,archived:1,unmatched:1});
 assert.equal(audit.details?.referencePairReview[0].pairs.length,2);
 assert.equal(auditExamVocabulary([{name:bankName(0),words:[a]}],[],refs).combined.details,undefined);
 assert.deepEqual(auditReferencePairs(a.personalSenses,[]),[]);
});

test('audit retains reference pairs and provenance beyond the interactive candidate cap',()=>{
 const refs=[{snapshotId:'s1',normalized:'plan',part:'',translation:'n. 计划',filledFields:[]},
 {snapshotId:'s2',normalized:'plan',part:'',translation:[...Array.from({length:20},(_,i)=>'n. 释义'+i),'n. 计划','v. 策划','n. 计划/v. 策划'].join('\n'),filledFields:[]}];
 const pairs=auditReferencePairs([],refs);
 assert.equal(pairs.length,22);
 assert.deepEqual(pairs.find(p=>p.meaning==='计划')?.snapshotIds,['s1','s2']);
 assert.ok(pairs.some(p=>p.part==='v.'&&p.meaning==='策划'));
 assert.ok(!pairs.some(p=>p.meaning.includes('/v.')));
});
