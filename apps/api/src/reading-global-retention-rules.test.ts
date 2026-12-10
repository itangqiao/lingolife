import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRetentionEpisodes,mergeRetentionFailures} from './reading-global-retention-rules';
const start=new Date('2026-10-01T00:00:00Z'),at=(day:number)=>new Date(start.getTime()+day*86400000);
const member=(id:string,day:number,text=id)=>({id,text,promotionAt:at(day).toISOString()});
test('same promotion across plans is counted once; a new promotion is distinct',()=>{
 const result=selectRetentionEpisodes([[member('a',2,'new label'),member('a',5)],[member('a',2,'old label'),member('b',1)]],at(20));
 assert.equal(result.uniqueEpisodes,3);
 assert.equal(result.eligibleEpisodes,3);
 assert.deepEqual(result.episodes.map(e=>[e.member.id,e.member.promotionAt,e.member.text]),[['a',at(5).toISOString(),'a'],['a',at(2).toISOString(),'new label'],['b',at(1).toISOString(),'b']]);
});
test('immature episodes do not consume the query limit; exact day seven qualifies',()=>{
 const result=selectRetentionEpisodes([[member('young',14),member('older',1),member('exact',13)]],at(20),1);
 assert.equal(result.uniqueEpisodes,3);assert.equal(result.eligibleEpisodes,2);
 assert.equal(result.omittedEligibleEpisodes,1);assert.equal(result.episodes[0].member.id,'exact');
});
test('the global query limit is bounded and sorting is deterministic',()=>{
 const cohort=Array.from({length:205},(_,i)=>member(String(i).padStart(3,'0'),1)).reverse();
 const result=selectRetentionEpisodes([cohort],at(20),999);
 assert.equal(result.episodes.length,200);assert.equal(result.omittedEligibleEpisodes,5);
 assert.equal(result.episodes[0].member.id,'000');assert.equal(result.episodes[199].member.id,'199');
});
test('failures from distinct promotion episodes merge by stable word ID and latest failure',()=>{
 const older={wordId:'a',days:[7,14],lastMiss:at(15)},newer={wordId:'a',days:[7,30],lastMiss:at(31)};
 const result=mergeRetentionFailures([newer,older,older,{wordId:'b',days:[14],lastMiss:at(20)}]);
 assert.deepEqual(result,[{wordId:'a',days:[7,14,30],lastMiss:at(31)},{wordId:'b',days:[14],lastMiss:at(20)}]);
 assert.deepEqual(older.days,[7,14]);assert.equal(older.lastMiss.getTime(),at(15).getTime());
 assert.deepEqual(mergeRetentionFailures([]),[]);
});
