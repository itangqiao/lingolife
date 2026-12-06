import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReviewGrade, scheduleReview } from './review';
const now = new Date('2026-12-06T00:00:00Z');
test('remember advances through the original intervals and caps at 30 days', () => {
  for (const [previous, next, days] of [[0,1,3],[1,2,7],[2,3,14],[3,4,30],[4,4,30]]) {
    const result = scheduleReview(previous, ReviewGrade.REMEMBER, now);
    assert.equal(result.reviewStep, next);
    assert.equal(result.reviewDue.getTime() - now.getTime(), days * 86400000);
  }
});
test('again resets to one day without altering the input date', () => {
  const result = scheduleReview(4, ReviewGrade.AGAIN, now);
  assert.equal(result.reviewStep, 0);
  assert.equal(result.reviewDue.toISOString(), '2026-12-07T00:00:00.000Z');
  assert.equal(now.toISOString(), '2026-12-06T00:00:00.000Z');
});
