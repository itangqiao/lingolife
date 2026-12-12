import test from 'node:test';
import assert from 'node:assert/strict';
import {groupTopics,summarizeTopic,topicSimilarity,checkDraftTopics,comparePublishedBodies} from '../src/features/studio/production/model/studio-topic-insight-rules.ts';
test('topic grouping and similarity preserve explicit editorial warnings',()=>{
 const tasks=[{id:'a',title:'B1 · Job Interview',level:'B1',status:'pending'},{id:'b',title:'B1 · job  interview!',level:'B1',status:'succeeded'}];
 assert.equal(groupTopics(tasks).length,1);assert.equal(groupTopics(tasks)[0].tasks.length,2);
 assert.equal(topicSimilarity('求职面试','英语求职面试').kind,'similar');
 assert.equal(topicSimilarity('job interview','JOB INTERVIEW!').kind,'exact');
 assert.equal(topicSimilarity('job interview','travel plans').kind,'none');
 const warnings=checkDraftTopics(['job interview','job interview!'],[{topic:'Job Interview',planned:2,generated:1}]);
 assert.ok(warnings.some(w=>w.source==='draft'&&w.index===1));assert.ok(warnings.some(w=>w.source==='history'&&w.planned===2));
});
test('evidence gating excludes repeated success and distinguishes partial data',()=>{
 const a=(assetId,correct,createdAt)=>({assetId,documentId:assetId,correct,total:4,createdAt});
 const attempts=[a('a',1,'2026-12-01'),a('a',4,'2026-12-02'),a('b',4,'2026-12-01')];
 const m={lookedUp:8,baselineNew:5,recognizedNow:3,meaningFilledNow:2};
 const r=summarizeTopic(attempts,m,false);assert.equal(r.readAssets,2);assert.equal(r.correct,5);assert.equal(r.status,'promising');
 assert.equal(summarizeTopic(attempts.slice(0,2),m,false).status,'insufficient');
 assert.equal(summarizeTopic(attempts,m,true).status,'partial');
 assert.equal(summarizeTopic([a('a',0,'2026-12-01'),a('b',1,'2026-12-01')],m,false).status,'review');
 assert.equal(summarizeTopic(attempts,{...m,baselineNew:0,recognizedNow:0},false).recognitionRate,null);
});
test('body comparisons exclude same asset and short material, identify near copies',()=>{
 const text=Array.from({length:50},(_,i)=>'term'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26)).join(' ');
 const b=(assetId,documentId,body)=>({assetId,documentId,title:documentId,text:body});
 const result=comparePublishedBodies([b('a','a1',text),b('a','a2',text),b('b','b1',text.toUpperCase()+'.'),b('c','c1',text.replace('termaa','changed')),b('d','d1','short text')]);
 assert.equal(result.compared,4);assert.equal(result.totalMatches,5);
 assert.ok(result.matches.some(m=>m.kind==='exact'));assert.ok(result.matches.some(m=>m.kind==='similar'));
 assert.ok(result.matches.every(m=>!(m.a.id==='a1'&&m.b.id==='a2')));
});
