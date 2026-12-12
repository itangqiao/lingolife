// Source checkouts and built releases both read the same pinned metadata.
// The build places the JSON beside this file so dist remains self-contained.
import type sources from '../../../packages/contracts/exam-sources.json';

export const examSources: typeof sources = require(
  __filename.endsWith('.ts') ? '../../../packages/contracts/exam-sources.json' : './exam-sources.json',
);
