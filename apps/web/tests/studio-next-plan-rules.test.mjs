import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendNextPlan} from '../src/features/studio/production/model/studio-next-plan-rules.ts';
import {topicSimilarity} from '../src/features/studio/production/model/studio-topic-insight-rules.ts';
const evidence={eligible:80,uncovered:40,uncoveredFresh:30,targetCount:8,reviewRatio:.3,providerAttempts:12,providerValid:10,pending:0,running:0,unansweredAssets:0,coverageLimited:false,topicsLimited:false,efficiencyLimited:false};
const catalog=[{domain:'A',topic:'Job interview'},{domain:'A',topic:'Team conflict'},{domain:'B',topic:'Travel planning'},{domain:'C',topic:'Housing contract'}];
test('recommend distinct unused topics, prefer domains with positive exact history',()=>{
 const r=recommendNextPlan(evidence,[{topic:'Job Interview!',status:'promising',planned:1}],3,topicSimilarity,catalog);
 assert.deepEqual(r.topics.map(t=>t.topic),['Team conflict','Travel planning','Housing contract']);assert.equal(r.budget,3);
 assert.equal(new Set(r.topics.map(t=>t.domain)).size,3);
});
test('backlog, low output, and small pools constrain proposal; partial evidence is explicit',()=>{
 const r=recommendNextPlan({...evidence,pending:4,providerValid:3},[],6,topicSimilarity);assert.equal(r.budget,2);assert.ok(r.reasons.length>=2);
 assert.equal(recommendNextPlan({...evidence,eligible:1},[],6,topicSimilarity).budget,1);
 assert.equal(recommendNextPlan({...evidence,eligible:0},[],6,topicSimilarity).budget,0);
 assert.equal(recommendNextPlan({...evidence,uncovered:0},[],6,topicSimilarity).budget,1);
 assert.equal(recommendNextPlan({...evidence,coverageLimited:true,uncovered:0},[],6,topicSimilarity).budget,6);
 assert.equal(recommendNextPlan({...evidence,efficiencyLimited:true,pending:20,providerValid:0},[],6,topicSimilarity).budget,6);
});
test('catalog exhaustion stays explicit and does not reinsert historical names',()=>{
 const r=recommendNextPlan(evidence,catalog.map(c=>({topic:c.topic,status:'observed',planned:1})),4,topicSimilarity,catalog);assert.equal(r.budget,0);assert.equal(r.exhausted,true);
 assert.throws(()=>recommendNextPlan(evidence,[],7,topicSimilarity));
});
