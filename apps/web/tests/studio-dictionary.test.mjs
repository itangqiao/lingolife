import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionaryRowSummary,resolveDictionarySelection} from '../src/features/studio/catalog/model/studio-dictionary.ts';
const row={normalized:'lead',text:'lead',forms:[],profiles:[{pos:'n.',cefr:'B1'},{pos:'v.',cefr:'B2'},{pos:'n.',cefr:'B1'}],words:[{part:'n.',banks:[{bank:{name:'IELTS'}},{bank:{name:'IELTS'}}]}],senses:[{status:'reviewed'},{status:'ungraded'},{status:'source-provided'}]};
test('summaries deduplicate reference data and count review status',()=>{
 assert.deepEqual(dictionaryRowSummary(row),{parts:['n.','v.'],levels:['B1','B2'],banks:['IELTS'],reviewed:1,pending:2});
});
test('selection stays valid across paging, audit deep links and empty results',()=>{
 const rows=[row,{...row,normalized:'read'}];
 assert.equal(resolveDictionarySelection(rows,'read',null),'read');
 assert.equal(resolveDictionarySelection(rows,'read','lead'),'lead');
 assert.equal(resolveDictionarySelection(rows,'missing',null),'lead');
 assert.equal(resolveDictionarySelection([],null,'lead'),null);
});
