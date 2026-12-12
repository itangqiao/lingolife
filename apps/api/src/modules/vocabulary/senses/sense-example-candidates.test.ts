import test from 'node:test';
import assert from 'node:assert/strict';
import { collectExampleCandidates } from './sense-example-candidates';
const sense={id:'s',wordId:'w',meaning:'记录',word:{text:'record',lexemeKey:'record',personalSenses:[{id:'s',meaning:'记录'}]}};
const target=(meaning:string,id='r')=>({sense:{lexemeKey:'record',meaning},revision:{id,chapterId:'a2-01',version:2,title:'A story',chapter:{level:'A2'},payload:{scenes:[{paragraphs:['Keep a record of your expenses.','Record a record.','I recorded it.','record']}]}}});
const capture={id:'c',wordId:'w',meaning:'记录',context:'Keep a record of your expenses.',level:'A2',unitId:'u1',paragraph:1};
test('candidate extraction preserves source, exact word form, and normalized meaning',()=>{
 const rows=collectExampleCandidates(sense,[target(' 记录 ')],[]);
 assert.equal(rows.length,1);assert.equal(rows[0].sourceId,'r');assert.match(rows[0].location,/v2/);assert.equal(rows[0].example,'Keep a record of your expenses.');
 assert.equal(collectExampleCandidates(sense,[target('录制')],[]).length,0);
});
test('ambiguous personal meanings and conflicting revision targets are skipped',()=>{
 assert.deepEqual(collectExampleCandidates({...sense,word:{...sense.word,personalSenses:[...sense.word.personalSenses,{id:'s2',meaning:'记录'}]}},[target('记录')],[capture]),[]);
 assert.deepEqual(collectExampleCandidates(sense,[target('记录'),target('录制')],[]),[]);
});
test('reading captures take precedence on duplicate contexts and require the same word and meaning',()=>{
 const rows=collectExampleCandidates(sense,[target('记录')],[capture,{...capture,id:'c2',wordId:'other'},{...capture,id:'c3',meaning:'录制'}]);
 assert.equal(rows.length,1);assert.equal(rows[0].source,'reading');assert.equal(rows[0].sourceId,'c');
});
