import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildReadingShelves} from '../src/features/reading/model/reading-shelves.ts';
test('series resumes first unfinished chapter and counts only explicit completions',()=>{
 const a={id:'a',seriesKey:'book',chapterIndex:1,completedAt:'2026-12-10'},b={id:'b',seriesKey:'book',chapterIndex:2,completedAt:null},c={id:'c',seriesKey:'book',chapterIndex:3,completedAt:null};
 const [s]=buildReadingShelves([c,a,b]);
 assert.equal(s.resume.id,'b');assert.equal(s.completed,1);assert.deepEqual(s.chapters.map(x=>x.id),['a','b','c']);
 assert.equal(buildReadingShelves([a])[0].resume.id,'a');
});
test('standalone documents stay separate',()=>assert.equal(buildReadingShelves([{id:'a'},{id:'b'}]).length,2));
