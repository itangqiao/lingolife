import test from 'node:test';import assert from 'node:assert/strict';
import {buildMediaSearchIndex,filterMediaSearchIndex,mediaSourceCounts} from '../src/features/studio/media/model/studio-media-search.ts';
const roles={art:'场景插画','reading-illustration':'阅读配图'};
const ref=(role,level,title)=>({role,level,title,issues:[]});
const row=(id,refs=[],metadata)=>({id,locator:'/media/story/city/'+id+'.webp',kind:'image',status:'present',references:refs,metadata});
const rows=[row('bridge',[ref('art','A2','London'),ref('reading-illustration','B1','River')],{tags:['城市'],note:'sunset'}),row('park'),row('street',[ref('reading-illustration','A2','Street')])];
const defaults={query:'',source:'all',folder:'',level:'',usage:'',tag:'',kind:'',filter:''};
test('indexed search preserves source counts and same-reference facet matching',()=>{let reads=0;const index=buildMediaSearchIndex(rows,r=>{reads++;return r.metadata},roles);const find=f=>filterMediaSearchIndex(index,{...defaults,...f}).map(r=>r.id);assert.deepEqual(mediaSourceCounts(index),{all:3,story:1,reading:2,shared:1,none:1});assert.deepEqual(find({query:' SUNSET ',tag:'城市'}),['bridge']);assert.deepEqual(find({level:'A2',usage:'reading-illustration'}),['street']);assert.deepEqual(find({source:'shared',folder:'city'}),['bridge']);assert.deepEqual(find({source:'none'}),['park']);assert.equal(reads,3)});
test('metadata changes rebuild searchable text and issue filter remains correct',()=>{const index=buildMediaSearchIndex([{...rows[0],status:'missing'}],()=>({tags:['new'],note:'updated'}),roles);assert.equal(filterMediaSearchIndex(index,{...defaults,query:'sunset'}).length,0);assert.equal(filterMediaSearchIndex(index,{...defaults,query:'updated',filter:'issues'}).length,1)});
