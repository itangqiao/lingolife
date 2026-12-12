import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorldEventContent} from './studio-world-event-editor';
const valid={title:'A cup of tea',category:'friendship',message:'Would you like a cup of tea?',choices:[
 {reply:'Yes, please.',outcome:'You share tea.',trust:2,closeness:1,cooperation:0},
 {reply:'Maybe another time.',outcome:'The invitation stays open.',trust:1,closeness:0,cooperation:0}
]};
test('world event parser accepts the current content contract and preserves optional branch metadata',()=>{
 const parsed=parseWorldEventContent({...valid,after:{eventId:'a2-01:world',choices:[0,1],delayDays:1},minTrust:4,optionalRomance:true});
 assert.equal(parsed.title,valid.title);assert.equal(parsed.choices.length,2);
 assert.deepEqual(parsed.after,{eventId:'a2-01:world',choices:[0,1],delayDays:1});
 assert.equal(parsed.optionalRomance,true);assert.equal(parsed.minTrust,4);
});
test('world event parser rejects missing fields, unsafe categories, malformed choices and unknown fields',()=>{
 for(const value of [
  {...valid,title:' '},
  {...valid,category:'system'},
  {...valid,choices:[valid.choices[0]]},
  {...valid,choices:[{...valid.choices[0],trust:6},valid.choices[1]]},
  {...valid,choices:[{...valid.choices[0],extra:'x'},valid.choices[1]]},
  {...valid,unexpected:true},
  {...valid,after:{eventId:'x',choices:[4],delayDays:1}},
  {...valid,minTrust:-1},
  {...valid,optionalRomance:'yes'}
 ])assert.throws(()=>parseWorldEventContent(value));
});
