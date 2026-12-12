import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { MODULE_METADATA, PARAMTYPES_METADATA } from '@nestjs/common/constants';
import { Database } from './infrastructure/database';
import { Database as LegacyDatabase, AppController } from './routes';
import { AppModule } from './module';
import { StoryController } from './story';
import { StoryCmsController } from './story-cms';
import { LifeEventsController } from './life-events';
import { GradedReadersController } from './graded-readers';

test('routes compatibility export and controller injection share one database token', () => {
  assert.equal(LegacyDatabase, Database);
  const providers: unknown[] = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, AppModule);
  assert.equal(providers.filter(provider => provider === Database).length, 1);
  for (const controller of [AppController, StoryController, StoryCmsController, LifeEventsController, GradedReadersController]) {
    assert.ok(Reflect.getMetadata(PARAMTYPES_METADATA, controller).includes(Database), controller.name);
  }
});

test('database teardown calls Prisma once and propagates disconnect failures', async () => {
  let calls = 0;
  const db = new Database();
  const failure = new Error('disconnect failed');
  db.$disconnect = async () => { calls++; throw failure; };
  await assert.rejects(db.onModuleDestroy(), failure);
  assert.equal(calls, 1);
});
