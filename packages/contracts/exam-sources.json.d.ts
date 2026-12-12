export type ExamSource = {
  readonly id: 'liu-2025' | 'tang-2025' | 'red-2025' | 'ielts-core' | 'ielts-reading' | 'ielts-duck';
  readonly exam: 'graduate' | 'ielts';
  readonly title: string;
  readonly sha: string;
  readonly rows: number;
  readonly unique: number;
};

declare const examSources: readonly ExamSource[];
export default examSources;
