import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSeriesCanon} from '../src/features/studio/reading/model/studio-series-canon-rules.ts';
import {planSeriesMedia} from '../src/features/studio/media/model/studio-series-media-plan.ts';
test('course plan reserves strongest match and never reuses a path',()=>{
 const rows=auditSeriesCanon(null,[{id:'a',ordinal:0,title:'Market',status:'succeeded',original:['Market'],published:null},{id:'b',ordinal:1,title:'Market River',status:'succeeded',original:['Market River'],published:null},{id:'c',ordinal:2,title:'Moon',status:'succeeded',original:['Moon'],published:null}]);
 const p=planSeriesMedia(rows,[],[{path:'/media/story/market-river.webp'},{path:'/media/story/moon.webp'}],['/media/story/moon.webp']);
 assert.equal(p[0].suggestion,null);assert.equal(p[1].suggestion.path,'/media/story/market-river.webp');assert.equal(p[2].suggestion,null);
});
