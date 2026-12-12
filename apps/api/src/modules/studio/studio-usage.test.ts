import test from 'node:test';
import assert from 'node:assert/strict';
import {parseUsageWindow,repeatError,mergeUsageCatalog,rankUsage,type UsageRow} from './studio-usage';
test('usage windows are explicit and repeat errors require sufficient graded evidence',()=>{
 assert.equal(parseUsageWindow(undefined),'30');assert.equal(parseUsageWindow('all'),'all');assert.throws(()=>parseUsageWindow('365'));
 assert.equal(repeatError({graded:2,wrong:2}),false);assert.equal(repeatError({graded:3,wrong:2}),true);assert.equal(repeatError({graded:10,wrong:3}),false);assert.equal(repeatError({graded:0,wrong:0}),false);
});
test('catalog joins deduplicate and preserve unseen rows without attaching obsolete IDs',()=>{
 const c={id:'a',title:'A',level:'B1',identity:'id',target:{type:'reading' as const,id:'a'}};
 const rows=mergeUsageCatalog([c,c,{...c,id:'b'}],[{id:'a',attempts:2,graded:4,wrong:2,lastAt:null},{id:'old',attempts:10,graded:10,wrong:10,lastAt:null}]);
 assert.equal(rows.length,2);assert.equal(rows[1].attempts,0);assert.equal(rows[0].wrong,2);assert.equal(rankUsage(rows)[0].id,'a');
});
