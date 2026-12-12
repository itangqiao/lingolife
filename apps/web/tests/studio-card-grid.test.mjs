import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCardGrid,serializeCardGrid,completeCardRow} from '../src/features/studio/production/model/studio-card-grid.ts';
import {planDraftPaste} from '../src/features/curation/model/curation-drafts.ts';
test('literal grid retains complete fields and maps to existing curation validation',()=>{
 const raw='book\tn.\t书\tRead a book.\npen\tn.\t笔';
 const rows=parseCardGrid(raw);
 assert.deepEqual(rows,[['book','n.','书','Read a book.'],['pen','n.','笔','']]);
 assert.ok(rows.every(completeCardRow));
 assert.equal(planDraftPaste(serializeCardGrid(rows),[{wordId:'w',text:'book',drafts:[],existing:[]},{wordId:'p',text:'pen',drafts:[],existing:[]}]).rows.length,2);
});
test('unknown or overflowing input remains available as raw source',()=>{
 assert.equal(parseCardGrid('Unstructured content'),null);
 assert.equal(parseCardGrid('book\tn.\t书\texample\textra'),null);
 assert.equal(parseCardGrid(Array(101).fill('book\tn.\t书').join('\n')),null);
 assert.throws(()=>serializeCardGrid([['book','n.','bad\tfield','']]));
 assert.deepEqual(parseCardGrid('\t\t\t'),[['','','','']]);
 assert.equal(completeCardRow(['book','','书','']),false);
});
