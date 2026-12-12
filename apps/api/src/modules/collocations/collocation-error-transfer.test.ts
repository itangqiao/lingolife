import test from 'node:test';
import assert from 'node:assert/strict';
import { matchTransferRules,distinctTransferQuestions,transferRules } from './collocation-error-transfer-content';
test('only literal specific corrections trigger the matching authored rule',()=>{
 const f={issues:[{category:'grammar',excerpt:'need make',replacement:'need to make'},{category:'grammar',excerpt:'can to go',replacement:'can go'}]};
 assert.deepEqual(matchTransferRules(f,'I need make a decision.').map(r=>r.id),['need-infinitive']);
 assert.deepEqual(matchTransferRules({issues:[{category:'grammar',excerpt:'need make',replacement:'need to take'}]},'I need make a decision.'),[]);
 assert.deepEqual(matchTransferRules({issues:[{category:'grammar',excerpt:'need make',replacement:'need to make'}]},'I need to make a decision.'),[]);
});
test('exclude same source sentence and keep distinct contexts',()=>{
 const rule=transferRules.find(r=>r.id==='need-infinitive')!;
 const qs=distinctTransferQuestions(rule,'We need finish the report before lunch.','We need to finish the report before lunch.');
 assert.deepEqual(qs.map(q=>q.id),['need-2']);
 for(const r of transferRules)for(const q of r.questions){assert.ok(q.options.length>=2&&q.correct>=0&&q.correct<q.options.length)}
});
