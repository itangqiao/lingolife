import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDelayedPending} from '../src/routes/route-loading.ts';

function fixture(){
  const callbacks=new Map(),events=[];
  let sequence=0;
  const pending=createDelayedPending(value=>events.push(value),150,{
    schedule(callback,delay){assert.equal(delay,150);const id=++sequence;callbacks.set(id,callback);return id},
    cancel(id){callbacks.delete(id)},
  });
  const fire=()=>{for(const [id,callback] of [...callbacks]){callbacks.delete(id);callback()}};
  return {pending,events,callbacks,fire};
}

test('fast navigation never displays the delayed skeleton',()=>{
  const {pending,events,fire}=fixture();
  const target={name:'words'};
  pending.start(target);pending.finish(target);fire();
  assert.ok(events.every(event=>event===null));
});

test('slow navigation displays a skeleton and clears it on completion',()=>{
  const {pending,events,fire}=fixture();
  const target={name:'story'};
  pending.start(target);fire();assert.equal(events.at(-1),target);
  pending.finish(target);assert.equal(events.at(-1),null);
});

test('superseded and stale navigation callbacks cannot hide a newer loading state',()=>{
  const {pending,events,callbacks,fire}=fixture();
  const first={name:'story'},second={name:'cms'};
  pending.start(first);const stale=[...callbacks.values()][0];
  pending.start(second);stale();pending.finish(first);
  assert.equal(events.at(-1),null);
  fire();assert.equal(events.at(-1),second);
  pending.finish(first);assert.equal(events.at(-1),second);
  pending.clear();assert.equal(events.at(-1),null);
});

test('duplicate navigation back to the current page cancels obsolete pending work',()=>{
  const {pending,events,callbacks,fire}=fixture();
  const old={name:'cms'},current={name:'dashboard'},next={name:'words'};
  pending.start(old);const stale=[...callbacks.values()][0];fire();assert.equal(events.at(-1),old);
  pending.finish(current,true);assert.equal(events.at(-1),null);stale();assert.equal(events.at(-1),null);
  pending.start(next);pending.finish(old);fire();assert.equal(events.at(-1),next);
});
