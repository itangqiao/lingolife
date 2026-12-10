import test from 'node:test';
import assert from 'node:assert/strict';
import {InFlightLookup} from './eudic-inflight';
test('identical overlapping queries share exactly one request',async()=>{
 const q=new InFlightLookup<string>();let calls=0;let resolve!:(value:string)=>void;
 const a=q.run('hello',()=>{calls++;return new Promise(r=>{resolve=r})});
 const b=q.run('hello',()=>{calls++;return Promise.resolve('wrong')});
 assert.equal(a,b);await Promise.resolve();assert.equal(calls,1);
 resolve('answer');assert.deepEqual(await Promise.all([a,b]),['answer','answer']);
 assert.equal(await q.run('hello',async()=>{calls++;return 'fresh'}),'fresh');assert.equal(calls,2);
});
test('different terms are independent, including case-sensitive spellings',async()=>{
 const q=new InFlightLookup<string>();
 const a=q.run('US',async()=> 'country'),b=q.run('us',async()=> 'pronoun');
 assert.notEqual(a,b);assert.deepEqual(await Promise.all([a,b]),['country','pronoun']);
});
test('failed and synchronously thrown requests are released for retry',async()=>{
 const q=new InFlightLookup<string>();
 const a=q.run('word',()=>{throw Error('unavailable')});
 const b=q.run('word',async()=> 'unexpected');
 assert.equal(a,b);await assert.rejects(a,/unavailable/);
 assert.equal(await q.run('word',async()=> 'recovered'),'recovered');
});
