import test from 'node:test';
import assert from 'node:assert/strict';
import {readAssessmentRoute,stageAssessmentRoute} from '../src/features/learning/model/assessment-route.ts';
test('stage task maps to relevant independent assessment without advancing unless ready',()=>{
 assert.deepEqual(stageAssessmentRoute('B1','locate','focus'),{assessment:'1',level:'B1',strategy:'scan'});
 assert.equal(stageAssessmentRoute('B1','gist','collect').strategy,'skim');
 assert.equal(stageAssessmentRoute('A2','reason','practice').strategy,'full');
 assert.deepEqual(stageAssessmentRoute('B1','gist','ready'),{assessment:'1',level:'B2',strategy:'full'});
 assert.equal(stageAssessmentRoute('C2','full','ready').level,'C2');
});
test('strict query validation rejects incomplete, unsupported and array values',()=>{
 const q=stageAssessmentRoute('A2','full','collect');
 assert.deepEqual(readAssessmentRoute(q),q);
 for(const q of [{},{assessment:'0',level:'B1',strategy:'full'},{assessment:'1',level:'B3',strategy:'full'},{assessment:'1',level:['B1'],strategy:'scan'},{assessment:'1',level:'A2',strategy:'unknown'}])assert.equal(readAssessmentRoute(q),null);
 assert.equal(stageAssessmentRoute('B3','full','ready'),null);
 assert.equal(stageAssessmentRoute('B1','unknown','ready'),null);
});
