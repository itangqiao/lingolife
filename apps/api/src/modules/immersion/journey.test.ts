import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AppController, Database } from '../../routes';
test('stale spatial progress cannot advance twice',async()=>{const db={learningJourney:{upsert:async()=>({spatialIndex:2}),updateMany:async()=>{throw Error('unexpected write')}}} as unknown as Database;await assert.rejects(()=>new AppController(db).spatial({expected:1}),/关卡状态已更改/)});
test('stale life selection cannot overwrite progress',async()=>{const db={learningJourney:{upsert:async()=>({sceneIndex:2}),updateMany:async()=>{throw Error('unexpected write')}}} as unknown as Database;await assert.rejects(()=>new AppController(db).lifeChoice({scene:1,choice:0}),/剧情已更新/)});

test('spatial update retains compare-and-set guard when a concurrent request wins', async () => {
  const db = {learningJourney:{
    upsert:async()=>({spatialIndex:2}),
    updateMany:async(args:unknown)=>{
      assert.deepEqual(args,{where:{id:1,spatialIndex:2},data:{spatialIndex:{increment:1}}});
      return {count:0};
    },
    findUnique:async()=>{throw Error('unexpected read')},
  }} as unknown as Database;
  await assert.rejects(()=>new AppController(db).spatial({expected:2}),/关卡状态已更改/);
});

test('life choice retains optimistic guard, bounds and final-scene behavior', async () => {
  const updated={id:1,sceneIndex:4,choices:9,alex:100,mia:100,spatialIndex:3};
  const db = {learningJourney:{
    upsert:async()=>({sceneIndex:4,choices:8,alex:98,mia:99}),
    updateMany:async(args:unknown)=>{
      assert.deepEqual(args,{
        where:{id:1,sceneIndex:4,choices:8},
        data:{alex:100,mia:100,sceneIndex:4,choices:{increment:1}},
      });
      return {count:1};
    },
    findUnique:async(args:unknown)=>{
      assert.deepEqual(args,{where:{id:1}});
      return updated;
    },
  }} as unknown as Database;
  assert.deepEqual(await new AppController(db).lifeChoice({scene:4,choice:0}),updated);
});

test('journey defaults and reset scopes remain independent', async () => {
  const calls:unknown[]=[];
  const db = {learningJourney:{
    findUnique:async()=>null,
    upsert:async(args:unknown)=>{calls.push(args);return null},
  }} as unknown as Database;
  const controller=new AppController(db);
  assert.deepEqual(await controller.journey(),{id:1,spatialIndex:0,sceneIndex:0,alex:45,mia:30,choices:0});
  await controller.resetSpatial();
  await controller.resetLife();
  assert.deepEqual(calls,[
    {where:{id:1},create:{id:1},update:{spatialIndex:0}},
    {where:{id:1},create:{id:1},update:{sceneIndex:0,alex:45,mia:30,choices:0}},
  ]);
});
