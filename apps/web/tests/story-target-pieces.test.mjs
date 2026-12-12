import assert from 'node:assert/strict';
import test from 'node:test';
import { splitStoryTargetPieces } from '../src/features/story/model/story-target-pieces.ts';

test('story highlighting preserves case, punctuation, and token boundaries', () => {
  const target = { text: 'rent', forms: ['rent', 'rented'], id: 'sense-1' };
  const text = 'RENT, rented; current rent_2 RENT.';
  assert.deepEqual(splitStoryTargetPieces(text, [target]), [
    { text: 'RENT', target }, { text: ', ', target: null },
    { text: 'rented', target }, { text: '; current rent_2 ', target: null },
    { text: 'RENT', target }, { text: '.', target: null },
  ]);
});

test('story highlighting uses the longest literal form and exact target over a shared form', () => {
  const base = { text: 'turn', forms: ['turn', 'turned'] };
  const exact = { text: 'turned', forms: ['turned'] };
  const phrase = { text: 'turn up', forms: ['turn up'] };
  const literal = { text: 'c++', forms: ['c++'] };
  const segments = splitStoryTargetPieces('Turn up; Turned, c++!', [base, exact, phrase, literal]);
  assert.deepEqual(segments.filter(item => item.target).map(item => item.text), ['Turn up', 'Turned', 'c++']);
  assert.strictEqual(segments[0].target, phrase);
  assert.strictEqual(segments[2].target, exact);
  assert.strictEqual(segments[4].target, literal);
  assert.equal(segments.map(item => item.text).join(''), 'Turn up; Turned, c++!');
});

test('story text with no target match is left unmodified', () => {
  assert.deepEqual(splitStoryTargetPieces('Read this.', []), [{ text: 'Read this.', target: null }]);
  assert.deepEqual(splitStoryTargetPieces('Read this.', [{ text: 'rent', forms: ['rent'] }]), [
    { text: 'Read this.', target: null }
  ]);
});
