import test from 'node:test';
import assert from 'node:assert/strict';
import {interactiveAssetTypes,parseInteractiveAssetFilters} from './studio-interactive-assets';

test('interactive asset directory accepts only six audited database content families',()=>{
 assert.deepEqual(interactiveAssetTypes,['role-scenario','world-character','world-event','life-place','life-activity','listening-lesson']);
 assert.deepEqual(parseInteractiveAssetFilters({type:'world-event',level:'B1',chapterId:'chapter-1',q:'  friend ',page:'2',pageSize:'50'}),{type:'world-event',level:'B1',chapterId:'chapter-1',q:'friend',page:2,pageSize:50});
});
test('interactive asset filters reject unknown types, levels and invalid pagination',()=>{
 for(const input of [{type:'session'},{level:'C3'},{page:'0'},{page:'1.5'},{pageSize:'101'},{q:'x'.repeat(201)}])assert.throws(()=>parseInteractiveAssetFilters(input));
});
