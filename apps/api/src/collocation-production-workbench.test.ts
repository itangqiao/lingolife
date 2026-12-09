import test from 'node:test';
import assert from 'node:assert/strict';
import { productionHistoryWhere } from './collocation-production-history';
test('category and pending revision filters combine with scope rather than filtering a page',()=>{
 const scope={mode:'production',collocation:{senseId:'s'}};
 assert.deepEqual(productionHistoryWhere(scope,{category:'grammar',pending:true}),{AND:[scope,{productionFeedback:{is:{feedback:{path:['issues'],array_contains:[{category:'grammar'}]}}}},{productionFeedback:{is:{revision:{is:null}}}}]});
 assert.deepEqual(productionHistoryWhere(scope,{}),{AND:[scope]});
});
