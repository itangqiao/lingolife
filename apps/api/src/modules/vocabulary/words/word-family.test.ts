import test from 'node:test';
import assert from 'node:assert/strict';
import {familyHeadword,familyBlank,familyQuestion,rankFamilyQuestions} from './word-family';
const mk=(id:string,text:string,source='project-v1')=>({id,text,normalized:text,part:'noun',meaning:'含义',example:'We discussed '+text+' yesterday.',collocation:'discuss '+text,source});
test('whole words, case, and exactly one answer occurrence',()=>{
 assert.equal(familyHeadword(' Develop '),'develop');
 assert.equal(familyHeadword('develop!'),null);
 assert.equal(familyBlank('We develop a plan.','develop'),'We ____ a plan.');
 assert.equal(familyBlank('Development takes time.','develop'),null);
 assert.equal(familyBlank('Develop and develop.','develop'),null);
});
test('curated quiz choices are stable, unique, and exclude manual members',()=>{
 const rows=[mk('a','develop'),mk('b','development'),mk('c','developer'),mk('d','developed'),mk('e','developing','manual')];
 const q=familyQuestion(rows[0],rows)!;
 assert.equal(q.options[q.answer],'develop');assert.equal(new Set(q.options).size,4);
 assert.equal(q.options.includes('developing'),false);assert.equal(familyQuestion(rows[4],rows),null);
 assert.deepEqual(q,familyQuestion(rows[0],[...rows].reverse()));
});
test('recent mistake before unseen before correct',()=>{
 const a=mk('a','develop'),b=mk('b','development'),c=mk('c','developer');
 assert.deepEqual(rankFamilyQuestions([a,b,c],[{memberId:'b',correct:false},{memberId:'a',correct:true},{memberId:'b',correct:true}]).map(x=>x.id),['b','c','a']);
});
