import { decodePractice, practiceKey } from '../../studio/interactive/composables/usePracticeDraft.ts';

export type ExerciseRef = { id: string; version: number };
type Detail = ExerciseRef & { title: string; level: string; questions: { options: string[] }[] };
export type ResumeItem = ExerciseRef & {
  title: string; level: string; answered: number; total: number; locked: boolean;
};

// Read only local exercise drafts. Never request a path supplied by a storage key.
export async function discoverExercises(
  storage: Pick<Storage, 'length' | 'key' | 'getItem'>,
  catalog: () => Promise<ExerciseRef[]>,
  detail: (id: string) => Promise<Detail>,
) {
  const keys = new Set<string>();
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith('lingolife.practice.v1:exercise:')) keys.add(key);
  }
  const items: ResumeItem[] = [];
  const warnings = new Set<string>();
  if (keys.size) {
    for (const entry of await catalog()) {
      const key = practiceKey({ kind: 'exercise', id: entry.id, version: entry.version, questions: [] });
      if (!keys.delete(key)) continue;
      try {
        const current = await detail(entry.id);
        if (current.id !== entry.id || current.version !== entry.version) {
          warnings.add('题组版本已变化，请刷新后再试。');
          continue;
        }
        const raw = storage.getItem(key);
        if (raw === null) continue;
        const draft = decodePractice(raw, { ...current, kind: 'exercise' });
        items.push({ id: current.id, version: current.version, title: current.title,
          level: current.level, answered: Object.keys(draft.answers).length,
          total: current.questions.length, locked: draft.locked });
      } catch {
        warnings.add('部分草稿或题组无法读取，原记录未修改。');
      }
    }
    if (keys.size) warnings.add('部分草稿无法匹配当前题库，可能已换版或下架。原记录未修改。');
  }
  return { items, warnings: [...warnings] };
}
