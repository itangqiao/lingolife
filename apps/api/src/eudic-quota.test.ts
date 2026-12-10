import test from 'node:test';
import assert from 'node:assert/strict';
import {EudicQuota,retryAfterMs} from './eudic-quota';
function request(q:EudicQuota,now:number){const result=q.acquire(now);if(result.ok)result.release();return result}
test('minute quota expires at exact rolling boundary',()=>{
 const q=new EudicQuota();
 for(let i=0;i<24;i++)assert.equal(request(q,i*500).ok,true);
 assert.deepEqual(request(q,12000),{ok:false,retryMs:48000});
 assert.equal(request(q,60000).ok,true);
});
test('half-hour quota is independent of minute quota',()=>{
 const q=new EudicQuota();
 for(let i=0;i<400;i++)assert.equal(request(q,i*3000).ok,true);
 assert.deepEqual(request(q,1200000),{ok:false,retryMs:600000});
 assert.equal(request(q,1800000).ok,true);
});
test('concurrency and interval guard release once',()=>{
 const q=new EudicQuota(),a=q.acquire(0),b=q.acquire(500);
 assert.equal(a.ok,true);assert.equal(b.ok,true);
 assert.equal(q.acquire(1000).ok,false);
 if(a.ok){a.release();a.release()}
 const c=q.acquire(1000);assert.equal(c.ok,true);
 assert.equal(q.acquire(1500).ok,false);
 if(b.ok)b.release();if(c.ok)c.release();
 assert.equal(request(q,1500).ok,true);
});
test('upstream cooldown and retry-after',()=>{
 const q=new EudicQuota();
 q.pause(1000,60000);q.pause(2000,100);
 assert.deepEqual(request(q,3000),{ok:false,retryMs:58000});
 assert.equal(request(q,61000).ok,true);
 assert.equal(retryAfterMs('120',0,60000),120000);
 assert.equal(retryAfterMs('10',0,60000),60000);
 assert.equal(retryAfterMs('Thu, 01 Jan 1970 00:03:00 GMT',0,60000),180000);
 assert.equal(retryAfterMs('invalid',0,60000),60000);
});
