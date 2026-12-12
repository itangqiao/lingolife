import test from 'node:test';
import assert from 'node:assert/strict';
import {focusQueue,focusShortcut,masteryDistribution} from '../src/features/vocabulary/model/vocabulary-focus.ts';
const base={key:'1',repeat:false,modified:false,composing:false,blocked:false,visible:true,audio:true,canRecognize:true,busy:false};
test('专注浏览保持进入时顺序、去重且限制当前批次',()=>{
 const words=[{id:'b'},{id:'a'},{id:'b'},{id:'c'}];
 assert.deepEqual(focusQueue(words),['b','a','c']);
 assert.equal(focusQueue(Array.from({length:120},(_,i)=>({id:String(i)}))).length,100);
 assert.deepEqual(focusQueue([]),[]);
});
test('掌握分布只计四个已定义状态',()=>{
 assert.deepEqual(masteryDistribution([{mastery:'NEW'},{mastery:'PASSIVE'},{mastery:'ACTIVE'},{mastery:'ACTIVE'},{mastery:'unexpected'}]),{NEW:1,PASSIVE:1,LEARNING:0,ACTIVE:2});
 assert.deepEqual(masteryDistribution([]),{NEW:0,PASSIVE:0,LEARNING:0,ACTIVE:0});
});
test('专注快捷键保护隐藏释义及已有掌握状态',()=>{
 assert.equal(focusShortcut(base),'recognize');
 assert.equal(focusShortcut({...base,visible:false}),null);
 assert.equal(focusShortcut({...base,canRecognize:false}),null);
 assert.equal(focusShortcut({...base,key:'3',visible:false}),'reveal');
 assert.equal(focusShortcut({...base,key:'3'}),null);
 assert.equal(focusShortcut({...base,key:'2'}),'next');
 assert.equal(focusShortcut({...base,key:'ArrowLeft'}),'previous');
 assert.equal(focusShortcut({...base,key:'ArrowRight'}),'next');
 assert.equal(focusShortcut({...base,key:'4',audio:false}),null);
 assert.equal(focusShortcut({...base,key:'4'}),'audio');
 assert.equal(focusShortcut({...base,key:'Escape'}),'close');
 for(const flag of ['repeat','modified','composing','blocked','busy'])assert.equal(focusShortcut({...base,[flag]:true}),null);
});
