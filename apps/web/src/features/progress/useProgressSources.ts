import { ref } from 'vue';
import { getRecurrence, type RecurrenceSummary } from '../learning/recurrence.ts';

export type Word={id:string;mastery:string;part:string;meaning:string};
type Stats={completed:number;correct:number;schedules:{reviews:number}[]};
type Day={date:string;practice:number;review:number};
export type Activity={days:Day[];chats:number;legacyChats:number;historyRestored:boolean};

async function get<T>(path: string): Promise<T> {
  const response = await fetch('/api' + path);
  if (!response.ok) throw Error('服务暂不可用，请确认数据库已升级');
  return response.json();
}

export function useProgressSources() {
  const words = ref<Word[]>([]);
  const wordsReady = ref(false);
  const stats = ref<Stats>({ completed: 0, correct: 0, schedules: [] });
  const activity = ref<Activity | null>(null);
  const choices = ref(0);
  const error = ref('');
  const busy = ref(false);
  const recurrence = ref<RecurrenceSummary | null>(null);
  const recurrenceError = ref('');
  const lifeStats = ref<{ completed: number; correct: number } | null>(null);

  let secondaryEpoch = 0;

  async function refreshLife(epoch: number) {
    try {
      const result = await get<{ completed: number; correct: number }>('/life-events/stats');
      if (epoch === secondaryEpoch) lifeStats.value = result;
    } catch {
      if (epoch === secondaryEpoch) lifeStats.value = null;
    }
  }

  async function refreshRecurrence(epoch: number) {
    try {
      const result = await getRecurrence();
      if (epoch !== secondaryEpoch) return;
      recurrence.value = result;
      recurrenceError.value = '';
    } catch (e) {
      if (epoch === secondaryEpoch) recurrenceError.value = (e as Error).message;
    }
  }

  async function refresh() {
    if (busy.value) return;
    // Secondary panels do not hold up the overview or its retry button.
    const epoch = ++secondaryEpoch;
    void refreshRecurrence(epoch);
    void refreshLife(epoch);
    busy.value = true;
    error.value = '';
    try {
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const [w, s, a, j] = await Promise.allSettled([
        get<Word[]>('/words'),
        get<Stats>('/practice'),
        get<Activity>('/activity?timeZone=' + encodeURIComponent(zone)),
        get<{ choices: number }>('/journey'),
      ]);
      // Keep the last successful value for each unavailable source.
      if (w.status === 'fulfilled') {
        wordsReady.value = true;
        words.value = w.value;
      }
      if (s.status === 'fulfilled') stats.value = s.value;
      if (a.status === 'fulfilled') activity.value = a.value;
      if (j.status === 'fulfilled') choices.value = j.value.choices;
      const failed = [
        w.status === 'rejected' ? '词汇' : '',
        s.status === 'rejected' ? '练习统计' : '',
        a.status === 'rejected' ? '学习活动' : '',
        j.status === 'rejected' ? '剧情记录' : '',
      ].filter(Boolean);
      if (failed.length) error.value = failed.join('、') + '暂时无法读取，可重试。';
    } finally {
      busy.value = false;
    }
  }

  return { words, wordsReady, stats, activity, choices, error, busy, recurrence, recurrenceError, lifeStats, refresh };
}
