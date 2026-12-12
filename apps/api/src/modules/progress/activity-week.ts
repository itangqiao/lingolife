import type { Database } from '../../infrastructure/database';
import { makeActivityWeek, readDaily } from '../../learning-history';

type ActivityReader = Pick<Database, 'practiceAttempt' | 'chatMessage' | 'legacyLearningHistory'>;

// Fetch a padded window; only makeActivityWeek decides which local dates count.
const attemptWindowMs = 8 * 86_400_000;

export async function readActivityWeek(db: ActivityReader, timeZone: string, now: Date) {
  const [attempts, chats, history] = await Promise.all([
    db.practiceAttempt.findMany({
      where: { createdAt: { gte: new Date(now.getTime() - attemptWindowMs), lte: now } },
      select: { createdAt: true, kind: true },
    }),
    db.chatMessage.count({ where: { role: 'user' } }),
    db.legacyLearningHistory.findUnique({ where: { id: 1 } }),
  ]);

  return {
    days: makeActivityWeek(now, timeZone, attempts, readDaily(history?.daily)),
    chats,
    legacyChats: history?.chatCount ?? 0,
    historyRestored: !!history,
  };
}
