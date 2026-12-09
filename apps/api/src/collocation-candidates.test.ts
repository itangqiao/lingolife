import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestChunks } from './collocation-candidates';
import { containsPhrase } from './sense-collocations';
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
