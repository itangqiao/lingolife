import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ref } from 'vue';
import { useCurationQueue } from '../src/features/curation/composables/useCurationQueue.ts';

const draft = (meaning, selected = false) => ({ part: 'n.', meaning, example: '', selected });
const item = id => ({ word: { id }, existingSenses: [] });

test('batch capacity charges on-page selections once and keeps server order', () => {
  const page = ref({ items: [item('b'), item('a')] });
  const drafts = ref({ a: [draft('甲')], b: [draft('乙', true), draft('丙')] });
  const selected = ref(['another page', '乙']);
  const queue = useCurationQueue(page, drafts, selected, 3, ref('all'));
  assert.equal(queue.pageSelected.value, 1);
  assert.deepEqual(queue.selectable.value, [{ wordId: 'b', index: 1 }]);
  assert.deepEqual(queue.reviewRows.value.map(row => row.wordId), ['b', 'a']);
  selected.value.push('third page');
  assert.deepEqual(queue.selectable.value, []);
  assert.equal(queue.reviewRows.value.length, 2);
});

test('dense and quick-review projections track live edits, duplicates, filters and page changes', () => {
  const page = ref(null);
  const drafts = ref({ a: [draft('甲'), draft(''), draft('乙', true)] });
  const filter = ref('attention');
  const queue = useCurationQueue(page, drafts, ref(['乙']), 100, filter);
  assert.deepEqual(queue.denseRows.value, []);
  page.value = { items: [{ word: { id: 'a' }, existingSenses: [{ part: 'n.', meaning: '甲' }] }] };
  assert.deepEqual(queue.denseCounts.value.map(x => x.count), [3, 0, 1, 2]);
  assert.deepEqual(queue.visibleDenseRows.value.map(x => x.reason), ['重复义项', '字段待完善']);
  drafts.value.a[1].meaning = '丙';
  assert.equal(queue.reviewRows.value[0].draft, drafts.value.a[1]);
  assert.deepEqual(queue.denseCounts.value.map(x => x.count), [3, 1, 1, 1]);
  filter.value = 'ready';
  assert.equal(queue.visibleDenseRows.value[0].index, 1);
  page.value = { items: [item('b')] };
  assert.deepEqual(queue.visibleDenseRows.value, []);
  assert.deepEqual(queue.reviewRows.value, []);
});
