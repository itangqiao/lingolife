import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterIssue,mediaIssues,rowPriority,summarizeAudit,wordIssues,senseIssues,duplicateQualityIds,type AuditRow} from './studio-quality';
test('quality ranks structural problems and preserves field gaps as separate clues',()=>{
 assert.deepEqual(wordIssues({part:' ',meaning:'决定',phonetic:'',example:'Example.'}).map(i=>i.priority),['P2','P3']);
 assert.equal(chapterIssue('target-absent','x').priority,'P1');
 assert.equal(chapterIssue('missing-role','x').priority,'P3');
 assert.ok(senseIssues({part:'n.',meaning:'一；二；三',example:'',word:{text:'test'}}).some(i=>i.code==='gloss-group'));
});
test('media structure scan detects missing registry and invalid media without file access',()=>{
 const result=mediaIssues({scenes:[{art:'missing',media:{type:'gif',src:'/media/story/a.gif',alt:'Scene'}}]},new Set(['arrival']));
 assert.deepEqual(result.map(i=>i.code),['asset-reference','media-structure']);
 assert.deepEqual(mediaIssues({scenes:[{art:'arrival'}]},new Set(['arrival'])),[]);
});
test('report caps displayed issues while preserving scanned and flagged counts',()=>{
 const rows:AuditRow[]=Array.from({length:301},(_,i)=>({id:String(i),title:'Item',level:null,issues:[chapterIssue(i===300?'target-absent':'missing-role','x')],target:{type:'story',id:'a'}}));
 const result=summarizeAudit('stories',{checked:401,limited:true,scope:'sample',rows});
 assert.equal(result.flagged,301);assert.equal(result.returned,300);assert.equal(result.checked,401);assert.equal(result.limited,true);assert.equal(rowPriority(result.rows[0]),'P1');
});

test('duplicate clues preserve separate parts, meanings, words and historical contexts',()=>{
 const rows=[
 {id:'a',word:'w',part:'N.',meaning:' 计划 '},
 {id:'b',word:'w',part:'ｎ．',meaning:'计划'},
 {id:'c',word:'w',part:'v.',meaning:'计划'},
 {id:'d',word:'w',part:'n.',meaning:'方案'},
 {id:'e',word:'other',part:'n.',meaning:'计划'},
 {id:'f',word:'w',part:'',meaning:'计划'}
 ];
 assert.deepEqual([...duplicateQualityIds(rows,r=>[r.word,r.part,r.meaning])],['a','b']);
 const pairs=[{id:'1',sense:'s',context:'old',phrase:'Make  a plan',meaning:'制定计划'},{id:'2',sense:'s',context:'old',phrase:'make a plan',meaning:'制定计划'},{id:'3',sense:'s',context:'new',phrase:'make a plan',meaning:'制定计划'},{id:'4',sense:'other',context:'old',phrase:'make a plan',meaning:'制定计划'}];
 assert.deepEqual([...duplicateQualityIds(pairs,r=>[r.sense,r.context,r.phrase,r.meaning])],['1','2']);
});
