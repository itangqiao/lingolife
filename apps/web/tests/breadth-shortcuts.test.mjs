import test from 'node:test';
import assert from 'node:assert/strict';
import {breadthShortcut} from '../src/features/breadth/model/breadth-shortcuts.ts';
const base={key:'1',repeat:false,modified:false,composing:false,blocked:false,visible:true,audio:true};
test('速览快捷键与释义可见性',()=>{
 assert.equal(breadthShortcut(base),'known');
 assert.equal(breadthShortcut({...base,visible:false}),null);
 assert.equal(breadthShortcut({...base,key:'2',visible:false}),'later');
 assert.equal(breadthShortcut({...base,key:'3',visible:false}),'reveal');
 assert.equal(breadthShortcut({...base,key:'3'}),null);
 assert.equal(breadthShortcut({...base,key:'4'}),'audio');
 assert.equal(breadthShortcut({...base,key:'4',audio:false}),null);
 assert.equal(breadthShortcut({...base,key:'Enter'}),null);
});
test('忽略长按、组合键、输入法、编辑区域',()=>{
 for(const flag of ['repeat','modified','composing','blocked']){
  assert.equal(breadthShortcut({...base,[flag]:true}),null);
 }
});
