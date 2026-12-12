import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultReaderPreferences,readReaderPreferences,writeReaderPreferences,readReaderPosition,readChapterBookmark,writeReaderPosition,clearReaderPosition} from '../src/features/story/model/story-reader-state.ts';

function memoryStorage(){
 const map=new Map();
 return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
}
test('reader settings are restored with defaults for invalid fields',()=>{
 const storage=memoryStorage();
 assert.deepEqual(readReaderPreferences(storage),defaultReaderPreferences);
 const settings={font:'large',highlight:false,tools:false};
 writeReaderPreferences(storage,settings);
 assert.deepEqual(readReaderPreferences(storage),settings);
 writeReaderPreferences(storage,{font:'invalid',highlight:'false',tools:false});
 assert.deepEqual(readReaderPreferences(storage),{font:'normal',highlight:true,tools:false});
});
test('paragraph bookmarks are isolated by chapter, level and revision',()=>{
 const storage=memoryStorage();
 const position={revisionId:'revision-1',anchor:'reader-p-0-2'};
 writeReaderPosition(storage,'A2','chapter-1',position);
 assert.deepEqual(readReaderPosition(storage,'A2','chapter-1','revision-1'),position);
 assert.equal(readReaderPosition(storage,'B1','chapter-1','revision-1'),null);
 assert.equal(readReaderPosition(storage,'A2','chapter-2','revision-1'),null);
 assert.equal(readReaderPosition(storage,'A2','chapter-1','revision-2'),null);
 writeReaderPosition(storage,'A2','chapter-1',{revisionId:'revision-1',anchor:'invalid'});
 assert.deepEqual(readReaderPosition(storage,'A2','chapter-1','revision-1'),position);
 clearReaderPosition(storage,'A2','chapter-1');
 assert.equal(readReaderPosition(storage,'A2','chapter-1','revision-1'),null);
});
test('corrupt or blocked storage cannot prevent reading',()=>{
 const corrupt={getItem:()=>'{',setItem(){},removeItem(){}};
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}};
 for(const storage of [null,corrupt,blocked]){
  assert.deepEqual(readReaderPreferences(storage),defaultReaderPreferences);
  assert.equal(readReaderPosition(storage,'A2','chapter-1','revision-1'),null);
  assert.doesNotThrow(()=>writeReaderPreferences(storage,defaultReaderPreferences));
  assert.doesNotThrow(()=>writeReaderPosition(storage,'A2','chapter-1',{revisionId:'revision-1',anchor:'reader-p-1-0'}));
  assert.doesNotThrow(()=>clearReaderPosition(storage,'A2','chapter-1'));
 }
});

test('only complete same-chapter bookmarks can identify a superseded edition',()=>{
 const storage=memoryStorage();
 const key='lingolife-story-reader-position-v1:B1:story';
 for(const value of [{revisionId:'v1'},{revisionId:' ',anchor:'story-text'},{anchor:'reader-p-0-3'},{revisionId:'v1',anchor:'invalid'}]){
  storage.setItem(key,JSON.stringify(value));
  assert.equal(readChapterBookmark(storage,'B1','story'),null);
 }
 const old={revisionId:'v1',anchor:'reader-p-0-3'};
 writeReaderPosition(storage,'B1','story',old);
 assert.deepEqual(readChapterBookmark(storage,'B1','story'),old);
 assert.equal(readReaderPosition(storage,'B1','story','v2'),null);
 assert.equal(readChapterBookmark(storage,'B1','other'),null);
 assert.equal(readChapterBookmark(storage,'A2','story'),null);
});
