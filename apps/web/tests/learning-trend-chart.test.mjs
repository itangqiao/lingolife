import test from 'node:test';
import assert from 'node:assert/strict';
import {trendBars} from '../src/features/progress/model/learning-trend-chart.ts';
const rows=Array.from({length:365},(_,i)=>({date:new Date(Date.UTC(2025,11,10+i)).toISOString().slice(0,10),promoted:i%3}));
test('annual bars use complete seven-day blocks anchored at end and keep the oldest partial block',()=>{
 const bars=trendBars(rows,7);
 assert.equal(bars.length,53);assert.equal(bars[0].days,1);
 assert.equal(bars.at(-1).end,rows.at(-1).date);
 assert.equal(bars.reduce((n,r)=>n+r.days,0),365);
 assert.equal(bars.reduce((n,r)=>n+r.promoted,0),rows.reduce((n,r)=>n+r.promoted,0));
 assert.ok(bars.slice(1).every(r=>r.days===7));
});
test('daily chart and empty input keep their exact observations',()=>{
 assert.deepEqual(trendBars(rows.slice(0,1)),[{start:rows[0].date,end:rows[0].date,days:1,promoted:0}]);
 assert.deepEqual(trendBars([],7),[]);
});
