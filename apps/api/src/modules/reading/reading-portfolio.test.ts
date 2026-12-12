import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPortfolio,readingPortfolios,type PortfolioCandidate} from './reading-portfolio';
const item=(id:string,tokens:number,ready:string[],extra:Partial<PortfolioCandidate>={}):PortfolioCandidate=>({id,title:id,level:'B1',kind:'lab',tokens,coverage:96,ready,targets:[],...extra});
test('marginal ready forms are deduplicated; repeats and budget stay separate',()=>{
 const plan=buildPortfolio([item('a',400,['a','b','b']),item('b',400,['a','c']),item('c',400,['a','b'])],800,'all',95);
 assert.equal(plan.tokens,800);assert.equal(plan.distinctReady,3);assert.equal(plan.repeated,1);assert.deepEqual(plan.rows.map(r=>[r.id,r.added,r.repeated]),[['a',2,0],['b',1,1]]);
});
test('best single protects against greedy budget trap',()=>{
 const plan=buildPortfolio([item('short',400,['x','y','z','q','r']),item('long',1000,['a','b','c','d','e','f','g','h','i','j'])],1000,'all',95);
 assert.deepEqual(plan.rows.map(r=>r.id),['long']);assert.equal(plan.distinctReady,10);
});
test('levels, threshold and whole-document budget are enforced',()=>{
 const rows=[item('a',200,['a']),item('b',200,['b'],{coverage:92}),item('c',200,['c'],{level:'C1'}),item('d',200,['d'],{level:null}),item('huge',2000,['e']),item('bad',0,['f'])];
 assert.equal(buildPortfolio(rows,1000,'core',95).distinctReady,1);
 assert.equal(buildPortfolio(rows,1000,'all',90).distinctReady,4);
 assert.equal(readingPortfolios(rows).length,12);
});
test('target-only gain is valid and overlapping source IDs remain independent',()=>{
 const rows=[item('same',200,[],{targets:['acquire']}),item('same',200,[],{kind:'story',targets:['take part']}),item('duplicate',200,[],{targets:['acquire']})];
 const plan=buildPortfolio(rows,1000,'all',95);
 assert.equal(plan.rows.length,2);assert.equal(plan.distinctReady,0);assert.deepEqual(plan.coveredTargets,['acquire','take part']);
});
test('no eligible material produces explicit empty plan; six item cap',()=>{
 assert.equal(buildPortfolio([item('hard',200,['a'],{coverage:80})],1000,'core',95).rows.length,0);
 const plan=buildPortfolio(Array.from({length:12},(_,i)=>item(String(i),100,[String(i)])),2000,'all',95);
 assert.equal(plan.rows.length,6);assert.equal(plan.distinctReady,6);
});
