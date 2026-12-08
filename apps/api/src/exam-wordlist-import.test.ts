import { test } from 'node:test';
import assert from 'node:assert/strict';
import { examSources, parseExamWords, planExamBanks, readExamSource } from './exam-wordlist-import';

test('word-only lists preserve phrases, fold case and whitespace, and deduplicate',()=>{
 assert.deepEqual(parseExamWords('\uFEFFPlan\r\nplan\n food  chain \n\n'),{rows:3,words:['food chain','plan']});
 assert.throws(()=>parseExamWords('中文'),/Invalid word-list row/);
 assert.throws(()=>parseExamWords('a\0b'),/Invalid word-list row/);
 assert.throws(()=>readExamSource(Buffer.from('plan\n'),examSources[0]),/checksum mismatch/);
});
test('distinct source votes are separated by exam and never mistaken for frequency',()=>{
 const plan=planExamBanks([
  {source:examSources[0],words:['shared','shared','only-grad','core']},
  {source:examSources[1],words:['core','only-grad']},
  {source:examSources[3],words:['shared','core','only-ielts']},
  {source:examSources[4],words:['core','only-ielts']}
 ]);
 assert.deepEqual(plan.banks.slice(0,4).map(x=>x.words),[['core'],['core','shared'],['core','only-grad'],['core','only-ielts']]);
 assert.equal(plan.summary.unique,4);
 assert.equal(plan.summary.graduate,3);
 assert.equal(plan.summary.ielts,3);
 assert.throws(()=>planExamBanks([{source:examSources[0],words:['a']},{source:examSources[0],words:['b']}]),/Duplicate source/);
});
