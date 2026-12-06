export enum ReviewGrade { AGAIN = 'again', REMEMBER = 'remember' }
const intervals = [1, 3, 7, 14, 30];
export function scheduleReview(previousStep: number, grade: ReviewGrade, now = new Date()) {
  const current = Math.max(0, Math.min(4, Math.trunc(previousStep) || 0));
  const reviewStep = grade === ReviewGrade.AGAIN ? 0 : Math.min(4, current + 1);
  const days = intervals[reviewStep];
  return { reviewStep, reviewDue: new Date(now.getTime() + days * 86400000) };
}
