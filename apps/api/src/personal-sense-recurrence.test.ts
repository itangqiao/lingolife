import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizePersonalSenseRecurrence, type PersonalSenseForRecurrence } from './personal-sense-recurrence';
const now=new Date('2026-12-09T10:00:00Z');
const book:PersonalSenseForRecurrence={id:'sense-book',wordId:'word-book',part:'n.',meaning:'书籍',word:{text:'book',normalized:'book',lexemeKey:'book'}};
const bankN:PersonalSenseForRecurrence={id:'sense-bank-n',wordId:'word-bank',part:'n.',meaning:'银行',word:{text:'bank',normalized:'bank',lexemeKey:'bank'}};
const bankV:PersonalSenseForRecurrence={id:'sense-bank-v',wordId:'word-bank',part:'v.',meaning:'银行',word:{text:'bank',normalized:'bank',lexemeKey:'bank'}};
const target={senseId:'lex-book',surface:'book',sense:{id:'lex-book',lexemeKey:'book',meaning:'书籍'},revision:{id:'rev-book',title:'A New Beginning',chapterId:'chapter-1',version:1,chapter:{level:'A2',chapterIndex:1},feedback:[{target:'book',lookedUp:true,understood:true,recall:'known',updatedAt:new Date('2026-12-08T08:00:00Z')}]}};
const bankTarget={...target,senseId:'lex-bank',surface:'bank',sense:{id:'lex-bank',lexemeKey:'bank',meaning:'银行'},revision:{...target.revision,id:'rev-bank',title:'At the Bank',chapterId:'chapter-bank',feedback:[{target:'bank',lookedUp:true,understood:true,recall:'known',updatedAt:now}]}};
test('links only exact unique senses and aggregates story, reading, dialogue and quiz evidence',()=>{
 const report=summarizePersonalSenseRecurrence({
  senses:[book,bankN,bankV],
  targets:[target,bankTarget],
  usage:[{senseId:'lex-book',kind:'expression',correct:null,selfAssessment:'independent',createdAt:new Date('2026-12-08T09:00:00Z'),sense:{lexemeKey:'book',meaning:'书籍'},revision:{title:'A New Beginning',chapterId:'chapter-1',chapter:{level:'A2',chapterIndex:1}}}],
  sessions:[{id:'role-1',level:'A2',snapshot:{title:'At the Bookshop',targets:[{senseId:'lex-book',text:'book',meaning:'书籍'}]},turns:[{role:'assistant',content:'Can I help you find a book?'},{role:'user',content:'I need a book for my English class.'},{role:'assistant',content:'Here is one.'}],updatedAt:new Date('2026-12-08T10:00:00Z')}],
  captures:[{id:'capture-1',wordId:'word-book',unitId:'reading-a2-1',level:'A2',paragraph:2,surface:'book',meaning:' 书籍 ',context:'I borrowed a book from the library.',createdAt:new Date('2026-12-07T10:00:00Z')}],
  quizzes:[{senseId:'sense-book',kind:'blank',correct:true,_count:{_all:2}}],
  now
 });
 const item=report.items.find(x=>x.senseId==='sense-book')!;
 assert.equal(item.channelCount,4);
 assert.deepEqual(item.channels,['故事','阅读','对话','义项练习']);
 assert.equal(item.storyOpportunities,1);
 assert.equal(item.storyTouched,1);
 assert.equal(item.contexts.find(x=>x.source==='story')?.chapterId,'chapter-1');
 assert.equal(item.contexts.find(x=>x.source==='story')?.level,'A2');
 assert.equal(item.storyLookups,1);
 assert.equal(item.storyUnderstood,1);
 assert.equal(item.storyRecallKnown,1);
 assert.equal(item.storyUsageAttempts,1);
 assert.equal(item.independentExpressions,1);
 assert.equal(item.readingCaptures,1);
 assert.equal(item.dialogueSessions,1);
 assert.equal(item.dialogueTurns,1);
 assert.equal(item.quizAttempts,2);
 assert.equal(item.quizCorrect,2);
 assert.equal(report.summary.multiChannel,1);
 assert.equal(report.summary.ambiguous,2);
 assert.equal(report.summary.mappedToStory,1);
 assert.equal(report.summary.unmapped,2);
 assert.equal(item.contexts.filter(x=>x.status==='recorded').length,4);
});
test('ambiguous same-meaning parts and assistant-only dialogue do not create false links',()=>{
 const report=summarizePersonalSenseRecurrence({
  senses:[bankN,bankV],
  targets:[bankTarget],
  usage:[],
  sessions:[{id:'role-assistant-only',level:'A2',snapshot:{title:'At the Bank',targets:[{senseId:'lex-bank',text:'bank',meaning:'银行'}]},turns:[{role:'assistant',content:'The bank is across the road.'},{role:'user',content:'I need some help.'}],updatedAt:now}],
  captures:[{id:'capture-bank',wordId:'word-bank',unitId:'reading-a2-2',level:'A2',paragraph:1,surface:'bank',meaning:'银行',context:'The bank is open.',createdAt:now}],
  quizzes:[],
  now
 });
 assert.equal(report.summary.ambiguous,2);
 assert.equal(report.summary.mappedToStory,0);
 assert.equal(report.items.find(x=>x.senseId==='sense-bank-n')?.channelCount,0);
 assert.equal(report.items.find(x=>x.senseId==='sense-bank-v')?.readingCaptures,0);
 assert.equal(report.summary.dialogueTurns,0);
});
test('story opportunities are deduplicated by chapter and latest published revision',()=>{
 const old={...target,revision:{...target.revision,id:'rev-old',version:1,title:'Old title',feedback:[{target:'book',lookedUp:true,understood:false,recall:null,updatedAt:new Date('2026-12-07T10:00:00Z')}]}};
 const latest={...target,revision:{...target.revision,id:'rev-new',version:2,title:'Latest title',feedback:[]}};
 const report=summarizePersonalSenseRecurrence({senses:[book],targets:[old,latest],usage:[],sessions:[],captures:[],quizzes:[],now});
 const item=report.items[0];
 assert.equal(item.storyOpportunities,1);
 assert.equal(item.storyTouched,1);
 assert.equal(item.storyLookups,1);
 assert.ok(item.contexts.some(x=>x.label==='Old title'&&x.status==='recorded'));
 assert.equal(item.contexts.filter(x=>x.status==='available').length,0);
});
