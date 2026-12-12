import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareFamilyCoverage,summarizeFamilyCoverage,limitFamilyMembers} from '../src/features/studio/model/studio-family-coverage-rules.ts';
import {measureLibraryCoverage} from '../src/features/studio/catalog/model/studio-library-coverage-rules.ts';
const member=(text,part='')=>({text,part,source:'stored'});
const group=(id,kind,words,limited=false)=>({id,kind,label:id,root:words[0],source:'stored',members:words.map(w=>member(w)),limited});
const doc=(paragraphs,vocabulary=[])=>({assetId:'a',documentId:'d',paragraphs,vocabulary:vocabulary.map(text=>({text}))});
test('only explicitly related groups touching the bank are considered; related terms stay independent',()=>{
 const p=prepareFamilyCoverage([{text:'develop'},{text:'development'}],[group('f','family',['develop','development','developer','Developer']),group('x','family',['care','careful']),group('l','forms',['develop','developed','developing'])]);
 assert.equal(p.groups.length,2);assert.equal(p.probes.length,5);
 const m=measureLibraryCoverage(p.probes,[doc(['The developer developed a tool.'],['developer'])],[]),r=summarizeFamilyCoverage(p,m);
 assert.equal(r.families.coveredForms,1);assert.equal(r.families.bankMissingForms,2);assert.equal(r.families.coveredGroups,1);assert.equal(r.families.completeGroups,0);
 assert.equal(r.forms.coveredForms,1);assert.equal(r.forms.bankMissingForms,1);
 assert.equal(r.groups.find(g=>g.id==='f').members.find(m=>m.text==='develop').bodyAssets,0);
});
test('overlapping families deduplicate surface totals; unsupported and truncated groups stay incomplete',()=>{
 const p=prepareFamilyCoverage([{text:'care'}],[group('a','family',['care','careful']),group('b','family',['care','careful','C++']),group('c','family',['care','careful'],true)]);
 const r=summarizeFamilyCoverage(p,measureLibraryCoverage(p.probes,[doc(['Care. Careful.'],['care'])],[]));
 assert.equal(r.families.groups,3);assert.equal(r.families.distinctForms,3);assert.equal(r.families.coveredForms,2);assert.equal(r.families.listedForms,1);assert.equal(r.families.completeGroups,1);assert.equal(r.families.unsupportedForms,1);
});
test('missing exact bank members lead the bounded preview, empty input yields zero groups',()=>{
 const p=prepareFamilyCoverage([{text:'educate'},{text:'education'}],[group('covered','family',['educate','educator']),group('gap','family',['educate','education'])]);
 const r=summarizeFamilyCoverage(p,measureLibraryCoverage(p.probes,[doc(['Educate and educator.'])],[]));
 assert.equal(r.groups[0].id,'gap');assert.equal(r.groups[0].bankMissing,1);
 assert.equal(summarizeFamilyCoverage(prepareFamilyCoverage([],[]),new Map()).totalGroups,0);
});

test('bounded family members preserve root and a bank member beyond the initial scan',()=>{
 const first=Array.from({length:51},(_,i)=>member('form'+i));
 const capped=limitFamilyMembers(first,member('root'),member('late-bank-member'),50);
 assert.equal(capped.members.length,50);
 assert.ok(capped.limited);
 const prepared=prepareFamilyCoverage([{text:'late-bank-member'}],[{...group('long','family',['root']),...capped}]);
 assert.equal(prepared.groups.length,1);
 assert.ok(prepared.groups[0].members.some(m=>m.text==='root'));
 assert.ok(prepared.groups[0].members.some(m=>m.text==='late-bank-member'));
 assert.equal(summarizeFamilyCoverage(prepared,new Map()).families.completeGroups,0);
});
