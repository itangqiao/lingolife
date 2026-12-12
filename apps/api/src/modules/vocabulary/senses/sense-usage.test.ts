import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildUsageExercise, usageQueue } from './sense-usage';
import type { PrismaClient } from '@prisma/client';
const row=(sentence='They charge a fee.')=>({senseId:'charge-fee',surface:'charge',sense:{meaning:'收费'},revision:{id:'a2-01:v1',title:'Fixture',chapterId:'a2-01',payload:{scenes:[{paragraphs:[sentence]}]},targets:[{surface:'charge'},{surface:'rent'},{surface:'ticket'}],feedback:[{target:'charge',understood:true,recall:null}]}});
test('only a single original occurrence is blanked, with distinct stable choices',()=>{
 const exercise=buildUsageExercise(row())!;
 assert.equal(exercise.blank,'They ____ a fee.');
 assert.equal(exercise.answer,'charge');
 assert.equal(new Set(exercise.options).size,3);
 assert.deepEqual(exercise.options,buildUsageExercise(row())!.options);
 assert.equal(buildUsageExercise(row('They charge a charge.')),null);
 assert.equal(buildUsageExercise(row('They discharge a battery.')),null);
});
test('queue hides original answer and excludes feedback for unrelated senses',async()=>{
 const other={...row(),senseId:'other',revision:{...row().revision,feedback:[{target:'rent',understood:true,recall:null}]}};
 const db={storyRevisionTarget:{findMany:async()=>[row(),other]},senseUsageAttempt:{findMany:async()=>[]}} as unknown as PrismaClient;
 const q=await usageQueue(db,'A2');
 assert.equal(q.available,1);assert.equal(q.items.length,1);
 assert.ok(!('answer' in q.items[0]));assert.ok(!('context' in q.items[0]));
});
