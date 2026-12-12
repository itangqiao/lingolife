import assert from 'node:assert/strict';
import test from 'node:test';
import {ForbiddenException,UnsupportedMediaTypeException} from '@nestjs/common';
import {WordFamilyController} from './word-family-controller';
import type {Database} from '../../../routes';

test('collect requires JSON and rejects browser requests from other sites before writes',async()=>{
 let transactions=0;
 const db={$transaction:async()=>{transactions++;return {created:true}}} as unknown as Database;
 const controller=new WordFamilyController(db);
 await assert.rejects(controller.collect('fixture',undefined,'same-origin'),UnsupportedMediaTypeException);
 await assert.rejects(controller.collect('fixture','application/json','cross-site'),ForbiddenException);
 assert.equal(transactions,0);
 assert.deepEqual(await controller.collect('fixture','application/json; charset=utf-8','same-origin'),{created:true});
 assert.equal(transactions,1);
});
