import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCollocationSource, planCollocations } from './oanc-collocation-import';
function fixture(){
 return {meta:{source:'Open American National Corpus (OANC), https://anc.org/data/oanc/',min_joint_count:3,min_head_frequency:25,tokens_counted:10000,measure:'logDice'},entries:{decision:{NOUN:{freq:300,verb:[['make',145,11],['appeal',7,8]],adj:[['informed',11,9]]}},make:{VERB:{freq:500,noun_object:[['decision',145,11]]}}}};
}
test('preserves direction, POS, group frequency and raw pair metrics independently',()=>{
 const result=parseCollocationSource(fixture());
 assert.equal(result.headwordCount,2);assert.equal(result.groups.length,2);assert.equal(result.pairCount,4);
 const noun=result.groups.find(g=>g.headword==='decision')!;
 assert.equal(noun.frequency,300);
 assert.deepEqual(noun.partners.find(p=>p.relation==='verb')?.items[0],{partner:'make',count:145,logDice:11,rank:1});
 const file=Buffer.from(JSON.stringify(fixture()));
 assert.equal(planCollocations(file).snapshot.id,planCollocations(file).snapshot.id);
});
test('rejects unsupported relations, short tuples, low counts, normalized duplicates and missing metadata',()=>{
 const data=fixture();const noun=data.entries.decision.NOUN;
 assert.throws(()=>parseCollocationSource({...data,entries:{decision:{NOUN:{...noun,noun_object:[['x',5,8]]}}}}),/Invalid relation/);
 assert.throws(()=>parseCollocationSource({...data,entries:{decision:{NOUN:{freq:300,verb:[['make',145]]}}}}),/tuple/);
 assert.throws(()=>parseCollocationSource({...data,entries:{decision:{NOUN:{freq:300,verb:[['make',2,8]]}}}}),/count/);
 assert.throws(()=>parseCollocationSource({...data,entries:{...data.entries,Decision:data.entries.decision}}),/Duplicate/);
 assert.throws(()=>parseCollocationSource({...data,meta:{}}),/metadata/);
});
