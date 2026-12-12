import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionaryCurationCandidates} from '../senses/sense-curation';
test('dictionary candidates retain only explicit same-line POS and preserve grouped glosses',()=>{
 const rows=dictionaryCurationCandidates('n. 记录；档案\\nv. 录制\n未标注释义\nadj. 中文; n. 其他\nvt. 保存\nn. 记录；档案\nadv. English only','s');
 assert.deepEqual(rows.map(r=>[r.part,r.meaning]),[['n.','记录；档案'],['v.','录制'],['vt.','保存']]);
 assert.equal(rows[0].snapshotId,'s');assert.equal(rows[0].sourceLine,'n. 记录；档案');
});
test('dictionary candidate limits and conservative validation',()=>{
 assert.deepEqual(dictionaryCurationCandidates('n. '+ '长'.repeat(2001)+'\nvt./vi. 运行\nn.','s'),[]);
 assert.equal(dictionaryCurationCandidates(Array.from({length:25},(_,i)=>'n. 释义'+i).join('\n'),'s').length,20);
});
