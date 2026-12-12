import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyDiscovery,discoverySelection} from '../src/features/studio/model/studio-discovery-rules.ts';
const term={text:'apply',meaning:'申请',part:'v.',example:'I apply today.',count:1,source:'listed',lemma:null};
const match={text:'Apply',meaning:'使用',part:'v.',mastery:'ACTIVE',inBank:true,senses:[]};
test('separate new head, outside-bank membership, exact duplicate and possible sense',()=>{
 assert.equal(classifyDiscovery(term,undefined,undefined,100,['B1']).status,'new-head');
 assert.equal(classifyDiscovery(term,{...match,inBank:false},undefined,null,[]).status,'outside-bank');
 assert.equal(classifyDiscovery(term,match,undefined,null,[]).status,'possible-sense');
 assert.equal(classifyDiscovery(term,{...match,senses:[{meaning:'申请',part:'v.',archived:true}]},undefined,null,[]).status,'existing');
 assert.equal(classifyDiscovery({...term,text:'applied'},undefined,match,null,[]).status,'known-form');
});
test('handoff preserves canonical headword and rejects unresolved or malformed drafts',()=>{
 const row=classifyDiscovery(term,{...match,inBank:false},undefined,100,['B1','B1']);
 const selected=discoverySelection([row],[row.key]);
 assert.deepEqual(selected.heads,[{text:'Apply'}]);assert.equal(selected.tsv,'Apply\tv.\t申请\tI apply today.');
 assert.throws(()=>discoverySelection([{...row,meaning:''}],[row.key]));
 assert.throws(()=>discoverySelection([{...row,example:'a\nb'}],[row.key]));
 assert.throws(()=>discoverySelection([{...row,status:'known-form'}],[row.key]));
});
