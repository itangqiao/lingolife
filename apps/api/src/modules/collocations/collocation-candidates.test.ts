import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestChunks } from './collocation-candidates';
import { containsPhrase } from '../vocabulary/senses/sense-collocations';
const ref={phrase:'make a decision',meaning:'做出决定',label:'Lesson',level:'B1',headword:'decision',pos:'n.'};
const input={word:'decision',part:'n.',existing:[],sources:[{id:'a',text:'We make a decision today.'},{id:'b',text:'Please make a decision soon.'}]};
test('editorial phrase requires matching POS, headword and original evidence',()=>{
 const items=suggestChunks(input,containsPhrase,[ref]);
 assert.equal(items[0].kind,'editorial');assert.equal(items[0].referenceMeaning,'做出决定');assert.equal(items[0].occurrences,2);
 assert.equal(suggestChunks({...input,part:'v.'},containsPhrase,[ref]).some(c=>c.kind==='editorial'),false);
 assert.equal(suggestChunks({...input,existing:[' MAKE a decision ']},containsPhrase,[ref]).some(c=>c.phrase.toLowerCase()==='make a decision'),false);
});
test('repeated fragments need distinct original texts and do not invent translations',()=>{
 const rows=suggestChunks(input,containsPhrase,[]);
 assert.ok(rows.some(c=>c.phrase==='make a decision'&&c.kind==='fragment'&&!c.referenceMeaning));
 assert.deepEqual(suggestChunks({...input,sources:[input.sources[0],{...input.sources[0],id:'b'}]},containsPhrase,[]),[]);
 assert.deepEqual(suggestChunks({...input,sources:[{id:'a',text:'Make a, decision.'},{id:'b',text:'Make a, decision now.'}]},containsPhrase,[]),[]);
});
test('conflicting course meanings are not proposed as a translation',()=>{
 const rows=suggestChunks(input,containsPhrase,[ref,{...ref,meaning:'其他含义'}]);
 assert.equal(rows[0].kind,'fragment');assert.equal(rows[0].referenceMeaning,undefined);
});

test('repeated verb and adjective prepositional chunks survive weak-end filtering',()=>{
 const sources=[{id:'a',text:'We depend on reliable information.'},{id:'b',text:'They depend on local services.'}];
 const rows=suggestChunks({word:'depend',part:'v.',sources,existing:[]},containsPhrase,[]);
 assert.ok(rows.some(c=>c.phrase==='depend on'&&c.occurrences===2&&c.kind==='fragment'&&!c.referenceMeaning));
 assert.ok(!suggestChunks({word:'depend',part:'n.',sources,existing:[]},containsPhrase,[]).some(c=>c.phrase==='depend on'));
 const adjective=[{id:'a',text:'She is responsible for planning.'},{id:'b',text:'He is responsible for delivery.'}];
 assert.ok(suggestChunks({word:'responsible',part:'adj.',sources:adjective,existing:[]},containsPhrase,[]).some(c=>c.phrase==='responsible for'));
});
test('short multi-particle candidates need literal independent examples and preserve existing cards',()=>{
 const sources=[{id:'a',text:'We look forward to the meeting.'},{id:'b',text:'They look forward to the trip.'}];
 const input={word:'look',part:'verb',sources,existing:[]};
 const rows=suggestChunks(input,containsPhrase,[]);
 assert.ok(rows.some(c=>c.phrase==='look forward to'&&c.occurrences===2));
 assert.ok(!rows.some(c=>c.phrase==='look forward to the'));
 assert.ok(!suggestChunks({...input,existing:['LOOK FORWARD TO']},containsPhrase,[]).some(c=>c.phrase==='look forward to'));
 assert.deepEqual(suggestChunks({...input,sources:[{id:'a',text:'Look, forward to the meeting.'},{id:'b',text:'Look, forward to the trip.'}]},containsPhrase,[]),[]);
 assert.ok(!suggestChunks({...input,sources:[sources[0],{...sources[0],id:'b'}]},containsPhrase,[]).some(c=>c.phrase==='look forward to'));
});

test('weak headwords admit only qualifying particle fragments',()=>{
 const input={word:'be',part:'v.',sources:[{id:'a',text:'Please be on time.'},{id:'b',text:'Try to be on time.'}],existing:[]};
 assert.ok(suggestChunks(input,containsPhrase,[]).some(c=>c.phrase==='be on'&&c.occurrences===2));
 assert.ok(!suggestChunks({...input,part:'n.'},containsPhrase,[]).some(c=>c.phrase==='be on'));
 assert.ok(!suggestChunks(input,containsPhrase,[]).some(c=>c.phrase==='be on time'));
 assert.ok(!suggestChunks({...input,existing:['be on']},containsPhrase,[]).some(c=>c.phrase==='be on'));
});
