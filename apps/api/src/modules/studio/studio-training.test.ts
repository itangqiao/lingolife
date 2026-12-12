import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingCatalog,trainingIssues} from './studio-training';
test('catalog is drawn from five actual fixed training sources',()=>{
 const result=trainingCatalog();
 assert.equal(result.modules.length,5);
 assert.ok(result.items.length>0);
 for(const m of result.modules){assert.equal(m.total,result.items.filter(r=>r.module===m.id).length);assert.equal(m.flagged,result.items.filter(r=>r.module===m.id&&r.issues.length).length)}
 assert.ok(result.items.some(r=>r.module==='phonetics'&&r.level===null));
 assert.ok(result.items.some(r=>r.module==='shadowing'&&r.answer===null));
});
test('quality checker distinguishes objective answers from shadowing material',()=>{
 const rows=trainingCatalog().items;
 const q=rows.find(r=>r.module==='grammar')!;
 assert.ok(trainingIssues({...q,answer:-1}).includes('答案索引无效'));
 assert.ok(trainingIssues({...q,options:['same','same']}).includes('选项重复'));
 assert.ok(trainingIssues(q,true).includes('题目 ID 缺失或重复'));
 const shadow=rows.find(r=>r.module==='shadowing')!;
 assert.deepEqual(trainingIssues(shadow),[]);
 assert.ok(trainingIssues({...shadow,reference:''}).includes('参考译文缺失'));
});
