import test from 'node:test';
import assert from 'node:assert/strict';
import {seriesPrompt,canStartSeriesChapter,seriesReadingIndex} from '../src/features/studio/reading/model/studio-series-rules.ts';
test('chapter prompts share premise and order and distinguish beginning, middle and ending',()=>{
 const topics=['First day','Team problem','Final decision'];
 const prompts=topics.map((_,i)=>seriesPrompt('New job','Alex joins a team',topics,i,'B1'));
 assert.ok(prompts.every(p=>p.includes('Alex joins a team')&&p.includes(JSON.stringify(topics))));
 assert.match(prompts[0],/建立人物目标/);assert.match(prompts[1],/上一章候选/);assert.match(prompts[2],/收束本课程主线/);
 assert.throws(()=>seriesPrompt('Title','P',topics,0,'a'.repeat(3000)));
});
test('a later chapter requires all preceding chapters to succeed, with no missing ordinals',()=>{
 assert.equal(canStartSeriesChapter([],0),true);
 assert.equal(canStartSeriesChapter([{ordinal:0,status:'succeeded'}],1),true);
 assert.equal(canStartSeriesChapter([{ordinal:0,status:'failed'}],1),false);
 assert.equal(canStartSeriesChapter([{ordinal:1,status:'succeeded'}],2),false);
 assert.equal(canStartSeriesChapter([{ordinal:0,status:'succeeded'},{ordinal:0,status:'succeeded'}],2),false);
});
test('publication revisions do not inflate chapter progress and only matching assets are linked',()=>{
 const tasks=[{id:'a',ordinal:0,title:'One',status:'succeeded'},{id:'b',ordinal:1,title:'Two',status:'succeeded'},{id:'c',ordinal:2,title:'Three',status:'pending'}];
 const p=(assetId,documentId,createdAt,attempts)=>({assetId,documentId,title:documentId,createdAt,attempts});
 const r=seriesReadingIndex(tasks,[p('batch-asset:a','old','2026-12-01',3),p('batch-asset:a','new','2026-12-02',0),p('batch-asset:b','two','2026-12-02',1),p('other','wrong','2026-12-03',10)],'old');
 assert.equal(r.published,2);assert.equal(r.answered,2);assert.equal(r.chapters[0].documentId,'new');assert.equal(r.chapters[0].current,true);assert.equal(r.chapters[0].latestAnswered,false);assert.equal(r.chapters[0].answered,true);assert.equal(r.chapters[2].documentId,null);
});
