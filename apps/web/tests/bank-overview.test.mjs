import test from 'node:test';
import assert from 'node:assert/strict';
import { overviewWords, masteryCounts, filterOverview, qualityCounts, qualityByBank, missingQualityFields, filterQuality, vocabularyReviewExport, classifyPart, posCounts, filterPos } from '../src/features/wordbooks/model/bank-overview.ts';
import { buildVocabularyTags } from '../src/features/vocabulary/model/vocabulary-tags.ts';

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

const complete={...apple,part:'n.',phonetic:'æpəl',example:'An apple.'};
const incomplete={...book,part:'  ',phonetic:'',example:'A book.'};
const noMeaning={...cat,meaning:'',part:'n.',phonetic:'kæt',example:''};
const qualityWords=[complete,incomplete,noMeaning];
test('quality audit counts fields independently and incomplete words once',()=>{
  assert.deepEqual(qualityCounts(qualityWords),{missing:{part:1,meaning:1,phonetic:1,example:1},incomplete:2,complete:1});
  assert.deepEqual(qualityCounts([]),{missing:{part:0,meaning:0,phonetic:0,example:0},incomplete:0,complete:0});
});
test('quality filters compose with search and mastery',()=>{
  assert.deepEqual(filterQuality(qualityWords,'incomplete').map(w=>w.id),['b','c']);
  assert.deepEqual(filterQuality(filterOverview(qualityWords,'ACTIVE','book'),'part').map(w=>w.id),['b']);
  assert.deepEqual(filterQuality(qualityWords,'meaning').map(w=>w.id),['c']);
  assert.equal(filterQuality(qualityWords,'all').length,3);
});
test('review export preserves raw fields and collection provenance for every matching word',()=>{
  const all=Array.from({length:101},(_,i)=>({...complete,id:i===0?'a':String(i)}));
  const result=vocabularyReviewExport(all,'all',tags);
  assert.equal(result.count,101);
  assert.equal(result.words.length,101);
  assert.equal(result.words[0].collections.length,2);
  assert.equal(result.words[0].phonetic,complete.phonetic);
  assert.deepEqual(result.words[0].missing,[]);
  const review=vocabularyReviewExport([incomplete],'exam:考研',tags);
  assert.deepEqual(review.words[0].missing,['part','phonetic']);
  assert.equal(review.words[0].part,'  ');
  assert.equal(review.words[0].mastery,'ACTIVE');
});

test('POS facets recognize multilingual and compound labels without substring confusion',()=>{
  assert.deepEqual(classifyPart('n.; v.'),['noun','verb']);
  assert.deepEqual(classifyPart('名词 / verb'),['noun','verb']);
  assert.deepEqual(classifyPart('adv.'),['adverb']);
  assert.deepEqual(classifyPart('n.v.'),['noun','verb']);
  assert.deepEqual(classifyPart('v. v. vt.'),['verb']);
  assert.deepEqual(classifyPart('phrasal verb'),['phrase']);
  assert.deepEqual(classifyPart(' '),['missing']);
  assert.deepEqual(classifyPart('adj.; unrecognized'),['adjective','other']);
  assert.deepEqual(classifyPart('constructor'),['other']);
});
test('POS counts allow multi-category words, keep original labels and compose with other filters',()=>{
  const words=[{...apple,part:'n.; v.'},{...book,part:'adv.'},{...cat,part:'名词'},{...dog,part:''}];
  const counts=posCounts(words);
  assert.equal(counts.noun,2);
  assert.equal(counts.verb,1);
  assert.equal(counts.adverb,1);
  assert.equal(counts.missing,1);
  assert.deepEqual(filterPos(words,'verb').map(w=>w.id),['a']);
  assert.deepEqual(filterPos(filterOverview(words,'PASSIVE',''),'noun').map(w=>w.id),['c']);
  assert.equal(filterPos(words,'noun')[0].part,'n.; v.');
});

 test('quality center counts shared words separately per bank and deduplicates within a bank',()=>{
  const rows=qualityByBank([{id:'a',words:[complete,incomplete,incomplete]},{id:'b',words:[incomplete,noMeaning]},{id:'empty',words:[]}]);
  assert.deepEqual(rows.map(r=>[r.id,r.total,r.complete,r.incomplete]),[['a',2,1,1],['b',2,0,2],['empty',0,0,0]]);
  assert.deepEqual(rows[1].missing,{part:1,meaning:1,phonetic:1,example:1});
  assert.deepEqual(missingQualityFields(incomplete),['part','phonetic']);
  assert.deepEqual(missingQualityFields(complete),[]);
  assert.deepEqual(filterQuality(qualityWords,'complete').map(w=>w.id),['a']);
});
