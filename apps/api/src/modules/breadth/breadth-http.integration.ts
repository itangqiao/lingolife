import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../module';
import { Database } from '../../infrastructure/database';

// Called only by the existing guarded, isolated breadth DB verification.
export async function verifyBreadthHttp() {
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  try {
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const db = app.get(Database);
    const unknown = randomUUID();
    const before = await db.wordBreadthDecision.count();
    async function check(method: string, path: string, expected: number, body?: unknown) {
      const response = await fetch(base + '/api/' + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = await response.json() as Record<string, unknown>;
      assert.equal(response.status, expected, method + ' ' + path + ': ' + JSON.stringify(data.message));
      return data;
    }

    const status = await check('GET', 'vocabulary/breadth/status', 200);
    assert.equal(status.timeZone, 'Asia/Shanghai');
    const pool = await check('GET', 'vocabulary/breadth/pool?filter=ready&page=1', 200);
    assert.ok(Array.isArray(pool.items));
    assert.equal((await check('GET', 'vocabulary/breadth/pool?page=0', 400)).message, '无效词汇池筛选');
    await check('GET', 'vocabulary/breadth/schedule', 200);
    await check('GET', 'vocabulary/breadth/fill?page=0', 400);
    await check('GET', 'vocabulary/breadth/gaps', 400);
    await check('GET', 'vocabulary/breadth/expansion?kind=invalid', 400);

    const invalidFill = await check('POST', 'vocabulary/breadth/fill', 400, {
      items: [{ wordId: unknown, expectedText: 'fixture', mode: 'manual', unexpected: true }],
    });
    assert.ok(Array.isArray(invalidFill.message) && invalidFill.message.some((message: string) => message.includes('unexpected')));
    await check('POST', 'vocabulary/breadth/gaps/batch', 400, { items: [] });
    await check('PATCH', 'vocabulary/breadth/expansion/sense/' + unknown, 400, {});
    await check('POST', 'vocabulary/breadth/expansion/sense/' + unknown + '/later', 400, {
      senseId: unknown, senseFingerprint: 'fixture', requestId: 'not-a-uuid',
    });
    const invalid = await check('POST', 'words/' + unknown + '/breadth-decision', 400, {
      id: 'not-a-uuid', action: 'invalid', unexpected: true,
    });
    assert.ok(Array.isArray(invalid.message) && invalid.message.some((message: string) => message.includes('unexpected')));
    assert.equal((await check('PATCH', 'words/' + unknown + '/breadth-confirm', 404)).message, '词汇不存在');
    assert.equal(await db.wordBreadthDecision.count(), before);
    console.log('Verified all 12 breadth HTTP bindings, status, pool and rejected submissions.');
  } finally {
    await app.close();
  }
}
