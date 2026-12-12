import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchListWords, visibleListWords } from '../src/features/vocabulary/model/wordList.ts';

const makeWord = (id, text, fields = {}) => ({
  id, text, part: 'n.', meaning: '词义', phonetic: '/sound/', example: 'Example.', mastery: 'NEW', ...fields,
});
const words = [
  makeWord('b', 'alpha', { meaning: ' ', part: ' ' }),
  makeWord('z', 'zebra', { mastery: 'ACTIVE', phonetic: '', part: 'v.' }),
  makeWord('a', 'alpha'),
];
const tags = new Map([
  ['a', [{ key: 'exam:雅思' }]],
  ['z', [{ key: 'exam:雅思' }, { key: 'exam:考研' }]],
]);
const match = { tag: 'all', mastery: 'all', pos: 'all', query: '', reportSearch: false };
const display = { readiness: 'all', missingPart: false, rawPart: '', quality: 'all', priority: false, alphabetic: false };
const ids = rows => rows.map(row => row.id);

test('exam intersection, mastery and canonical part of speech all narrow the same set', () => {
  assert.deepEqual(ids(matchListWords(words, tags, { ...match, tag: 'exam:雅思' })), ['z', 'a']);
  assert.deepEqual(ids(matchListWords(words, tags, { ...match, tag: 'exam:both', pos: 'verb' })), ['z']);
  assert.deepEqual(ids(matchListWords(words, tags, { ...match, tag: 'exam:both', mastery: 'NEW' })), []);
});

test('report queries omit phonetics and part, without narrowing ordinary search', () => {
  for (const [query, expected] of [[' /SoUnD/ ', ['b', 'a']], ['N.', ['a']]]) {
    assert.deepEqual(ids(matchListWords(words, tags, { ...match, query })), expected);
    assert.deepEqual(matchListWords(words, tags, { ...match, query, reportSearch: true }), []);
  }
  assert.deepEqual(ids(matchListWords(words, tags, { ...match, query: ' 词义 ', reportSearch: true })), ['z', 'a']);
});

test('display filters preserve pre-filter counts, row identity and the original order', () => {
  const matching = matchListWords(words, tags, match);
  assert.deepEqual(ids(visibleListWords(matching, tags, { ...display, readiness: 'missing', missingPart: true })), ['b']);
  assert.deepEqual(ids(visibleListWords(matching, tags, { ...display, readiness: 'ready', rawPart: ' V. ', quality: 'phonetic' })), ['z']);
  assert.equal(visibleListWords(matching, tags, { ...display, quality: 'complete' })[0], words[2]);
  assert.deepEqual(ids(matching), ['b', 'z', 'a']);
});

test('exam priority precedes alphabetic sorting; equal text breaks ties by id', () => {
  const frozen = Object.freeze([...words]);
  assert.deepEqual(ids(visibleListWords(frozen, tags, { ...display, alphabetic: true, priority: true })), ['z', 'a', 'b']);
  assert.deepEqual(ids(visibleListWords(frozen, tags, { ...display, alphabetic: true })), ['a', 'b', 'z']);
  assert.deepEqual(ids(visibleListWords(frozen, tags, display)), ['b', 'z', 'a']);
});
