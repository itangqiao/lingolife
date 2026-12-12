import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { NestFactory } from '@nestjs/core';
import { BreadthController } from '../modules/breadth/breadth.controller';
import { PARAMTYPES_METADATA } from '@nestjs/common/constants';
import { Database } from './database';
import { Database as LegacyDatabase, AppController } from '../routes';
import { AppModule } from '../module';
import { StoryController } from '../modules/story/story';
import { StoryCmsController } from '../modules/story/story-cms';
import { LifeEventsController } from '../modules/immersion/life-events';
import { GradedReadersController } from '../modules/reading/graded-readers';

test('routes compatibility export and controller injection share one database token', () => {
  assert.equal(LegacyDatabase, Database);
  for (const controller of [AppController, BreadthController, StoryController, StoryCmsController, LifeEventsController, GradedReadersController]) {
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

test('the root and breadth modules resolve one database and close it once', async () => {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false, abortOnError: false });
  let disconnects = 0;
  try {
    const clients = app.get(Database, { each: true });
    assert.equal(clients.length, 1);
    const db = clients[0];
    assert.equal(app.get(AppController)['db'], db);
    assert.equal(app.get(BreadthController)['db'], db);
    const disconnect = db.$disconnect.bind(db);
    db.$disconnect = async () => { disconnects++; await disconnect(); };
  } finally {
    await app.close();
  }
  assert.equal(disconnects, 1);
});
