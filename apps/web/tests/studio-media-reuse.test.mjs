import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeMediaReferences,summarizeMediaReuse} from '../src/studio-media-reuse.ts';
const story={role:'art',chapterId:'c1',revisionId:'r1',version:1,title:'Chapter',level:'A2',published:true,scene:1,issues:[]};
const reading={...story,role:'reading-illustration',chapterId:null,revisionId:null,version:null,scene:null,documentId:'d1'};
const canon={...story,role:'character-reference',chapterId:null,revisionId:null,version:null,scene:null,published:false,planId:'p1',characterName:'Alex'};
test('historical versions and multiple positions count once per content',()=>{
 const stats=summarizeMediaReferences([story,{...story,revisionId:'r2',published:false},{...story,scene:2}]);
 assert.equal(stats.contentCount,1);assert.equal(stats.publishedReferences,2);assert.equal(stats.draftReferences,1);
});
test('story, reading and canon identities remain separate',()=>{
 const stats=summarizeMediaReferences([story,reading,canon,{...canon,characterName:'Sam'}]);
 assert.equal(stats.contentCount,3);assert.equal(stats.sourceCount,3);assert.equal(stats.canonReferences,2);
});
test('missing content is deduplicated across missing files and unknown files are excluded',()=>{
 const row=(id,status,references)=>({id,status,references});
 assert.deepEqual(summarizeMediaReuse([row('a','missing',[story,reading]),row('b','missing',[story]),row('c','unknown',[canon])]),{reused:1,crossSource:1,references:4,missingContent:2});
});
test('distinct chapters within a single source count as reuse',()=>{
 const stats=summarizeMediaReferences([story,{...story,chapterId:'c2'}]);
 assert.equal(stats.contentCount,2);assert.equal(stats.sourceCount,1);
});
