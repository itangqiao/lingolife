import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpoken, planSpoken } from '../vocabulary/imports/oanc-spoken-import';
import { selectDictionaryEntries, explicitParts, fillCandidates } from '../vocabulary/imports/ecdict-import';
test('spoken forms rank independently, preserving counts and ties',()=>{
 const text='word,count,per_million\nwork,20,5\nworked,10,2.5\nuh,20,5\n';
 const rows=parseSpoken(text).ranked;
 assert.deepEqual(rows.map(r=>r.lexemeKey),['uh','work','worked']);
 assert.equal(planSpoken(Buffer.from(text)).snapshot.unit,'surface-form');
 assert.throws(()=>parseSpoken('word,count,per_million\nwork,2,1\nwork,1,1'));
});
test('dictionary exact matching, multiline CSV, explicit POS and ambiguity',()=>{
 const header='word,phonetic,definition,translation,pos,exchange';
 const text=header+'\nwork,wɜːk,"labor, activity","n. 工作\nv. 工作",n:50/v:50,p:worked\nbook,bʊk,book,n. 书,n:100,\n';
 const plan=selectDictionaryEntries(text,new Set(['work']));
 assert.equal(plan.entries.length,1);assert.equal(plan.entries[0].part,'n.; v.');
 assert.equal(fillCandidates(plan.entries[0]).meaning,'n. 工作\nv. 工作');
 assert.equal(explicitParts('未标记词性'),'');
 const ambiguous=selectDictionaryEntries(text+'WORK,wɜːk,other,n. 其他,n:100,\n',new Set(['work']));
 assert.equal(ambiguous.entries.length,0);assert.equal(ambiguous.ambiguous,1);
});
