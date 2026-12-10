import test from 'node:test';
import assert from 'node:assert/strict';
import {explainUrl,lookupTerm,parseExplain} from './eudic-explain';
test('English lookup terms and fixed URL',()=>{
 assert.equal(lookupTerm("  take   off  "),"take off");
 assert.equal(lookupTerm("can't"),"can't");
 assert.equal(lookupTerm("https://evil.example"),null);
 assert.equal(lookupTerm("x".repeat(101)),null);
 const url=explainUrl("take off");assert.equal(url.origin,"https://api.frdic.com");assert.equal(url.pathname,"/api/open/v1/dicts/explain");assert.equal(url.searchParams.get("word"),"take off");
});
test('normalizes provisional fixture without inventing fields',()=>{
 assert.deepEqual(parseExplain({data:{word:'hello',phon:'/test/',exp:'fixture meaning',examples:[{src:'Hello.',trans:'你好。'}],synonyms:['hi','hi'],antonyms:[]}},'hello'),{word:'hello',phonetic:'/test/',meaning:'fixture meaning',examples:[{text:'Hello.',translation:'你好。'}],synonyms:['hi'],antonyms:[]});
 assert.deepEqual(parseExplain({data:{word:'hello',exp:'fixture'}},'hello'),{word:'hello',phonetic:'',meaning:'fixture',examples:[],synonyms:[],antonyms:[]});
});
test('rejects unrelated words, ambiguous results and unknown schema',()=>{
 assert.equal(parseExplain({data:{word:'other',exp:'fixture'}},'hello'),null);
 assert.equal(parseExplain({data:[{word:'hello',exp:'a'},{word:'hello',exp:'b'}]},'hello'),null);
 assert.equal(parseExplain({data:{unsupported:'anything'}},'hello'),null);
 assert.equal(parseExplain({message:'authorization failed'},'hello'),null);
});
