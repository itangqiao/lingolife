import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readingDiagnostics } from './reading-diagnostics';
const row=(id:string,passageId:string,day:number,lookups:string[],ok:boolean)=>({id,passageId,title:passageId,level:'B1',finishedAt:new Date(Date.UTC(2026,11,day)),lookups,questions:[{focus:'detail',ok}]});
const words=[{normalized:'act',mastery:'PASSIVE',meaning:'行动'},{normalized:'action',mastery:'NEW',meaning:'行动'},{normalized:'actor',mastery:'NEW',meaning:''}];
test('lookup counts are deduplicated per session and distinct passage, mastery is current',()=>{
 const a=row('a','p1',1,['action','action','actor','acting'],false),b=row('b','p1',2,['action'],true),c=row('c','p2',3,['action','unknown'],false);
 const r=readingDiagnostics([a,b,c,b],words,new Map([['acting','act']]));
 assert.equal(r.attempts,3);assert.equal(r.passages,2);
 assert.deepEqual(r.vocabulary[0],{token:'action',sessions:3,passages:2,state:'new',meaning:'行动',lemma:null,passageId:'p2',title:'p2',level:'B1'});
 assert.equal(r.vocabulary.find(x=>x.token==='actor')?.state,'missing');
 assert.equal(r.vocabulary.find(x=>x.token==='acting')?.state,'mapped');
 assert.equal(r.vocabulary.find(x=>x.token==='unknown')?.state,'uncollected');
});
test('latest per passage removes corrected mistakes and preserves other errors',()=>{
 const r=readingDiagnostics([row('old','p1',1,[],false),row('new','p1',2,[],true),row('c','p2',3,[],false)],[],new Map());
 assert.deepEqual(r.skills,[{focus:'detail',total:2,missed:1,passages:1,passageId:'p2',title:'p2',level:'B1'}]);
});
test('explicit NEW record overrides a known inferred form',()=>{
 const r=readingDiagnostics([row('a','p',1,['action'],true)],words,new Map([['action','act']]));
 assert.equal(r.vocabulary[0].state,'new');
 assert.deepEqual(readingDiagnostics([],[],new Map()),{attempts:0,passages:0,lookupTerms:0,vocabulary:[],skills:[]});
});
