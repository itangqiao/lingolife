import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterIssue,mediaIssues,rowPriority,summarizeAudit,wordIssues,senseIssues,type AuditRow} from './studio-quality';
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
