import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendReadingImages} from '../src/studio-reading-recommendations.ts';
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
