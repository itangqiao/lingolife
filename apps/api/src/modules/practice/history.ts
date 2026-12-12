type Attempt = { wordId: string; kind: string; correct: boolean };
type LegacyHistory = { practiceCompleted: number; practiceCorrect: number; mistakes: unknown };

// The caller orders by createdAt DESC, id DESC. Only the newest non-review
// attempt for each word can override an imported mistake.
export function summarizePractice(newestFirst: readonly Attempt[], history: LegacyHistory | null) {
  const latest = new Map<string, boolean>();
  let completed = history?.practiceCompleted ?? 0;
  let correct = history?.practiceCorrect ?? 0;

  for (const attempt of newestFirst) {
    if (attempt.kind === 'review') continue;
    completed++;
    if (attempt.correct) correct++;
    if (!latest.has(attempt.wordId)) latest.set(attempt.wordId, attempt.correct);
  }

  if (Array.isArray(history?.mistakes)) {
    for (const id of history.mistakes) {
      if (typeof id === 'string' && !latest.has(id)) latest.set(id, false);
    }
  }

  const mistakes = [...latest].filter(([, ok]) => !ok).map(([id]) => id);
  return { mistakes, completed, correct };
}

const reviewDays = [1, 3, 7, 14, 30] as const;

// A correct answer advances before selecting the interval, including the first review.
export function nextReview(previousStep: number | undefined, correct: boolean, now: number) {
  const step = correct ? Math.min(reviewDays.length - 1, (previousStep || 0) + 1) : 0;
  return { step, dueAt: new Date(now + reviewDays[step] * 86_400_000) };
}
