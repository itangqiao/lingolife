import test from 'node:test';
import assert from 'node:assert/strict';
import {senseGapScope} from './sense-gap';
const now=new Date('2026-12-11T00:00:00Z');
const row=(id:string,wordId:string,wordMastery:string,activeSenses=2,dueAt:Date|null=null,meaning='释义')=>({id,wordId,wordMastery,activeSenses,dueAt,meaning});
test('known headword gaps count distinct words, ready and cooling senses independently',()=>{
 const rows=[row('a','w','PASSIVE'),row('b','w','PASSIVE',2,new Date(now.getTime()+1)),row('c','x','NEW'),row('d','y','ACTIVE',2,now),row('e','z','LEARNING',1),row('f','z','LEARNING',2,null,' ')];
 const all=senseGapScope(rows,true,false,now),only=senseGapScope(rows,true,true,now);
 assert.deepEqual(all.items.map(r=>r.id),['a','c','d']);
 assert.deepEqual(only.items.map(r=>r.id),['a','d']);
 assert.deepEqual(only.summary,{headwords:2,senses:3,ready:2,cooling:1});
 assert.deepEqual(all.summary,only.summary);
 assert.deepEqual(senseGapScope(rows,false,true,now).items.map(r=>r.id),['a','d','e']);
});
test('no known-headword evidence stays empty; due boundary remains eligible',()=>{
 assert.deepEqual(senseGapScope([row('a','w','NEW'),row('b','v','unknown')],false,true,now),{items:[],summary:{headwords:0,senses:0,ready:0,cooling:0}});
 assert.equal(senseGapScope([row('a','w','PASSIVE',2,now)],true,true,now).summary.ready,1);
});
