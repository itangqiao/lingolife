import test from 'node:test';
import assert from 'node:assert/strict';
import {readingCandidateIssues,readingWordCount} from '../src/features/studio/model/studio-candidate.ts';
const candidate={format:1,mode:'reading',level:'B1',title:'An interview',paragraphs:['Mia went to an interview and decided to prepare for it carefully. She asked her friend for advice.','Her friend helped her understand the job and prepare a clear answer. She took the opportunity.'],vocabulary:[{text:'prepare',meaning:'准备'},{text:'take the opportunity',meaning:'抓住机会'}],mainIdea:'Preparation',questions:[]};
test('exact target matches, inflection and duplicate checks',()=>{
 assert.match(readingCandidateIssues(candidate).join(' '),/take the opportunity/);
 const valid={...candidate,vocabulary:[{text:'prepare',meaning:'准备'},{text:'took the opportunity',meaning:'抓住机会'}]};
 assert.deepEqual(readingCandidateIssues(valid),[]);
 assert.ok(readingWordCount(valid)>=30);
 assert.match(readingCandidateIssues({...valid,vocabulary:[...valid.vocabulary,{text:'Prepare',meaning:'准备'}]}).join(' '),/重复/);
 assert.match(readingCandidateIssues({...valid,paragraphs:['Short.']}).join(' '),/30/);
});

test('target phrases cannot cross punctuation or paragraph boundaries',()=>{
 const altered={...candidate,paragraphs:['Mia went to an interview and decided to prepare for it carefully. She asked her friend for advice.','Her friend helped her understand the job and prepare a clear answer. She took. The opportunity arrived.'],vocabulary:[{text:'took the opportunity',meaning:'抓住机会'}]};
 assert.match(readingCandidateIssues(altered).join(' '),/took the opportunity/);
 assert.match(readingCandidateIssues({...altered,paragraphs:['Mia went to an interview and decided to prepare for it carefully. She asked her friend for advice. She took','the opportunity when her friend helped her understand the job and prepare a clear answer.']}).join(' '),/took the opportunity/);
});
