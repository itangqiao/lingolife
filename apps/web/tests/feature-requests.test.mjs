import assert from 'node:assert/strict';
import test from 'node:test';
import { vocabularyRequest } from '../src/features/vocabulary/api/words.ts';
import { createStoryStudioRequest } from '../src/features/studio/api/story.ts';

test('vocabulary keeps URL, JSON request options and response errors', async t => {
  const signal = new AbortController().signal;
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'a' }));
  const init = { method: 'PATCH', body: '{"mastery":"PASSIVE"}', signal, headers: { ignored: '1' } };
  assert.deepEqual(await vocabularyRequest('/words/a/mastery', init), { id: 'a' });
  assert.deepEqual(fetch.mock.calls[0].arguments, [
    '/api/words/a/mastery', { ...init, headers: { 'Content-Type': 'application/json' } },
  ]);
  fetch.mock.mockImplementation(async () => Response.json({ message: ['一', '二'] }, { status: 400 }));
  await assert.rejects(vocabularyRequest('/words'), { message: '一；二' });
  fetch.mock.mockImplementation(async () => Response.json({}, { status: 400 }));
  await assert.rejects(vocabularyRequest('/words'), { message: '请求失败' });
  fetch.mock.mockImplementation(async () => new Response('invalid'));
  await assert.rejects(vocabularyRequest('/words'), SyntaxError);
});

test('studio resolves fetch at call time; only undefined means GET', async t => {
  const request = createStoryStudioRequest(() => assert.fail('not forbidden'));
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ saved: true }));
  const headers = { 'Content-Type': 'application/json', 'X-Lingo-Local-Studio': '1' };
  assert.deepEqual(await request(''), { saved: true });
  assert.deepEqual(fetch.mock.calls[0].arguments, ['/api/cms/story', { method: 'GET', headers }]);
  for (const body of [null, false, 0, '', { title: '示例' }]) {
    await request('/save', body);
    assert.deepEqual(fetch.mock.calls.at(-1).arguments, [
      '/api/cms/story/save', { method: 'POST', headers, body: JSON.stringify(body) },
    ]);
  }
});

test('studio resets only the requesting editor on JSON 403; preserves parse and API errors', async t => {
  const reset = t.mock.fn();
  const request = createStoryStudioRequest(reset);
  const other = createStoryStudioRequest(() => assert.fail('wrong editor'));
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('invalid', { status: 403 }));
  await assert.rejects(request('/media'), { message: '内容服务不可用' });
  assert.equal(reset.mock.callCount(), 0);
  fetch.mock.mockImplementation(async () => Response.json({ message: ['一', '二'] }, { status: 403 }));
  await assert.rejects(request('/media'), { message: '一；二' });
  assert.equal(reset.mock.callCount(), 1);
  fetch.mock.mockImplementation(async () => Response.json({}, { status: 500 }));
  await assert.rejects(other('/media'), { message: '操作失败' });
  assert.equal(reset.mock.callCount(), 1);
});
