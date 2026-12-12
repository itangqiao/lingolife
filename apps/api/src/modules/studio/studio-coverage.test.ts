import test from 'node:test';
import assert from 'node:assert/strict';
import {countLevels,uniqueLevelCounts,matrixGaps,type MatrixRow} from './studio-coverage';
test('coverage retains ungraded content without assigning inferred levels',()=>{
 const result=countLevels([{level:'a2',total:3},{level:null,total:2},{level:'B1-B2',total:4},{level:'A2',total:1}]);
 assert.equal(result.A2,4);assert.equal(result.unknown,6);assert.equal(result.C2,0);
});
test('stable resource ids deduplicate and conflicting labels remain unknown',()=>{
 const result=uniqueLevelCounts([{id:'a',level:'B1'},{id:'a',level:'B1'},{id:'b',level:'A1'},{id:'b',level:'A2'}]);
 assert.equal(result.B1,1);assert.equal(result.unknown,1);assert.equal(result.A1,0);
});
test('only supported available matrix rows with known supply suggest zero-label review',()=>{
 const base:MatrixRow={id:'grammar',label:'Grammar',unit:'item',source:'fixture',evidence:'fixture',status:'ok',counts:countLevels([{level:'B1',total:2},{level:null,total:3}])};
 assert.equal(matrixGaps([base]).length,5);assert.ok(matrixGaps([base]).every(g=>g.unknown===3));
 assert.deepEqual(matrixGaps([{...base,status:'unavailable',counts:null},{...base,id:'stories'},{...base,counts:countLevels([{level:null,total:5}])}]),[]);
});
