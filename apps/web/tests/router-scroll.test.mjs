import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrollIntent, resolveScroll, setExplicitScroll, discardStoryHistory, hasExplicitScroll, createNavigationScrollRequest } from '../src/routes/router-scroll.ts';

const route=(path,name='story',hash='',query='')=>({path,name,hash,fullPath:path+query+hash});
const from=route('/dashboard','home');
const point={top:900,left:0};

test('history wins over anchors; bank filters and equivalent query changes preserve position',()=>{
  assert.deepEqual(scrollIntent(route('/story','story','#story-text'),from,point),{kind:'history',point});
  assert.deepEqual(scrollIntent(route('/wordbooks','banks','','?q=new'),route('/wordbooks','banks','','?q=old'),null),{kind:'preserve'});
  assert.deepEqual(scrollIntent(route('/practice','practice','','?b=2&a=1'),route('/practice','practice','','?a=1&b=2'),null),{kind:'preserve'});
  assert.deepEqual(scrollIntent(route('/story','story','#story-text'),from,null),{kind:'anchor',id:'story-text',fallback:true});
  assert.deepEqual(scrollIntent(route('/story'),from,null),{kind:'top'});
  assert.deepEqual(scrollIntent(route('/practice','practice','','?word=b'),route('/practice','practice','','?word=a'),null,true),{kind:'top'});
});

function fixture(){
  let ticks=0,cancelled=false,readyAt=2,anchorAt=3,reachableAt=4;
  const element={id:'story-text'};
  return {element,get ticks(){return ticks},cancel(){cancelled=true},env:{
    anchor:id=>id===element.id&&ticks>=anchorAt?element:null,
    ready:()=>ticks>=readyAt,
    reachable:()=>ticks>=reachableAt,
    cancelled:()=>cancelled,
    pause:async()=>{ticks++},
  }};
}
test('delayed anchor waits until the real panel and element are available',async()=>{
  const f=fixture();
  assert.deepEqual(await resolveScroll({kind:'anchor',id:'story-text',fallback:true},f.env,10),{el:f.element});
  assert.equal(f.ticks,3);
});
test('history restoration waits for sufficient document height',async()=>{
  const f=fixture();
  assert.deepEqual(await resolveScroll({kind:'history',point},f.env,10),point);
  assert.equal(f.ticks,4);
});
test('missing anchors time out with a safe fallback and history remains bounded',async()=>{
  const f=fixture();
  assert.deepEqual(await resolveScroll({kind:'anchor',id:'missing',fallback:true},f.env,2),{top:0,left:0});
  assert.equal(f.ticks,2);
  assert.equal(await resolveScroll({kind:'anchor',id:'missing',fallback:false},f.env,2),false);
  assert.deepEqual(await resolveScroll({kind:'history',point:{top:9999,left:0}},{...f.env,reachable:()=>false},2),{top:9999,left:0});
});
test('new navigation or interaction cancels pending scroll without fallback',async()=>{
  const f=fixture();
  assert.equal(await resolveScroll({kind:'anchor',id:'story-text',fallback:true},{...f.env,pause:async()=>f.cancel()},10),false);
  assert.equal(await resolveScroll({kind:'history',point},f.env,10),false);
});
test('explicit navigation scroll ownership is scoped to the route',()=>{
  setExplicitScroll('/story/reading?chapter=a');
  assert.equal(hasExplicitScroll('/story/reading?chapter=a'),true);
  assert.equal(hasExplicitScroll('/story/reading?chapter=b'),false);
  setExplicitScroll(null);
  assert.equal(hasExplicitScroll('/story/reading?chapter=a'),false);
});


test('story navigation scroll request is one-shot, target scoped and safely cancelled',()=>{
 const request=createNavigationScrollRequest();
 const old=request.request('/story/reading',{top:50,left:0});
 const latest=request.request('/story/review',{top:90,left:0});
 request.clear(old);
 assert.deepEqual(request.take('/story/review'),{top:90,left:0});
 assert.equal(request.take('/story/review'),null);
 request.request('/story/reading',{top:50,left:0});
 assert.equal(request.take('/story/world'),null);
 assert.equal(request.take('/story/reading'),null);
 const token=request.request('/story/reading',{top:80,left:0});
 request.clear(token);
 assert.equal(request.take('/story/reading'),null);
});

test('a changed chapter cancels only the matching story history once',async()=>{
 const path='/story/reading?chapter=a',f=fixture();
 let calls=0;
 setExplicitScroll(path,()=>{calls++;f.cancel()});
 discardStoryHistory('/story/reading?chapter=b');
 assert.equal(calls,0);
 const pending=resolveScroll({kind:'history',point},f.env);
 discardStoryHistory(path);
 discardStoryHistory(path);
 assert.equal(await pending,false);
 assert.equal(calls,1);
 setExplicitScroll(path,()=>calls++);
 setExplicitScroll('/dashboard');
 discardStoryHistory(path);
 discardStoryHistory('/dashboard');
 assert.equal(calls,1);
 setExplicitScroll(null);
});
