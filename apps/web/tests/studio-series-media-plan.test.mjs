import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSeriesCanon} from '../src/studio-series-canon-rules.ts';
import {planSeriesMedia} from '../src/studio-series-media-plan.ts';
test('course plan reserves strongest match and never reuses a path',()=>{
 const rows=auditSeriesCanon(null,[{id:'a',ordinal:0,title:'Market',status:'succeeded',original:['Market'],published:null},{id:'b',ordinal:1,title:'Market River',status:'succeeded',original:['Market River'],published:null},{id:'c',ordinal:2,title:'Moon',status:'succeeded',original:['Moon'],published:null}]);
 const p=planSeriesMedia(rows,[],[{path:'/media/story/market-river.webp'},{path:'/media/story/moon.webp'}],['/media/story/moon.webp']);
 assert.equal(p[0].suggestion,null);assert.equal(p[1].suggestion.path,'/media/story/market-river.webp');assert.equal(p[2].suggestion,null);
});

test('course plan matches curated metadata on opaque filenames',()=>{
 const rows=auditSeriesCanon(null,[{id:'a',ordinal:0,title:'Market',status:'succeeded',original:['Market'],published:null},{id:'b',ordinal:1,title:'River',status:'succeeded',original:['River'],published:null}]);
 const p=planSeriesMedia(rows,[],[{path:'/media/story/001.webp',tags:['market']},{path:'/media/story/002.webp',note:'river'}]);
 assert.deepEqual(p.map(x=>x.suggestion?.path),['/media/story/001.webp','/media/story/002.webp']);
});
