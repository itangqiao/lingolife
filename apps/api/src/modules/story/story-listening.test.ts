import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeListening } from './story-listening';
const lesson={title:'Practice',topic:'Directions',turns:[{speaker:'Mia',text:'Turn left.'}],questions:[{question:'Which way?',options:['Right','Left','Back'],correct:1,evidence:'Turn left.',explanation:'向左转。'}]};
test('scores actual choice, rejects incomplete and invalid answers',()=>{
 assert.deepEqual(gradeListening(lesson,[1]),{correct:1,total:1});
 assert.deepEqual(gradeListening(lesson,[0]),{correct:0,total:1});
 for(const answers of [[],[3],[-1],[.5],[1,0]])assert.throws(()=>gradeListening(lesson,answers));
});
