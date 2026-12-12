import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeContextScores } from './sense-context-diagnostics';
const answeredAt=new Date('2026-12-09T00:00:00Z');
const group=(example:string,kind:string,correct:boolean|null,count:number,date:Date|null=answeredAt)=>({example,kind,correct,_count:{_all:count},_max:{answeredAt:date}});
test('same normalized context combines legacy primary and auxiliary snapshots without double-counting coverage',()=>{
 const report=summarizeContextScores('Read a book.',[{text:' read  a book. ',archivedAt:null},{text:'Buy a book.',archivedAt:null}],[
  group('Read a book.','blank',true,2),group(' read  a book. ','meaning',false,1),group('Buy a book.','blank',null,10,null)
 ]);
 assert.deepEqual(report.summary,{contexts:2,covered:1,unpracticed:1,correctContexts:1,attempts:3,correct:2,accuracy:2/3});
 assert.deepEqual(report.primaryScore.blank,{attempts:2,correct:2});
 assert.deepEqual(report.rows[0].score.meaning,{attempts:1,correct:0});
 assert.equal(report.rows[1].score.accuracy,null);
});
test('archived contexts and old detached snapshots retain scores outside the current coverage',()=>{
 const report=summarizeContextScores('Read a book.',[{text:'Buy a book.',archivedAt:answeredAt}],[
  group('Buy a book.','blank',true,1),group('Open a book.','meaning',false,2),group('Read a book.','blank',false,1)
 ]);
 assert.equal(report.summary.contexts,1);
 assert.equal(report.summary.correctContexts,0);
 assert.equal(report.summary.accuracy,0);
 assert.equal(report.rows[0].score.correct,1);
 assert.equal(report.historical[0].text,'Open a book.');
 assert.equal(report.historical[0].score.attempts,2);
});
test('empty evidence has unknown accuracy and no fabricated attempts',()=>{
 assert.equal(summarizeContextScores('',[],[]).summary.accuracy,null);
 const report=summarizeContextScores('Read a book.',[],[group('Read a book.','blank',true,1,null),group('Read a book.','other',true,3)]);
 assert.equal(report.primaryScore.attempts,0);
 assert.equal(report.primaryScore.lastAnsweredAt,null);
});
