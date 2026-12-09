import test from 'node:test';
import assert from 'node:assert/strict';
import { containsPhrase, normalizeCollocation } from './sense-collocations';
test('source matching is case and whitespace insensitive with whole phrase boundaries',()=>{
 assert.equal(containsPhrase('We MAKE  A decision today.','make a decision'),true);
 assert.equal(containsPhrase('We remake a decision.','make a decision'),false);
 assert.equal(containsPhrase('He takes care of it.','take care'),false);
 assert.equal(containsPhrase('Use C++ here.','C++'),true);
 assert.equal(containsPhrase('anything',''),false);
});
test('normalized duplicate key includes meaning and type',()=>{
 const base={phrase:'make a decision',meaning:'做出决定',kind:'collocation' as const};
 assert.equal(normalizeCollocation(base).fingerprint,normalizeCollocation({...base,phrase:' MAKE  a decision '}).fingerprint);
 assert.notEqual(normalizeCollocation(base).fingerprint,normalizeCollocation({...base,meaning:'其他含义'}).fingerprint);
 assert.throws(()=>normalizeCollocation({...base,phrase:' '}));
});
