import { computed, type Ref } from 'vue';
import {
  denseDraftRows, filterDenseDraftRows, planBatchSelection, reviewDrafts,
  type CurationDraft, type DenseDraftFilter,
} from '../model/curation-batch.ts';

type PageItem = {
  word: { id: string };
  existingSenses: readonly { part: string; meaning: string }[];
};

const filters = [
  { value: 'all', label: '全部' },
  { value: 'ready', label: '待核对' },
  { value: 'selected', label: '已选' },
  { value: 'attention', label: '待修正' },
] as const;

// Project the same live drafts into batch, quick-review and dense views.
// The panel remains responsible for edits, storage and submit guards.
export function useCurationQueue(
  page: Readonly<Ref<{ items: readonly PageItem[] } | null>>,
  drafts: Readonly<Ref<Record<string, CurationDraft[]>>>,
  selected: Readonly<Ref<readonly unknown[]>>,
  batchLimit: number,
  denseFilter: Readonly<Ref<DenseDraftFilter>>,
) {
  const rows = computed(() => (page.value?.items || []).map(item => ({
    wordId: item.word.id,
    drafts: drafts.value[item.word.id] || [],
    existing: item.existingSenses,
  })));

  const pageSelected = computed(() => Object.values(drafts.value)
    .reduce((total, group) => total + group.filter(draft => draft.selected).length, 0));
  // planBatchSelection already deducts selections on this page.
  const selectable = computed(() => planBatchSelection(
    rows.value, Math.max(0, batchLimit - selected.value.length + pageSelected.value),
  ));
  const reviewRows = computed(() => reviewDrafts(rows.value));
  const denseRows = computed(() => denseDraftRows(rows.value));
  const denseCounts = computed(() => filters.map(option => ({
    ...option, count: filterDenseDraftRows(denseRows.value, option.value).length,
  })));
  const visibleDenseRows = computed(() => filterDenseDraftRows(denseRows.value, denseFilter.value));
  return { pageSelected, selectable, reviewRows, denseRows, denseCounts, visibleDenseRows };
}
