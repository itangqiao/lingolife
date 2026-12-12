import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getStoryCast, storyCharacters } from '../src/features/story/model/story-characters.ts';

test('each season has a stable cast that follows the story bible',()=>{
  assert.deepEqual(getStoryCast('A2').map(person=>person.id),['learner','mia','alex','ben','sam','eva']);
  assert.deepEqual(getStoryCast('B1').map(person=>person.id),['learner','tom','leila','leo']);
  assert.deepEqual(getStoryCast('B2').map(person=>person.id),['learner','alex','nina','daniel','olivia']);
});

test('all recurring characters have complete reusable visual profiles',()=>{
  const profiles=Object.values(storyCharacters);
  assert.equal(new Set(profiles.map(person=>person.id)).size,profiles.length);
  for(const person of profiles){
    assert.ok(person.name);
    assert.ok(person.role);
    for(const colour of [person.skin,person.hair,person.clothing,person.accent])assert.match(colour,/^#[0-9a-f]{6}$/i);
    assert.ok(['short','bob','wavy','long','curly'].includes(person.hairStyle));
    assert.ok(['neutral','happy','focused','concerned'].includes(person.mood));
    assert.ok(['standing','wave','thinking','working'].includes(person.pose));
  }
});
