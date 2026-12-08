import test from 'node:test';
import assert from 'node:assert/strict';
import { overviewWords, masteryCounts, filterOverview } from '../src/bank-overview.ts';
import { buildVocabularyTags } from '../src/vocabulary-tags.ts';

const apple={id:'a',text:'apple',meaning:'苹果',mastery:'NEW'};
const book={id:'b',text:'book',meaning:'书',mastery:'ACTIVE'};
const cat={id:'c',text:'cat',meaning:'猫',mastery:'PASSIVE'};
const dog={id:'d',text:'dog',meaning:'狗',mastery:'LEARNING'};
const banks=[
  {id:'1',name:'2025考研英语词汇红宝书',words:[book,apple]},
  {id:'2',name:'鸭圈雅思核心词2.0',words:[cat,apple]},
  {id:'3',name:'自定义',words:[dog]},
];
const tags=buildVocabularyTags(banks);

test('all collections include each shared word once, in alphabetical order',()=>{
  assert.deepEqual(overviewWords(banks,'all',tags).map(w=>w.id),['a','b','c','d']);
});
test('exam scopes include tagged shared words and exclude unrelated collections',()=>{
  assert.deepEqual(overviewWords(banks,'exam:考研',tags).map(w=>w.id),['a','b']);
  assert.deepEqual(overviewWords(banks,'exam:雅思',tags).map(w=>w.id),['a','c']);
});
test('individual bank scope returns only its words, including default mastery',()=>{
  assert.deepEqual(overviewWords(banks,'bank:2',tags).map(w=>w.id),['a','c']);
  assert.deepEqual(overviewWords(banks,'bank:missing',tags),[]);
});
test('counts use all four states; empty input stays zero',()=>{
  assert.deepEqual(masteryCounts(overviewWords(banks,'all',tags)),{NEW:1,PASSIVE:1,LEARNING:1,ACTIVE:1});
  assert.deepEqual(masteryCounts([]),{NEW:0,PASSIVE:0,LEARNING:0,ACTIVE:0});
});
test('mastery and trimmed case-insensitive word or meaning search combine',()=>{
  const words=overviewWords(banks,'all',tags);
  assert.deepEqual(filterOverview(words,'NEW',' APP ').map(w=>w.id),['a']);
  assert.deepEqual(filterOverview(words,'all','猫').map(w=>w.id),['c']);
  assert.deepEqual(filterOverview(words,'ACTIVE','猫'),[]);
  assert.equal(filterOverview(words,'all',' ').length,4);
});
