import { computed, type Ref } from 'vue';
import type { Word, Activity } from './useProgressSources.ts';

const stages = [
  {key:'NEW',label:'生词',stars:'0 星',color:'#aeb9c9'},
  {key:'PASSIVE',label:'认识',stars:'1 星',color:'#8397dc'},
  {key:'LEARNING',label:'正在运用',stars:'2 星',color:'#5268d8'},
  {key:'ACTIVE',label:'主动使用',stars:'3 星',color:'#28856e'},
];

export function dayLabel(date: string) {
  return date.slice(5).replace('-', '/');
}

export function useOverviewMetrics(words: Ref<Word[]>, activity: Ref<Activity | null>) {
  const groups = computed(() => stages.map(stage => ({
    ...stage, count: words.value.filter(word => word.mastery === stage.key).length,
  })));
  const known = computed(() => words.value.filter(word => word.mastery !== 'NEW').length);
  const knownPercent = computed(() => words.value.length ? Math.round(100 * known.value / words.value.length) : 0);
  const days = computed(() => activity.value?.days ?? []);
  const max = computed(() => Math.max(1, ...days.value.map(day => day.practice + day.review)));
  const weeklyTotal = computed(() => days.value.reduce((total, day) => total + day.practice + day.review, 0));
  return { groups, known, knownPercent, days, max, weeklyTotal };
}
