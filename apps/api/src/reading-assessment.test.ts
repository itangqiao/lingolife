import test from 'node:test';
import assert from 'node:assert/strict';
import {assessmentAvailable,seenAssessmentBodies,assessmentSkillGroups} from './reading-assessment';
test('earlier starts including other IDs with the same body exclude assessment',()=>{
 const p=[{id:'a',body:'A text'},{id:'b',body:' A text '},{id:'c',body:'Another text'}];const seen=seenAssessmentBodies(p,['a','old']);
 assert.equal(assessmentAvailable(p[0],seen),false);assert.equal(assessmentAvailable(p[1],seen),false);assert.equal(assessmentAvailable(p[2],seen),true);
});
test('skill groups count real questions without inventing empty scores',()=>{
 assert.deepEqual(assessmentSkillGroups([{focus:'main-idea',ok:true},{focus:'evidence',ok:false},{focus:'inference',ok:true},{focus:'new-focus',ok:false}]),[{key:'gist',correct:1,total:1},{key:'locate',correct:0,total:1},{key:'reason',correct:1,total:1},{key:'other',correct:0,total:1}]);
 assert.ok(assessmentSkillGroups([]).every(g=>g.total===0));
});
