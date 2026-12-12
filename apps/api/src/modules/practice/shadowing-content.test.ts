import test from 'node:test';
import assert from 'node:assert/strict';
import { shadowingLessons, shadowingLevels, shadowingRatings, findShadowingLesson, validShadowingDuration } from './shadowing-content';
test('versioned lesson IDs and chunked originals are coherent',()=>{
  assert.equal(shadowingLessons.length,9);
  assert.equal(new Set(shadowingLessons.map(l=>l.id)).size,9);
  for(const level of shadowingLevels)assert.equal(shadowingLessons.filter(l=>l.level===level).length,3);
  for(const lesson of shadowingLessons){assert.equal(lesson.chunks.join(' '),lesson.text);assert.equal(findShadowingLesson(lesson.id),lesson);assert.ok(lesson.translation&&lesson.focus)}
  assert.equal(findShadowingLesson('missing'),undefined);
  assert.deepEqual(shadowingRatings,['retry','mostly','comfortable']);
});
test('only bounded whole millisecond recording durations accepted',()=>{
  for(const n of [500,1000,45000])assert.equal(validShadowingDuration(n),true);
  for(const n of [0,499,45001,501.5,NaN,Infinity])assert.equal(validShadowingDuration(n),false);
});
