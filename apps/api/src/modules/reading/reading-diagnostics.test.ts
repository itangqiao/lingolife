import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readingDiagnostics,readingLookupExcerpt } from './reading-diagnostics';
const row=(id:string,passageId:string,day:number,lookups:string[],ok:boolean)=>({id,passageId,title:passageId,level:'B1',finishedAt:new Date(Date.UTC(2026,11,day)),lookups,questions:[{focus:'detail',ok}]});
const words=[{normalized:'act',mastery:'PASSIVE',meaning:'行动'},{normalized:'action',mastery:'NEW',meaning:'行动'},{normalized:'actor',mastery:'NEW',meaning:''}];
test('lookup counts are deduplicated per session and distinct passage, mastery is current',()=>{
 const a=row('a','p1',1,['action','action','actor','acting'],false),b=row('b','p1',2,['action'],true),c=row('c','p2',3,['action','unknown'],false);
 const r=readingDiagnostics([a,b,c,b],words,new Map([['acting','act']]));
 assert.equal(r.attempts,3);assert.equal(r.passages,2);
 assert.deepEqual(r.vocabulary[0],{token:'action',sessions:3,passages:2,distinctBodies:2,contexts:[],state:'new',meaning:'行动',lemma:null,passageId:'p2',title:'p2',level:'B1'});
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
 assert.deepEqual(readingDiagnostics([],[],new Map()),{attempts:0,passages:0,lookupTerms:0,repeatedTerms:0,vocabulary:[],skills:[]});
});

test('same正文 aliases do not inflate cross-text recurrence; retain latest two distinct contexts',()=>{
 const context=(text:string)=>new Map([['action',{paragraph:1,text}]]);
 const rows=[
  {...row('a','p1',1,['action'],true),bodyKey:'shared',contexts:context('Take action.')},
  {...row('b','p2',2,['action'],true),bodyKey:'shared',contexts:context('Take action.')},
  {...row('c','p3',3,['action'],true),bodyKey:'other',contexts:context('Action is necessary.')},
  {...row('d','p4',4,['actor'],true),bodyKey:'third'}
 ];
 const r=readingDiagnostics(rows,words,new Map());
 assert.equal(r.repeatedTerms,1);
 const a=r.vocabulary[0];assert.equal(a.token,'action');assert.equal(a.passages,3);assert.equal(a.distinctBodies,2);assert.equal(a.sessions,3);
 assert.deepEqual(a.contexts.map(c=>c.passageId),['p3','p2']);
});
test('exact surface excerpts preserve actual matching token and paragraph',()=>{
 const normalize=(s:string)=>s.toLowerCase().replace(/’/g,"'");
 assert.equal(readingLookupExcerpt(['transaction only'],'action',normalize),null);
 assert.deepEqual(readingLookupExcerpt(['transaction','Take ACTION now.'],'action',normalize),{paragraph:2,text:'Take ACTION now.'});
 assert.deepEqual(readingLookupExcerpt(['It’s fine.'],"it's",normalize),{paragraph:1,text:'It’s fine.'});
 const excerpt=readingLookupExcerpt(['a '.repeat(200)+'action '+'b '.repeat(200)],'action',normalize);
 assert.ok(excerpt&&excerpt.text.length<=288&&excerpt.text.includes('action')&&excerpt.text.startsWith('…')&&excerpt.text.endsWith('…'));
});
