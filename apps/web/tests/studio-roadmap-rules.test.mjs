import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadmap,milestoneProgress} from '../src/features/studio/model/studio-roadmap-rules.ts';
const word=(id,level,extra={})=>({id,level,role:'new',matchable:true,bodyAssets:0,listedAssets:0,generated:false,...extra});
const policies=[{level:'A2',count:6,reviewRatio:.5,mode:'consolidate'},{level:'B1',count:8,reviewRatio:.3,mode:'maintain'}];
const evidence={attempts:12,validCandidates:8,limited:false};
test('candidate backlog is distinct from new production gaps; stages deduplicate words',()=>{
 const rows=[word('a','A2',{bodyAssets:1,listedAssets:1}),word('b','A2',{generated:true}),word('c','A2'),word('c','B1'),word('d','B1',{matchable:false}),...Array.from({length:7},(_,i)=>word('b'+i,'B1'))];
 const r=buildRoadmap(rows,policies,2,evidence);
 assert.equal(r.stages[0].candidateOnly,1);assert.equal(r.stages[0].newSlots,3);assert.equal(r.stages[0].articles,1);
 assert.equal(r.stages[1].eligible,8);assert.equal(r.stages[1].freshGaps,7);assert.equal(r.stages[1].articles,2);
 assert.equal(r.total.eligible,11);assert.equal(r.total.freshGaps,8);assert.equal(r.total.articles,3);assert.equal(r.total.weeks,2);assert.equal(r.total.attemptEstimate,5);
});
test('empty pools and insufficient production evidence are handled explicitly',()=>{
 const r=buildRoadmap([],policies,6,{...evidence,limited:true});assert.equal(r.total.articles,0);assert.equal(r.total.attemptEstimate,null);
 assert.equal(buildRoadmap([],policies,6,{attempts:3,validCandidates:2,limited:false}).total.attemptEstimate,null);
 assert.throws(()=>buildRoadmap([],policies,0,evidence));
 assert.throws(()=>buildRoadmap([], [{level:'B1',count:12,reviewRatio:.3,mode:'maintain'}],6,evidence));
});
test('headword milestones remain independent and absent snapshots stay unknown',()=>{
 const rows=milestoneProgress(2350);assert.deepEqual(rows.map(r=>r.remaining),[0,650,2650,5650,7650]);assert.equal(rows[0].percent,100);assert.equal(rows[4].percent,23.5);
 assert.ok(milestoneProgress(null).every(r=>r.remaining===null&&r.percent===null));
});
