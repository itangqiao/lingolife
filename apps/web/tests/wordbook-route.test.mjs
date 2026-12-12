import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectScope, nextTick, ref, toRefs } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { readBankFilters } from '../src/features/wordbooks/model/bank-filter-route.ts';
import { useBankFilterRoute } from '../src/features/wordbooks/composables/useBankFilterRoute.ts';

const settle = async () => {
  await nextTick();
  await new Promise(resolve => setImmediate(resolve));
};

async function setup(t, path, ready = true) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/wordbooks', name: 'banks', component: {} }, { path: '/other', name: 'other', component: {} }],
  });
  await router.push(path);
  const route = new Proxy({}, { get: (_, key) => router.currentRoute.value[key] });
  const replace = t.mock.method(router, 'replace');
  const scope = effectScope();
  t.after(() => scope.stop());
  const filters = toRefs(ref(readBankFilters({})).value);
  const loaded = ref(ready);
  const reportOpen = ref(false);
  scope.run(() => useBankFilterRoute(filters, {
    route, router, loaded, reportOpen, current: ref('a'), banks: ref([{ id: 'a' }]), pageCount: ref(3),
  }));
  await settle();
  return { router, filters, route, loaded, reportOpen, replace };
}

test('direct links hydrate before clamping; editing resets the page and preserves other parameters and hash', async t => {
  const { filters, route, reportOpen, replace } = await setup(t, '/wordbooks?x=1&x=2&scope=bank:a&q=abc&page=8#quality-results');
  assert.equal(reportOpen.value, true);
  assert.equal(filters.page.value, 3);
  assert.equal(replace.mock.callCount(), 1);
  filters.search.value = 'def';
  await settle();
  assert.equal(filters.page.value, 1);
  assert.deepEqual(route.query, { x: ['1', '2'], scope: 'bank:a', q: 'def' });
  assert.equal(route.hash, '#quality-results');
  assert.equal(replace.mock.callCount(), 2);
});

test('gaps waits for the selected bank and consumes only its own deep link once', async t => {
  const { filters, route, loaded, replace, reportOpen } = await setup(t, '/wordbooks?gaps=1&q=abc&x=ok#bank-overview', false);
  assert.equal(replace.mock.callCount(), 0);
  loaded.value = true;
  await settle();
  assert.equal(reportOpen.value, true);
  assert.equal(filters.search.value, '');
  assert.deepEqual(route.query, { x: 'ok', scope: 'bank:a' });
  assert.equal(route.hash, '#bank-overview');
  assert.equal(replace.mock.callCount(), 1);
});

test('pending replacement neither duplicates the same path nor rehydrates stale input; inactive tabs never replace', async t => {
  const { router, route, filters, replace } = await setup(t, '/wordbooks');
  const hold = Promise.withResolvers();
  const stop = router.beforeEach(() => hold.promise);
  filters.search.value = 'a';
  await settle();
  filters.search.value = 'ab';
  await settle();
  filters.search.value = 'a';
  await settle();
  assert.equal(replace.mock.callCount(), 2);
  stop();
  hold.resolve();
  await settle();
  assert.equal(filters.search.value, 'a');
  assert.equal(route.query.q, 'a');
  await router.push('/other');
  const calls = replace.mock.callCount();
  filters.search.value = 'background';
  await settle();
  assert.equal(replace.mock.callCount(), calls);
  assert.equal(route.fullPath, '/other');
});
