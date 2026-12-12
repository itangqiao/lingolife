import test from 'node:test';
import assert from 'node:assert/strict';
import {interactiveContentDigest,interactiveRevisionId} from './studio-interactive-revisions';

test('interactive revision digest canonicalizes object key order and preserves array order',()=>{
 assert.equal(interactiveContentDigest({b:2,a:1}),interactiveContentDigest({a:1,b:2}));
 assert.notEqual(interactiveContentDigest({items:[1,2]}),interactiveContentDigest({items:[2,1]}));
 assert.notEqual(interactiveContentDigest({a:1}),interactiveContentDigest({a:2}));
});
test('interactive revision IDs are stable, type-scoped and version-scoped',()=>{
 const id=interactiveRevisionId('world-event','event-1',1);
 assert.equal(id,interactiveRevisionId('world-event','event-1',1));
 assert.notEqual(id,interactiveRevisionId('world-character','event-1',1));
 assert.notEqual(id,interactiveRevisionId('world-event','event-1',2));
 assert.match(id,/^iar-[a-f0-9]{40}$/);
});
