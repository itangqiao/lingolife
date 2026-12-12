import test from 'node:test';
import assert from 'node:assert/strict';
import {relatedCandidates} from '../src/features/vocabulary/model/related-vocabulary.ts';
const personal=(text,mastery)=>({id:text,text,normalized:text.toLowerCase(),mastery,meaning:'个人释义',part:'n.'});
const member=(text,p=null)=>({text,normalized:text.toLowerCase(),meaning:'词族释义',part:'n.',personal:p});
const graph={normalized:'act',families:[{root:'act',members:[member('act'),member('action',personal('action','NEW')),member('active',personal('active','PASSIVE')),member('actor')]}],relations:[{base:'act',derived:'action',affix:'-ion',evidence:'accepted',other:'action',otherWord:personal('action','NEW')},{base:'act',derived:'actual',affix:'-ual',evidence:'stale',other:'actual',otherWord:null}],semantic:[{id:'s',title:'行为',kind:'semantic',words:['Act','Action','perform','active']}]};
test('merge evidence by normalized key, exclude focus and stale derivation',()=>{
 const rows=relatedCandidates(graph);
 assert.deepEqual(rows.map(r=>[r.key,r.state]),[['action','new'],['actor','uncollected'],['perform','unassessed'],['active','known']]);
 assert.equal(rows[0].sources.length,3);
 assert.equal(rows[0].meaning,'个人释义');
 assert.equal(rows[1].meaning,'词族释义');
});
test('semantic-only terms retain unassessed state; explicit missing personal record stays uncollected',()=>{
 const rows=relatedCandidates({normalized:'one',families:[{root:'one',members:[member('only')]}],relations:[],semantic:[{id:'a',title:'group',kind:'semantic',words:['only','single','ONE']}]});
 assert.equal(rows.find(r=>r.key==='only').state,'uncollected');
 assert.equal(rows.find(r=>r.key==='single').state,'unassessed');
 assert.equal(rows.length,2);
});
test('confirmed relation supplies independent personal mastery and rejects excluded evidence',()=>{
 const rows=relatedCandidates({normalized:'act',families:[],semantic:[],relations:[{base:'act',derived:'active',affix:'-ive',evidence:'accepted',other:'active',otherWord:personal('active','ACTIVE')},{base:'act',derived:'actual',affix:'x',evidence:'excluded',other:'actual',otherWord:null}]});
 assert.deepEqual(rows.map(r=>[r.key,r.state]),[['active','known']]);
});
