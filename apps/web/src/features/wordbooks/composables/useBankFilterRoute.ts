import { nextTick, watch, type Ref } from 'vue';
import type { LocationQueryRaw, RouteLocationNormalizedLoaded, Router } from 'vue-router';
import { bankFilterKeys, bankFilterQuery, readBankFilters, type BankFilters } from '../model/bank-filter-route.ts';

type FilterRefs = { [K in keyof BankFilters]: Ref<BankFilters[K]> };
type Context = {
  route: RouteLocationNormalizedLoaded;
  router: Pick<Router, 'resolve' | 'replace'>;
  loaded: Readonly<Ref<boolean>>;
  banks: Readonly<Ref<readonly { id: string }[]>>;
  current: Readonly<Ref<string | null>>;
  pageCount: Readonly<Ref<number>>;
  reportOpen: Ref<boolean>;
};

export function useBankFilterRoute(filters: FilterRefs, context: Context) {
  const { route, router, loaded, banks, current, pageCount, reportOpen } = context;
  const { scope, mastery, search, part, missing, quality, pos, page } = filters;
  const criteria = [scope, mastery, search, part, missing, quality, pos] as const;
  const pending = new Set<string>();
  let hydrating = false;

  watch(criteria, () => {
    if (!hydrating) page.value = 1;
  }, { flush: 'sync' });
  watch(pageCount, count => {
    if (loaded.value) page.value = Math.min(page.value, count);
  });

  function sync() {
    if (route.name !== 'banks' || !loaded.value) return;
    const query: LocationQueryRaw = { ...route.query };
    for (const key of bankFilterKeys) delete query[key];
    delete query.gaps;
    Object.assign(query, bankFilterQuery({
      scope: scope.value, mastery: mastery.value, search: search.value,
      part: part.value, missing: missing.value, pos: pos.value,
      quality: quality.value, page: page.value,
    }));
    const target = { name: 'banks', query, hash: route.hash };
    const path = router.resolve(target).fullPath;
    if (path === route.fullPath || pending.has(path)) return;
    pending.add(path);
    void router.replace(target).catch(() => {}).finally(() => pending.delete(path));
  }

  function clamp() {
    if (scope.value.startsWith('bank:') && !banks.value.some(bank => 'bank:' + bank.id === scope.value)) {
      scope.value = 'all';
    }
    page.value = Math.min(page.value, pageCount.value);
  }

  function hydrate() {
    if (route.name !== 'banks') return;
    if (bankFilterKeys.some(key => route.query[key] !== undefined)
      || ['#bank-overview', '#quality-results'].includes(route.hash)) reportOpen.value = true;
    hydrating = true;
    try {
      const gaps = route.query.gaps === '1' && loaded.value;
      if (gaps) reportOpen.value = true;
      const values = readBankFilters(gaps ? {} : route.query);
      scope.value = gaps && current.value ? 'bank:' + current.value : values.scope;
      mastery.value = values.mastery;
      search.value = values.search;
      part.value = values.part;
      missing.value = values.missing;
      pos.value = values.pos;
      quality.value = values.quality;
      page.value = values.page;
      if (loaded.value) clamp();
    } finally {
      hydrating = false;
    }
    void nextTick(sync);
  }

  watch(() => [route.name, route.query], () => {
    // An older local replace must not overwrite a more recent edit.
    if (route.name === 'banks' && pending.has(route.fullPath)) {
      void nextTick(sync);
      return;
    }
    hydrate();
  }, { immediate: true, flush: 'sync' });
  watch(loaded, () => {
    if (!loaded.value || route.name !== 'banks') return;
    if (route.query.gaps === '1') hydrate();
    else {
      clamp();
      void nextTick(sync);
    }
  });
  watch([...criteria, page], sync, { flush: 'post' });
}
