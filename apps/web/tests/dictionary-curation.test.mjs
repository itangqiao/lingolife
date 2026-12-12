import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stageDictionaryDrafts} from '../src/features/curation/model/curation-batch.ts';
test('dictionary drafts preserve edits and never select or duplicate candidates',()=>{
 const old={part:'n.',meaning:'手工修改',example:'',selected:true},blank={part:'',meaning:'',example:'',selected:false};
 const result=stageDictionaryDrafts([old,blank],[{part:'v.',meaning:'已保存'}],[{part:'n.',meaning:'手工修改'},{part:'v.',meaning:'已保存'},{part:'adj.',meaning:'新的'},{part:'adj.',meaning:'新的'}]);
 assert.equal(result.added,1);
 assert.deepEqual(result.drafts,[old,{part:'adj.',meaning:'新的',example:'',selected:false}]);
});
