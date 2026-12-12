import test from 'node:test';
import assert from 'node:assert/strict';
import {parseGovernance,governanceToken,historicalEligibility,matchesGovernanceInput} from './studio-governance';
test('governance input is bounded, canonical and requires a reason',()=>{
 const input=parseGovernance({action:'assign-bank',ids:['b','a'],bankId:'bank',note:' reason '});
 assert.deepEqual(input.ids,['a','b']);assert.equal(input.note,'reason');
 assert.throws(()=>parseGovernance({...input,ids:['a','a']}));assert.throws(()=>parseGovernance({...input,bankId:null}));assert.throws(()=>parseGovernance({...input,note:' '}));
 const plan={input,bank:{id:'bank',name:'Bank'},rows:[{id:'a',title:'a',before:'none',after:'Bank',eligible:true,reason:'',stamp:'1'}]};
 assert.notEqual(governanceToken(plan),governanceToken({...plan,rows:[{...plan.rows[0],stamp:'2'}]}));
});
test('historical governance protects current and published versions and restores only archives',()=>{
 const row={publishedAt:null,version:1,latestVersion:2,state:'draft'};
 assert.equal(historicalEligibility('archive-history',row),'');
 assert.ok(historicalEligibility('archive-history',{...row,publishedAt:new Date()}));assert.ok(historicalEligibility('archive-history',{...row,version:2}));
 assert.ok(historicalEligibility('restore-history',row));assert.equal(historicalEligibility('restore-history',{...row,state:'archived'}),'');
});

test('persisted JSONB key order does not affect retry matching',()=>{
 const input=parseGovernance({action:'assign-bank',ids:['b','a'],bankId:'bank',note:'reason'});
 const stored={note:'reason',bankId:'bank',ids:['a','b'],action:'assign-bank'};
 assert.equal(matchesGovernanceInput(stored,input),true);
 assert.equal(matchesGovernanceInput({...stored,bankId:'other'},input),false);
});
