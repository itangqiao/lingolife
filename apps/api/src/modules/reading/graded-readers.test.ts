import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateReader, planChapter, verifyChapterPlan, canMarkReaderComplete } from './graded-readers';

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

test('serial plan reserves recurrence without reusing previous words as new',()=>{
 const words=Array.from({length:12},(_,i)=>({id:String(i),text:'word'+i,meaning:'释义',part:'n.',mastery:'NEW',levels:['B1']}));
 const plan=planChapter(words,'B1',[['word0','word1','word2','word3']],6);
 assert.equal(plan.all.length,6);
 assert.equal(plan.repeatTerms.length,2);
 assert.equal(plan.newTerms.length,4);
 assert.ok(plan.newTerms.every(t=>!['word0','word1','word2','word3'].includes(t.text)));
 assert.throws(()=>verifyChapterPlan(plan.newTerms.map(t=>t.text).join(' '),plan));
 assert.doesNotThrow(()=>verifyChapterPlan(plan.all.map(t=>t.text).join(' '),plan));
});
test('serial plan supports exhausted pool and prioritizes less repeated words',()=>{
 const plan=planChapter(candidates,'A1',[['train','station','ticket'],['train']],3);
 assert.equal(plan.newTerms.length,0);
 assert.equal(plan.repeatTerms.length,3);
 assert.notEqual(plan.repeatTerms[0].text,'train');
});
test('serial generation requires synopsis, standalone remains compatible',()=>{
 const payload={title:'A Trip',zh:'旅行',paragraphs};
 assert.throws(()=>validateReader(JSON.stringify(payload),'A1',candidates,true));
 assert.equal(validateReader(JSON.stringify({...payload,synopsis:'Mia arrives at the station.'}),'A1',candidates,true).synopsis,'Mia arrives at the station.');
});

test('completion only becomes available on last page',()=>{
 assert.equal(canMarkReaderComplete(0,4001),false);
 assert.equal(canMarkReaderComplete(4000,4001),true);
 assert.equal(canMarkReaderComplete(0,4000),true);
 assert.equal(canMarkReaderComplete(4001,4001),false);
 assert.equal(canMarkReaderComplete(0,0),false);
});
