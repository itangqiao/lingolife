import {removeReadingDistractor} from '../src/features/studio/model/studio-candidate.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewStudioCandidate} from '../src/features/studio/model/studio-candidate.ts';
const question=(prompt)=>({prompt,options:['One','Two','Three'],answer:1,explanation:'答案依据原文。'});
const exercise={format:1,mode:'exercise',level:'B1',title:'Practice',questions:[question('First?'),question('Second?')]};
const reading={...exercise,mode:'reading',paragraphs:['First paragraph.','Second paragraph.'],vocabulary:[{text:'paragraph',meaning:'段落'}],mainIdea:'两段文章'};
test('parses reading and exercise without mutating original content',()=>{
 assert.deepEqual(reviewStudioCandidate(JSON.stringify(exercise),'exercise','B1').candidate,exercise);
 assert.deepEqual(reviewStudioCandidate(JSON.stringify(reading),'reading','B1').candidate,reading);
 assert.ok(reviewStudioCandidate('\x60\x60\x60json\n'+JSON.stringify(exercise)+'\n\x60\x60\x60','exercise','B1').candidate);
});
test('rejects malformed structure, wrong target, duplicate choices and invalid answers',()=>{
 for(const bad of [{...exercise,level:'C1'},{...exercise,mode:'reading'},{...exercise,questions:[question('Same?'),question('Same?')]},{...exercise,questions:[{...question('First?'),answer:5},question('Second?')]},{...exercise,questions:[{...question('First?'),options:['One',' one ']},question('Second?')]}]){
  const result=reviewStudioCandidate(JSON.stringify(bad),'exercise','B1');assert.equal(result.candidate,null);assert.ok(result.issues.length);
 }
 assert.equal(reviewStudioCandidate('plain text','exercise','B1').candidate,null);
 assert.equal(reviewStudioCandidate(JSON.stringify({...reading,paragraphs:[]}), 'reading','B1').candidate,null);
});


test('editing distractors retains the original answer instead of reassigning it',()=>{
 const q={options:['A','correct','C','D'],answer:1};
 removeReadingDistractor(q,3);assert.equal(q.answer,1);
 removeReadingDistractor(q,1);assert.deepEqual(q.options,['A','correct','C']);
 removeReadingDistractor(q,0);assert.deepEqual(q,{options:['correct','C'],answer:0});
});

test('reading illustration metadata round trips and empty arrays retain legacy shape',()=>{
 const illustration={paragraph:1,src:'/media/story/a.webp',alt:'A city',caption:'Opening scene'};
 const candidate={...reading,illustrations:[illustration]};
 assert.deepEqual(reviewStudioCandidate(JSON.stringify(candidate),'reading','B1').candidate,candidate);
 assert.deepEqual(reviewStudioCandidate(JSON.stringify({...reading,illustrations:[]}),'reading','B1').candidate,reading);
 assert.equal(reviewStudioCandidate(JSON.stringify({...reading,illustrations:[{...illustration,src:'https://example.com/a.webp'}]}),'reading','B1').candidate,null);
 assert.equal(reviewStudioCandidate(JSON.stringify({...exercise,illustrations:[illustration]}),'exercise','B1').candidate,null);
});
