import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { useProgressSources } from '../src/features/progress/composables/useProgressSources.ts';
import { dayLabel, useOverviewMetrics } from '../src/features/progress/composables/useOverviewMetrics.ts';

test('overview reacts to mastery and local daily totals, including an empty chart', () => {
  const { words, activity } = useProgressSources();
  const metrics = useOverviewMetrics(words, activity);
  assert.equal(metrics.knownPercent.value, 0);
  assert.equal(metrics.max.value, 1);
  words.value = ['NEW', 'NEW', 'PASSIVE', 'LEARNING', 'ACTIVE', 'ACTIVE'].map(mastery => ({ mastery }));
  assert.deepEqual(metrics.groups.value.map(g => g.count), [2, 1, 1, 2]);
  assert.equal(metrics.knownPercent.value, 67);
  activity.value = { days: [
    { date: '2026-12-31', practice: 3, review: 4 },
    { date: '2027-01-01', practice: 1, review: 2 },
  ] };
  assert.equal(metrics.max.value, 7);
  assert.equal(metrics.weeklyTotal.value, 10);
  assert.equal(dayLabel(metrics.days.value[1].date), '01/01');
});

test('refresh coalesces clicks, reports unavailable data and retains previous successful sources', async t => {
  const state = useProgressSources();
  let failures = new Set(['/api/words']);
  let choices = 1;
  const fetch = t.mock.method(globalThis, 'fetch', async path => {
    if (failures.has(path)) return new Response(null, { status: 503 });
    if (path === '/api/words') return Response.json([{ id: 'word' }]);
    if (path === '/api/journey') return Response.json({ choices });
    return Response.json({});
  });
  await Promise.all([state.refresh(), state.refresh()]);
  assert.equal(fetch.mock.callCount(), 6);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  assert.ok(fetch.mock.calls.some(c => c.arguments[0] === '/api/activity?timeZone=' + encodeURIComponent(zone)));
  assert.equal(state.wordsReady.value, false);
  assert.equal(state.error.value, '词汇暂时无法读取，可重试。');
  failures.clear();
  await state.refresh();
  assert.equal(state.error.value, '');
  assert.equal(state.wordsReady.value, true);
  failures = new Set(['/api/words', '/api/practice']);
  choices = 2;
  await state.refresh();
  assert.equal(state.words.value[0].id, 'word');
  assert.equal(state.choices.value, 2);
  assert.equal(state.error.value, '词汇、练习统计暂时无法读取，可重试。');
  assert.equal(state.busy.value, false);
});

for (const staleFailure of [false, true]) {
  test(`older secondary ${staleFailure ? 'errors' : 'results'} cannot replace a newer refresh`, async t => {
    const state = useProgressSources();
    const old = Promise.withResolvers();
    let first = true;
    t.mock.method(globalThis, 'fetch', async path => {
      if (path === '/api/recurrence' || path === '/api/life-events/stats') {
        const requestIsOld = first;
        if (requestIsOld) {
          await old.promise;
          if (staleFailure) return new Response(null, { status: 503 });
        }
        const count = requestIsOld ? 1 : 2;
        return Response.json(path === '/api/recurrence'
          ? { distinctWords: count }
          : { completed: count, correct: count });
      }
      return Response.json(path === '/api/words' ? [] : {});
    });

    await state.refresh();
    assert.equal(state.busy.value, false);
    first = false;
    await state.refresh();
    await new Promise(resolve => setImmediate(resolve));
    const read = () => [state.lifeStats.value?.completed, state.recurrence.value?.distinctWords, state.recurrenceError.value];
    assert.deepEqual(read(), [2, 2, '']);
    old.resolve();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(read(), [2, 2, '']);
  });
}
