import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSeriesCanon,buildSeriesImageQueue} from '../src/studio-series-canon-rules.ts';
import {recommendSeriesQueue} from '../src/studio-series-image-recommendations.ts';
test('series suggestions exclude occupied paths, assign strongest matches and never repeat',()=>{
 const old={paragraph:0,src:'/media/story/river.webp',alt:'River',caption:''};
 const rows=auditSeriesCanon(null,[{id:'a',ordinal:0,title:'Market',status:'succeeded',original:['market river'],originalImages:[old],published:null},{id:'b',ordinal:1,title:'Market train',status:'succeeded',original:['market train'],published:null}]);
 const tasks=buildSeriesImageQueue(rows,2),paths=['/media/story/market.webp','/media/story/market-train.webp',old.src,'/media/story/moon.webp'];
 const matches=recommendSeriesQueue(tasks,rows,paths);
 assert.equal(matches.size,2);assert.equal(matches.get('b:0').path,paths[1]);assert.equal(matches.get('a:1').path,paths[0]);assert.equal(new Set([...matches.values()].map(m=>m.path)).size,matches.size);
});
