import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {grammarFor,spiralGrammar} from '../src/spiral-grammar.ts';
test('grammar lessons follow the six story stages and cite actual sentences',()=>{
 const content=readFileSync(new URL('../../api/src/spiral-cafe-content.ts',import.meta.url),'utf8');
 const units=JSON.parse(content.slice(content.indexOf('=[')+1,content.lastIndexOf(';')));
 assert.deepEqual(spiralGrammar.map(x=>x.level),['A1','A2','B1','B2','C1','C2']);
 assert.equal(new Set(spiralGrammar.map(x=>x.unitId)).size,6);
 for(const u of units){
  const g=grammarFor(u.id);
  assert.ok(g,u.id);
  assert.equal(g.level,u.level);
  assert.ok(u.series.reading.some(p=>p.en.includes(g.quote)),g.title);
  assert.equal(g.questions.length,2);
  for(const q of g.questions){assert.equal(new Set(q.options).size,3);assert.ok(Number.isInteger(q.correct)&&q.options[q.correct]&&q.explanation)}
 }
 assert.equal(grammarFor('unknown'),undefined);
});
