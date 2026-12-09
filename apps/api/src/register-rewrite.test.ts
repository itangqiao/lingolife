import test from 'node:test';
import assert from 'node:assert/strict';
import {rewriteTasks,publicRewriteTask,rankRewrite,normalizeRewriteResponse} from './register-rewrite';
test('nine stable tasks cover each target register; public prompts do not disclose references',()=>{
 assert.equal(rewriteTasks.length,9);assert.equal(new Set(rewriteTasks.map(t=>t.id)).size,9);
 for(const kind of ['casual','workplace','academic'])assert.equal(rewriteTasks.filter(t=>t.kind===kind).length,3);
 for(const task of rewriteTasks){
  assert.equal(task.criteria.length,3);assert.equal(task.references.length,2);
  assert.equal(new Set(task.references).size,2);assert.ok(task.references.every(r=>r!==task.source&&r.trim()));
  const p=publicRewriteTask(task);assert.ok(!('references' in p));assert.ok(!('note' in p));
 }
});
test('pending self review and self marked retry precede unseen and comfortable',()=>{
 const items=['a','b','c','d','e'].map(id=>({id}));
 assert.deepEqual(rankRewrite(items,[{taskId:'d',rating:'comfortable'},{taskId:'a',rating:null},{taskId:'b',rating:'retry'},{taskId:'e',rating:'mostly'}]).map(x=>x.id),['a','b','c','e','d']);
});
test('preserve learner wording and punctuation without silently correcting',()=>{
 assert.equal(normalizeRewriteResponse('  I am writeing.  '),'I am writeing.');
 assert.equal(normalizeRewriteResponse(' \n '),'');
});
