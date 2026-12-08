import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditCurriculum } from './story-quality';
import type { Chapter } from './story-content';
function chapter(id:string,index:number,senseId:string,kind:'new'|'review',meaning:string){
 const c:Chapter={id,title:id,zh:'测试',topic:'test',scenes:[{art:'office',caption:'One',paragraphs:['Please check the schedule.']},{art:'office',caption:'Two',paragraphs:['The schedule is ready.']}],targets:[{text:'schedule',kind,meaning}],question:'What?',options:['a','b','c'],correct:0,prompt:'Explain.',reference:'Example.',choices:[{label:'a',effect:'a',nextOpening:'a'},{label:'b',effect:'b',nextOpening:'b'}],recalls:[]};
 return {id,level:'B1' as const,index,revisionId:id+':v1',chapter:c,targets:[{surface:'schedule',senseId,kind,graded:false}]};
}
test('identical surface with a different sense never counts as verified recurrence',()=>{
 const rows=[chapter('b1-01',0,'timetable','new','时刻表'),chapter('b1-02',1,'plan','review','日程'),chapter('b1-03',2,'timetable','review','时刻表')];
 const report=auditCurriculum(rows,[],[]);
 assert.equal(report.chapters[1].verifiedReviews,0);
 assert.ok(report.chapters[1].issues.some(i=>i.kind==='review-without-prior'));
 assert.deepEqual(report.chapters[2].gaps,[2]);
});
test('listening evidence must be an actual quote, with original capitalization and punctuation',()=>{
 const row=chapter('b1-01',0,'plan','new','日程');
 const lesson={id:'lesson',revisionId:row.revisionId,content:{turns:[{text:'Please check the schedule before leaving.'}],questions:[{question:'What should you check?',options:['Schedule','Phone','Map'],correct:0,evidence:'Check the schedule.',explanation:'日程'}]}};
 assert.ok(auditCurriculum([row],[lesson],[]).chapters[0].issues.some(i=>i.kind==='listening-evidence'));
 lesson.content.questions[0].evidence='check the schedule';
 assert.ok(!auditCurriculum([row],[lesson],[]).chapters[0].issues.some(i=>i.kind==='listening-evidence'));
});
