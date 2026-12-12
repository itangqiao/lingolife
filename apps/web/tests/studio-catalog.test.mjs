import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogRows,filterCatalog} from '../src/features/studio/catalog/model/studio-catalog.ts';
const asset={id:'a',sessionId:'s',turnIndex:1,mode:'exercise',level:'B1',title:'Candidate',content:'new revision',updatedAt:'2026-12-10T00:00:00Z'};
const exercise={id:'e2',assetId:'a',title:'Exercise',level:'B1',version:2,createdAt:'2026-12-10T00:00:00Z',publishedAt:null};
const published={...exercise,id:'e1',version:1,publishedAt:'2026-12-09T00:00:00Z'};
const rev={title:'Story',version:2,createdAt:'2026-12-10T00:00:00Z',publishedAt:null};
const chapter={id:'c',level:'A2',latest:rev,published:{...rev,version:1,publishedAt:'2026-12-09T00:00:00Z'}};
const remote={reading:[],exercises:[exercise,published],publishedExercises:[published],batches:[],limited:false,limit:100};
test('local candidate remains a candidate beside old published version; dedupe published rows',()=>{
 const rows=catalogRows([asset],[],[],[chapter],remote);
 assert.equal(rows.length,5);
 assert.equal(rows.find(r=>r.key==='candidate:a').state,'candidate');
 assert.equal(rows.filter(r=>r.state==='published').length,2);
 assert.equal(rows.filter(r=>r.state==='draft').length,2);
 const filter={query:'',kind:'all',state:'all',level:'',queue:true};
 assert.equal(filterCatalog(rows,filter).length,3);
 assert.equal(filterCatalog(rows,{...filter,kind:'exercise',level:'B1'}).length,2);
 assert.deepEqual(filterCatalog(rows,{...filter,query:'candidate'}).map(r=>r.key),['candidate:a']);
});
test('aggregate real card drafts by bank, ignore empty placeholders, keep selected count',()=>{
 const rows=catalogRows([],[
 {bankId:'b',wordId:'w',text:'book',drafts:[{part:'n.',meaning:'书',example:'',selected:true},{part:'',meaning:'',example:'',selected:false}]},
 {bankId:'b',wordId:'x',text:'pen',drafts:[{part:'n.',meaning:'笔',example:'',selected:false}]},
 {bankId:'z',wordId:'y',text:'test',drafts:[{part:'',meaning:'',example:'',selected:false}]}
 ],[{id:'b',name:'IELTS'}],[],null);
 assert.equal(rows.length,1);assert.equal(rows[0].title,'IELTS');assert.match(rows[0].detail,/2 个词头 · 2 份草稿 · 1 已勾选/);
 assert.equal(rows[0].source,'local');
});
