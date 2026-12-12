import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeCollocationDiagnostics } from './collocation-diagnostics';
import { createEmptyCard } from 'ts-fsrs';
import { scheduleSense } from '../vocabulary/senses/sense-srs';
const now=new Date('2026-12-09T00:00:00Z');
const row={id:'c',version:2,fingerprint:'f',senseFingerprint:'s',archivedAt:null,reviewCard:null,reviewDueAt:null};
const group={collocationId:'c',collocationVersion:2,collocationFingerprint:'f',senseFingerprint:'s',mode:'cloze',correct:true,_count:{_all:3},_max:{answeredAt:now}};
test('separate current mode scores from older versions and unanswered attempts',()=>{
 const result=summarizeCollocationDiagnostics([row],[group,{...group,mode:'recall',correct:false,_count:{_all:1}},{...group,collocationVersion:1},{...group,correct:null},{...group,collocationFingerprint:'old'}],false,now);
 const d=result.items[0].diagnostic;
 assert.equal(d.cloze.accuracy,1);assert.equal(d.recall.accuracy,0);assert.equal(d.historicalAttempts,6);assert.equal(d.memory,null);assert.equal(result.summary.recallPracticed,1);assert.equal(result.summary.newCount,1);
});
test('real FSRS snapshot remains independent of unanswered scores and archived scope',()=>{
 const card=scheduleSense(createEmptyCard(now),3,now);
 const reviewed={...row,reviewCard:JSON.parse(JSON.stringify(card)),reviewDueAt:card.due};
 const report=summarizeCollocationDiagnostics([reviewed],[],false,now);
 assert.equal(report.items[0].diagnostic.recall.accuracy,null);
 assert.ok(report.items[0].diagnostic.memory);
 assert.equal(report.summary.scheduled,1);
 const paused=summarizeCollocationDiagnostics([reviewed],[],true,now);
 assert.equal(paused.items[0].diagnostic.status,'paused');assert.equal(paused.summary.active,0);
 assert.equal(summarizeCollocationDiagnostics([reviewed],[],false,card.due).summary.due,1);
});
