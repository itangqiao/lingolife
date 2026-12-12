import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBatchPlan,canRunTask,canRecoverTask,savedTopicMatching} from '../src/features/studio/production/model/studio-batch-rules.ts';
const plan={id:'12345678-1234-4123-8123-123456789abc',title:'Daily reading',provider:'codex',mode:'reading',levels:['A2','B1'],topics:['Work','Travel'],requirements:'Coherent reading'};
test('plan builds exact level-topic matrix and rejects duplicates or excessive work',()=>{
 const {tasks}=buildBatchPlan(plan);
 assert.deepEqual(tasks.map(t=>[t.ordinal,t.level,t.title]),[[0,'A2','A2 · Work'],[1,'A2','A2 · Travel'],[2,'B1','B1 · Work'],[3,'B1','B1 · Travel']]);
 assert.throws(()=>buildBatchPlan({...plan,topics:['Work',' work ']}));
 assert.throws(()=>buildBatchPlan({...plan,topics:Array.from({length:7},(_,i)=>'Topic '+i)}));
 assert.throws(()=>buildBatchPlan({...plan,levels:['A2','A2']}));
});
test('retries are bounded and only stale running tasks can be recovered',()=>{
 assert.equal(canRunTask('pending',0),true);assert.equal(canRunTask('failed',4),true);
 assert.equal(canRunTask('failed',5),false);assert.equal(canRunTask('running',1),false);assert.equal(canRunTask('succeeded',1),false);
 const time='2026-12-10T00:00:00Z',now=Date.parse(time);
 assert.equal(canRecoverTask('running',time,now+599999),false);assert.equal(canRecoverTask('running',time,now+600000),true);
 assert.equal(canRecoverTask('succeeded',time,now+600000),false);
});

test('adaptive reading is explicit, only with a reading target pool, and part of plan identity',()=>{
 const base={...plan,targetBankId:'bank',targetCount:8,reuseHistory:true};
 assert.equal(buildBatchPlan({...base,adaptiveReading:true}).plan.adaptiveReading,true);
 assert.equal(buildBatchPlan(base).plan.adaptiveReading,undefined);
 assert.throws(()=>buildBatchPlan({...plan,adaptiveReading:true}));
 assert.throws(()=>buildBatchPlan({...base,mode:'cards',adaptiveReading:true}));
 assert.throws(()=>buildBatchPlan({...base,adaptiveReading:'true'}));
});

test('topic matching false canonicalizes to omission and true requires persisted evidence',()=>{
 const base={...plan,targetBankId:'bank',targetCount:8};
 assert.deepEqual(buildBatchPlan({...base,matchTopics:false}).plan,buildBatchPlan(base).plan);
 assert.equal(buildBatchPlan({...base,matchTopics:true}).plan.matchTopics,true);
 assert.throws(()=>buildBatchPlan({...plan,matchTopics:true}));
 assert.equal(savedTopicMatching([{targets:[{id:'a',topicHint:null}]}]),true);
 assert.equal(savedTopicMatching([{targets:[{id:'a'}]}]),false);
 assert.equal(savedTopicMatching([{targets:[{id:'a',topicHint:null}]},{targets:[]}]),false);
 assert.equal(savedTopicMatching([]),false);
});

test('continuous reading plans require one level, a premise and ordered 2–8 chapters',()=>{
 const raw={...plan,levels:['B1'],seriesPremise:'Alex moves to a new city'};
 const series=buildBatchPlan(raw);assert.equal(series.plan.seriesPremise,raw.seriesPremise);assert.ok(series.tasks[1].prompt.includes('上一章候选'));
 assert.throws(()=>buildBatchPlan({...raw,levels:['A2','B1']}));assert.throws(()=>buildBatchPlan({...raw,topics:['One']}));assert.throws(()=>buildBatchPlan({...raw,seriesPremise:' '}));assert.throws(()=>buildBatchPlan({...raw,mode:'exercise'}));assert.equal(buildBatchPlan(plan).plan.seriesPremise,undefined);
});

test('series canon is optional, fixed in every chapter prompt, and rejected outside courses',()=>{
 const series={...plan,levels:['B1'],seriesPremise:'New city',seriesCanon:{characters:[{name:'Alex',role:'Developer',facts:'New in town'}],setting:'City',rules:'Alex starts work in chapter two'}};
 const result=buildBatchPlan(series);assert.deepEqual(result.plan.seriesCanon,series.seriesCanon);assert.ok(result.tasks.every(t=>t.prompt.includes('Alex starts work in chapter two')));
 assert.throws(()=>buildBatchPlan({...series,seriesPremise:undefined}));assert.throws(()=>buildBatchPlan({...series,topics:Array.from({length:8},(_,i)=>i+'x'.repeat(159)),requirements:'x'.repeat(1800),seriesCanon:{...series.seriesCanon,rules:'x'.repeat(300),setting:'x'.repeat(200),characters:[{name:'Alex',role:'Developer',facts:'x'.repeat(160)}]}}));
 assert.equal(buildBatchPlan(plan).plan.seriesCanon,undefined);
});

test('card plans accept target pools but reject reading-only policies',()=>{const raw={...plan,mode:'cards',targetBankId:'bank',targetCount:8};assert.equal(buildBatchPlan(raw).plan.targetCount,8);for(const policy of ['reuseHistory','adaptiveReading','prioritizeGaps','matchTopics'])assert.throws(()=>buildBatchPlan({...raw,[policy]:true}));assert.throws(()=>buildBatchPlan({...raw,mode:'exercise'}));});
