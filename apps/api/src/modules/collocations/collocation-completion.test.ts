import test from 'node:test';
import assert from 'node:assert/strict';
import { transferRules,matchTransferRules } from './collocation-error-transfer-content';
import { compositionCandidates,compositionEvidence } from './collocation-composition';
import { topicUnits } from '../immersion/topic-vocabulary-content';
test('expanded rule catalog covers all editorial levels and uses unique question ids',()=>{
 assert.equal(transferRules.length,16);
 assert.deepEqual([...new Set(transferRules.map(r=>r.level))].sort(),['A1','A2','B1','B2','C1','C2']);
 const ids=transferRules.flatMap(r=>r.questions.map(q=>q.id));assert.equal(new Set(ids).size,ids.length);
 for(const r of transferRules)for(const q of r.questions){assert.ok(q.options.length>=2&&q.correct>=0&&q.correct<q.options.length)}
 assert.deepEqual(matchTransferRules({issues:[{category:'grammar',excerpt:'despite of',replacement:'despite'}]},'We left despite of the rain.').map(r=>r.id),['despite-noun']);
});
test('composition requires at least two different same-topic confirmed phrases and checks literal evidence',()=>{
 const unit=topicUnits.find(u=>u.id==='a2:housing:v1')!;
 const chunks=unit.items.slice(0,2).map((i,n)=>({id:String(n),phrase:i.phrase,meaning:i.meaning,word:i.core?.headword??'rent',part:i.core?.pos??'n.',version:0,fingerprint:'f',senseFingerprint:'s'}));
 assert.equal(compositionCandidates(chunks.slice(0,1),[unit]).length,0);
 assert.equal(compositionCandidates(chunks,[unit],'B2').length,0);
 const candidates=compositionCandidates(chunks,[unit]);
 assert.equal(candidates.length,1);assert.equal(candidates[0].targets.length,2);
 assert.deepEqual(compositionEvidence('I pay the rent.',candidates[0].targets).map(e=>e.hit),[true,false]);
});
