import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateReader } from './graded-readers';

const candidates=[{id:'1',text:'train',meaning:'火车',part:'n.',mastery:'NEW',levels:['A1']},{id:'2',text:'station',meaning:'车站',part:'n.',mastery:'NEW',levels:['A1']},{id:'3',text:'ticket',meaning:'票',part:'n.',mastery:'NEW',levels:['A1']}];
const paragraphs=Array.from({length:3},()=>('The train is at the station. I have a ticket. I walk slowly and look at the sky. ').repeat(4));
test('graded reader verifies actual word count and exact targets',()=>{
 const r=validateReader(JSON.stringify({title:'A Trip',zh:'旅行',paragraphs}),'A1',candidates);
 assert.equal(r.matched.length,3);
 assert.ok(r.count>=150);
});
test('graded reader rejects missing targets, short or mixed-language text',()=>{
 assert.throws(()=>validateReader(JSON.stringify({title:'A Trip',zh:'旅行',paragraphs:paragraphs.map(p=>p.replace(/train|station|ticket/g,'road'))}),'A1',candidates));
 assert.throws(()=>validateReader(JSON.stringify({title:'A Trip',zh:'旅行',paragraphs:['a','b','c']}),'A1',candidates));
 assert.throws(()=>validateReader(JSON.stringify({title:'A Trip',zh:'旅行',paragraphs:[...paragraphs,'中文']}),'A1',candidates));
});
