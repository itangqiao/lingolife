import test from 'node:test';
import assert from 'node:assert/strict';
import {corpusValue,rankCorpusValue,type ValueCoverage} from './corpus-value';
const coverage=(tokens:number,percent:number,types:number,occurrences:number):ValueCoverage=>({tokens,withFormsPercent:percent,exactPercent:percent-1,recordedNew:occurrences,unassessed:0,unknown:Array.from({length:types},()=>({state:'new'}))});
test('distinct ready words and repeated encounters are separate normalized measures',()=>{
 const r=corpusValue(coverage(1000,96,5,20),[{term:'take part',count:4}]);
 assert.ok(r);assert.equal(r.newTypes,5);assert.equal(r.newTypesPer1000,5);assert.equal(r.newOccurrencesPer1000,20);assert.equal(r.targetOccurrencesPer1000,4);assert.equal(r.fit,'growth');
});
test('unassessed forms do not become ready words; zero denominator unavailable',()=>{
 const c=coverage(100,96,1,1);c.unknown=[{state:'new'},{state:'unassessed'}];c.unassessed=3;
 assert.equal(corpusValue(c,[])?.newTypes,1);assert.equal(corpusValue({...c,tokens:0},[]),null);assert.equal(corpusValue({...c,withFormsPercent:101},[]),null);
});
test('growth range first, then distinct ready density, target density and difficulty',()=>{
 const row=(id:string,c:ValueCoverage)=>({id,value:corpusValue(c,[])});
 const rows=[row('long',coverage(1000,97,10,20)),row('short',coverage(100,96,2,3)),row('easy',coverage(100,99,1,1)),row('hard',coverage(100,80,10,20)),row('harder',coverage(100,70,20,30)),{id:'missing',value:null}];
 assert.deepEqual(rankCorpusValue(rows).map(r=>r.id),['short','long','easy','hard','harder','missing']);
});
test('target occurrences only break ties after distinct ready density',()=>{
 const c=coverage(1000,97,2,10);
 assert.deepEqual(rankCorpusValue([{id:'a',value:corpusValue(c,[{term:'a',count:4}])},{id:'b',value:corpusValue(c,[{term:'a',count:1},{term:'b',count:1}])}]).map(r=>r.id),['b','a']);
});
