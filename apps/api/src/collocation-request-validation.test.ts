import test from 'node:test';
import assert from 'node:assert/strict';
import { assertCollocationScope, assertFeedbackRequest, productionHistoryQuery } from './modules/collocations/request-validation';

test('collocation scope preserves optional identifiers, length boundary and error order', () => {
  assertCollocationScope();
  assertCollocationScope('a'.repeat(100), 's'.repeat(100));
  assert.throws(() => assertCollocationScope('', ''), /无效词库/);
  assert.throws(() => assertCollocationScope('a'.repeat(101)), /无效词库/);
  assert.throws(() => assertCollocationScope(undefined, 's'.repeat(101)), /无效义项/);
});

test('production history keeps page defaults and combines both filters', () => {
  assert.deepEqual(productionHistoryQuery(), { page: 1, filter: { category: undefined, pending: false } });
  assert.deepEqual(productionHistoryQuery('100000', 'grammar', 'true'), {
    page: 100000, filter: { category: 'grammar', pending: true },
  });
  assert.equal(productionHistoryQuery('2', undefined, 'false').filter.pending, false);
});

test('production history rejects invalid filters in page, category, pending order', () => {
  for (const page of ['0', '1.5', '100001', 'none']) {
    assert.throws(() => productionHistoryQuery(page, 'bad', '1'), /无效页码/);
  }
  assert.throws(() => productionHistoryQuery('1', 'bad', '1'), /无效问题类别/);
  assert.throws(() => productionHistoryQuery('1', 'grammar', '1'), /无效改写筛选/);
});

test('feedback validates origin before JSON content type and preserves HTTP status', () => {
  for (const origin of [undefined, 'http://localhost:5173', 'http://127.0.0.1:5173']) {
    assertFeedbackRequest(origin, 'Application/JSON; charset=utf-8');
  }
  assert.throws(() => assertFeedbackRequest('https://test.invalid'), {
    status: 403, message: '不允许此来源访问模型服务',
  });
  assert.throws(() => assertFeedbackRequest(undefined, 'text/plain'), {
    status: 400, message: '请使用 JSON 请求',
  });
});
