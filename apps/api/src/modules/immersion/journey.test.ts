import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AppController, Database } from '../../routes';
test('stale spatial progress cannot advance twice',async()=>{const db={learningJourney:{upsert:async()=>({spatialIndex:2}),updateMany:async()=>{throw Error('unexpected write')}}} as unknown as Database;await assert.rejects(()=>new AppController(db).spatial({expected:1}),/关卡状态已更改/)});
test('stale life selection cannot overwrite progress',async()=>{const db={learningJourney:{upsert:async()=>({sceneIndex:2}),updateMany:async()=>{throw Error('unexpected write')}}} as unknown as Database;await assert.rejects(()=>new AppController(db).lifeChoice({scene:1,choice:0}),/剧情已更新/)});
