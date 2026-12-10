import test from 'node:test';
import assert from 'node:assert/strict';
import {recognitionOrder} from './collocation-recognition-order';
const now=new Date('2026-12-11T01:00:00Z'),day=86400000;
const card=(id:string,version=1)=>({id,version,fingerprint:'c-'+id,senseFingerprint:'s-'+id});
const item=(c:ReturnType<typeof card>,known:boolean)=>({id:c.id,version:c.version,collocationFingerprint:c.fingerprint,senseFingerprint:c.senseFingerprint,known});
const round=(id:string,days:number,items:unknown)=>({id,savedAt:new Date(now.getTime()-days*day),items});
test('ready unfamiliar cards precede new candidates, recently seen cards cool down',()=>{
 const a=card('a'),b=card('b'),c=card('c'),d=card('d'),e=card('e');
 const q=recognitionOrder([a,b,c,d,e],[round('r1',0,[item(a,true),item(b,false)]),round('r2',2,[item(c,false)]),round('r3',8,[item(e,true)])],now,2);
 assert.deepEqual(q.items.map(r=>r.id),['c','d']);assert.equal(q.ready,3);assert.equal(q.reinforce,1);assert.equal(q.cooling,2);
});
test('newest matching version wins; edited content and invalid history do not suppress it',()=>{
 const a=card('a'),b=card('b',2),c=card('c');
 const q=recognitionOrder([a,b,c],[round('older',2,[item(a,false)]),round('latest',0,[item(a,true),item(card('b',1),true),{...item(c,true),collocationFingerprint:'old'}]),round('invalid',-1,[item(b,true)]),round('broken',0,null)],now,10);
 assert.deepEqual(q.items.map(r=>r.id),['b','c']);assert.equal(q.cooling,1);
});
test('cooldown boundaries allow exact day-one retry and day-seven refresh',()=>{
 const a=card('a'),b=card('b'),c=card('c');
 const q=recognitionOrder([a,b,c],[round('one',1,[item(b,false)]),round('seven',7,[item(a,true)]),round('recent',0.5,[item(c,false)])],now,10);
 assert.deepEqual(q.items.map(r=>r.id),['b','a']);assert.equal(q.cooling,1);
 assert.deepEqual(recognitionOrder([],[],now,10),{items:[],ready:0,reinforce:0,cooling:0});
});
