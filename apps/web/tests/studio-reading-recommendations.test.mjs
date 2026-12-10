import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendReadingImages,planReadingImages} from '../src/studio-reading-recommendations.ts';
test('paragraph outranks title and unrelated images are excluded',()=>{
 const paths=['/media/story/river.webp','/media/story/market.webp','/media/story/moon.webp'];
 assert.deepEqual(recommendReadingImages(paths,'At the market','River journey',[]).map(x=>x.path),[paths[1],paths[0]]);
});
test('directory affinity breaks ties, excludes used images and does not create matches',()=>{
 const used='/media/story/series/alex.webp',a='/media/story/series/market.webp',b='/media/story/other/market.webp';
 const result=recommendReadingImages([b,a,used,'/media/story/series/moon.webp',a],'Alex walks to the market','',[used]);
 assert.deepEqual(result.map(x=>x.path),[a,b]);assert.equal(result[0].continuity,true);
});
test('empty context yields no recommendations',()=>assert.deepEqual(recommendReadingImages(['/media/story/market.webp'],'the and','',[]),[]));

test('batch plan preserves occupied slots, avoids reused images and respects article limit',()=>{
 const paths=['/media/story/market.webp','/media/story/river.webp','/media/story/train.webp','/media/story/garden.webp','/media/story/city.webp'];
 const result=planReadingImages(paths,['market','river','train','garden'],'city',[{paragraph:2,src:paths[1]}]);
 assert.equal(result.length,3);assert.ok(result.every(x=>x.slot!==2&&x.path!==paths[1]));assert.equal(new Set(result.map(x=>x.path)).size,3);
});
test('batch plan reserves the strongest paragraph match and never fills irrelevant slots',()=>{
 const paths=['/media/story/market-river.webp','/media/story/moon.webp'];
 assert.deepEqual(planReadingImages(paths,['market','market river','nothing'],'moon',[]).map(x=>[x.slot,x.path]),[[0,paths[1]],[2,paths[0]]]);
});
test('full article has no batch suggestions',()=>assert.deepEqual(planReadingImages(['/media/story/market.webp'],['market'],'market',Array.from({length:4},(_,paragraph)=>({paragraph,src:'/media/story/old'+paragraph+'.webp'}))),[]));

test('manual tags match opaque file names and explain the match',()=>{
 const path='/media/story/001.webp';
 const result=recommendReadingImages([path],'Walk through the market','',[],new Map([[path,{tags:['market','outdoors']}]]));
 assert.equal(result[0].path,path);
 assert.deepEqual(result[0].matchedTags,['market']);
});
test('tags and filenames are deduplicated; irrelevant tags never match',()=>{
 const path='/media/story/market.webp',other='/media/story/002.webp';
 const tags=new Map([[path,{tags:['market','market'],note:'market'}],[other,{tags:['mountain']}]]);
 const result=recommendReadingImages([path,other],'market','',[],tags);
 assert.equal(result.length,1);assert.equal(result[0].score,6);
 assert.deepEqual(recommendReadingImages([path],'market','',[path],tags),[]);
});
test('batch recommendations use tags while respecting occupied slots',()=>{
 const a='/media/story/001.webp',b='/media/story/002.webp';
 const tags=new Map([[a,{tags:['river']}],[b,{tags:['market']}]]);
 const result=planReadingImages([a,b],['river','market'],'', [{paragraph:1,src:a}],tags);
 assert.deepEqual(result.map(x=>[x.slot,x.path]),[[2,b]]);
});

test('curated tags retrieve opaque filenames and rank paragraph matches above filename matches',()=>{
 const a='/media/story/001.webp',b='/media/story/market.webp',c='/media/story/002.webp';
 const metadata=new Map([[a,{tags:['market']}],[c,{note:'market'}]]);
 const result=recommendReadingImages([b,c,a],'market','',[],metadata);
 assert.deepEqual(result.map(x=>x.path),[a,b,c]);assert.deepEqual(result[0].matchedTags,['market']);assert.deepEqual(result[2].matchedNote,['market']);
 assert.deepEqual(planReadingImages([a],['market'],'',[],metadata).map(x=>x.path),[a]);
});
test('unrelated metadata does not create a suggestion',()=>assert.deepEqual(recommendReadingImages(['/media/story/001.webp'],'market','',[],new Map([['/media/story/001.webp',{tags:['river']}]])),[]));
