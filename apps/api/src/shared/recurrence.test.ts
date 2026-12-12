import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatEncounters, encounterId, matchVocabulary, rankVocabulary } from './recurrence';
test('matches full words and phrases, not substrings or different inflections',()=>{
 assert.equal(matchVocabulary('I can HANDLE it.','handle'),true);
 assert.equal(matchVocabulary('We handled it.','handle'),false);
 assert.equal(matchVocabulary('This is a handler.','handle'),false);
 assert.equal(matchVocabulary('We need to deal\nwith it.','deal with'),true);
 assert.equal(matchVocabulary('We deal, with it.','deal with'),false);
 assert.equal(matchVocabulary('I’m ready.','I\'m'),true);
 assert.equal(matchVocabulary('C++ is useful.','C++'),true);
 assert.equal(matchVocabulary('',''),false);
});
test('prioritizes mistakes and due reviews, then less recently encountered words',()=>{
 const now=new Date('2026-12-07T00:00:00Z');
 const words=[{id:'new-a',text:'alpha',mastery:'NEW'},{id:'new-b',text:'beta',mastery:'NEW'},{id:'wrong',text:'gamma',mastery:'ACTIVE'},{id:'due',text:'delta',mastery:'LEARNING'}];
 const ranked=rankVocabulary(words,[{wordId:'due',dueAt:'2026-12-06T00:00:00Z'}],['wrong'],[{wordId:'new-a',last:new Date('2026-12-06T00:00:00Z')}],now,4);
 assert.deepEqual(ranked.map(w=>w.id),['due','wrong','new-b','new-a']);
 assert.equal(ranked[0].reason,'复习到期');
});
test('records actual matching chat text once per word per message and separates input from reply',()=>{
 const words=[{id:'1',text:'handle',mastery:'NEW'},{id:'2',text:'deal with',mastery:'PASSIVE'}];
 const result=chatEncounters(words,'session',7,'I can handle it, handle it well.','How will you deal with it?');
 assert.deepEqual(result.map(({wordId,kind})=>({wordId,kind})),[{wordId:'1',kind:'chat_used'},{wordId:'2',kind:'chat_seen'}]);
 assert.equal(result[0].id,encounterId(['chat','session',7,'1','chat_used']));
 assert.deepEqual(chatEncounters(words,'session',7,'I handled it.','Fine.'),[]);
 assert.notEqual(encounterId(['reading','a',1]),encounterId(['reading','a',2]));
});
