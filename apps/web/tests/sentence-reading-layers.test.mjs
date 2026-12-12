import test from 'node:test';
import assert from 'node:assert/strict';
import {readingLayers} from '../src/features/reading/model/sentence-reading-layers.ts';
test('progressive reading layers retain source excerpts and parent depths',()=>{
 const chunks=['Although ','it ','rains, ','we ','stay ','home.'];
 const nodes=[{id:'a',parent:null,start:0,end:3,label:'让步',note:''},{id:'b',parent:null,start:3,end:6,label:'主句',note:''},{id:'c',parent:'b',start:3,end:4,label:'主语',note:''},{id:'d',parent:'b',start:4,end:6,label:'谓语',note:''},{id:'e',parent:'d',start:5,end:6,label:'补足',note:''}];
 const r=readingLayers({core:'We stay home.',translation:'',chunks,nodes});
 assert.equal(r.maxDepth,2);
 assert.deepEqual(r.nodes.map(x=>[x.id,x.depth,x.text]),[['a',0,'Although it rains,'],['b',0,'we stay home.'],['c',1,'we'],['d',1,'stay home.'],['e',2,'home.']]);
 assert.equal(chunks.join(''),'Although it rains, we stay home.');
});
test('a root-only saved analysis supports reading without fabricated child nodes',()=>{
 const r=readingLayers({core:'',translation:'',chunks:['One sentence.'],nodes:[{id:'a',parent:null,start:0,end:1,label:'主句',note:''}]});
 assert.equal(r.maxDepth,0);assert.equal(r.nodes.length,1);
});
