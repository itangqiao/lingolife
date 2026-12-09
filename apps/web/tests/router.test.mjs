import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRouter, createMemoryHistory } from 'vue-router';
import { pagePaths, pageFromName, practiceTaskQuery, readPracticeTask, readStoryContext } from '../src/route-state.ts';

test('module paths are unique and resolve from direct URLs',async()=>{
  const component={render:()=>null};
  const router=createRouter({history:createMemoryHistory(),routes:[
    {path:'/',redirect:{name:'home'}},
    ...Object.entries(pagePaths).map(([name,path])=>({name,path,component})),
    {path:'/:pathMatch(.*)*',name:'not-found',component},
  ]});
  assert.equal(new Set(Object.values(pagePaths)).size,Object.keys(pagePaths).length);
  await router.push('/');
  assert.equal(router.currentRoute.value.name,'home');
  for(const [name,path] of Object.entries(pagePaths)){
    assert.equal(router.resolve(path).name,name);
    assert.equal(pageFromName(name),name);
  }
  assert.equal(router.resolve('/unknown').name,'not-found');
  assert.equal(pageFromName('toString'),'not-found');
});
test('personal practice context survives URL serialization',()=>{
  const task={kind:'quiz',limit:10,senseId:'sense-1',bankId:null,mode:'mixed'};
  assert.deepEqual(readPracticeTask(practiceTaskQuery(task)),task);
  assert.equal(readPracticeTask({kind:'quiz',limit:'0'}),null);
  assert.equal(readPracticeTask({kind:'quiz',limit:['10']}),null);
});
test('story links validate level and destination',()=>{
  assert.deepEqual(readStoryContext({destination:'role',chapter:'c1',level:'B2',sense:'s1'}),{destination:'role',chapterId:'c1',level:'B2',senseId:'s1'});
  assert.deepEqual(readStoryContext({destination:'invalid',level:'C2'}),{destination:'overview',chapterId:null,level:null,senseId:null});
});
