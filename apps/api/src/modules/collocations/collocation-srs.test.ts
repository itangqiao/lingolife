import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewEligible,reviewOrder } from './collocation-srs';
const now=new Date('2026-12-09T00:00:00Z'),past=new Date('2026-12-08T00:00:00Z'),future=new Date('2026-12-10T00:00:00Z');
test('review eligibility excludes archived or stale senses and allows no example',()=>{
 const row={archivedAt:null,senseFingerprint:'s',phrase:'make a decision',meaning:'做决定',sense:{fingerprint:'s',archivedAt:null}};
 assert.equal(reviewEligible(row),true);
 assert.equal(reviewEligible({...row,senseFingerprint:'old'}),false);
 assert.equal(reviewEligible({...row,archivedAt:now}),false);
 assert.equal(reviewEligible({...row,sense:{...row.sense,archivedAt:now}}),false);
 assert.equal(reviewEligible({...row,meaning:' '}),false);
});
test('review order prioritizes due then new, excludes future and reports totals',()=>{
 const rows=[{id:'new',reviewDueAt:null,createdAt:past},{id:'future',reviewDueAt:future,createdAt:past},{id:'due',reviewDueAt:now,createdAt:past},{id:'overdue',reviewDueAt:past,createdAt:now}];
 const q=reviewOrder(rows,now,3);
 assert.deepEqual(q.items.map(r=>r.id),['overdue','due','new']);
 assert.equal(q.due,2);assert.equal(q.newCount,1);assert.equal(q.upcoming,1);assert.equal(q.nextDueAt,future);
 assert.deepEqual(reviewOrder(rows,now,1).items.map(r=>r.id),['overdue']);
});
