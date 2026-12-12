import assert from 'node:assert/strict';
import test from 'node:test';
import { readActivityWeek } from './modules/progress/activity-week';

function activityReader(history: unknown) {
  const queries: unknown[] = [];
  const db = {
    practiceAttempt: { findMany: async (query: unknown) => {
      queries.push(query);
      return [
        { createdAt: new Date('2026-10-25T23:59:59Z'), kind: 'choice' },
        { createdAt: new Date('2026-11-01T05:30:00Z'), kind: 'review' },
        { createdAt: new Date('2026-11-01T06:30:00Z'), kind: 'meaning' },
      ];
    } },
    chatMessage: { count: async (query: unknown) => { queries.push(query); return 3; } },
    legacyLearningHistory: { findUnique: async (query: unknown) => { queries.push(query); return history; } },
  } as unknown as Parameters<typeof readActivityWeek>[0];
  return { db, queries };
}

test('activity fetches a padded window but reports seven local dates and separate chat totals', async () => {
  const now = new Date('2026-11-01T09:00:00Z');
  const { db, queries } = activityReader({
    chatCount: 5, daily: [{ date: '2026-11-01', practice: 2, review: 4 }],
  });
  const { days, ...totals } = await readActivityWeek(db, 'America/New_York', now);
  assert.deepEqual(queries, [
    { where: { createdAt: { gte: new Date('2026-10-24T09:00:00Z'), lte: now } }, select: { createdAt: true, kind: true } },
    { where: { role: 'user' } },
    { where: { id: 1 } },
  ]);
  assert.deepEqual(totals, { chats: 3, legacyChats: 5, historyRestored: true });
  assert.equal(days.length, 7);
  assert.equal(days[0].date, '2026-10-26');
  assert.ok(days.slice(0, 6).every(day => day.practice === 0 && day.review === 0));
  assert.deepEqual(days[6], { date: '2026-11-01', practice: 3, review: 5 });
});

test('an imported history with zero chats is distinct from no import', async () => {
  for (const history of [null, { chatCount: 0, daily: null }]) {
    const { db } = activityReader(history);
    const result = await readActivityWeek(db, 'UTC', new Date('2026-11-01T09:00:00Z'));
    assert.equal(result.historyRestored, history !== null);
    assert.equal(result.legacyChats, 0);
    assert.equal(result.chats, 3);
  }
});
