import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCheckpoint,restoreRows,appendUnique} from '../src/features/breadth/model/breadth-checkpoint.ts';
const base={version:1,ids:['a','b','c','d','e'],skipped:[],decisions:{a:'known'},pending:{b:{id:'12345678-1234-1234-1234-123456789012',action:'known'}},ranks:{},size:50,scope:'all',snapshotId:'',band:1,crossBand:true,mode:'continuous',revealMode:'visible'};
test('断点格式校验及损坏记录拒绝',()=>{
 assert.deepEqual(parseCheckpoint(JSON.stringify(base)),base);
 for(const invalid of [{...base,ids:['a','a']},{...base,band:11},{...base,skipped:['b']},{...base,skipped:['x']},{...base,pending:{x:base.pending.b}},{...base,pending:{a:base.pending.b}},{...base,ranks:{b:{rank:-1,perMillion:1}}}]){
  assert.equal(parseCheckpoint(JSON.stringify(invalid)),null);
 }
 assert.equal(parseCheckpoint('{'),null);
});
test('恢复使用最新词条，保留未确认请求，跳过已掌握及冷却',()=>{
 const words=[{id:'b',mastery:'PASSIVE',meaning:'b'},{id:'c',mastery:'NEW',meaning:'c'},{id:'d',mastery:'NEW',meaning:'d'},{id:'e',mastery:'ACTIVE',meaning:'e'}];
 assert.deepEqual(restoreRows(base,words,new Set(['d'])),{rows:words.slice(0,2),skipped:['d','e']});
 assert.deepEqual(restoreRows({...base,skipped:['c']},words,new Set(['d'])),{rows:words.slice(0,1),skipped:['c','d','e']});
});
test('跨梯度按输入顺序补齐去重',()=>{
 assert.deepEqual(appendUnique([{id:'a'}],[{id:'a'},{id:'b'},{id:'c'}],2),[{id:'a'},{id:'b'}]);
});
