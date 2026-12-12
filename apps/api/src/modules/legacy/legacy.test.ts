import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { parseLegacy } from './legacy';
const backup = () => ({format:'lingolife-backup',version:1,state:{words:[{word:'  Get Out Of ',meaning:'摆脱',status:'passive',example:'Get out of it.'}],banks:[{id:'a',name:'考研（示例）',words:['get out of']},{id:'b',name:'雅思（示例）',words:['get out of']}],currentBank:'b'},reading:{doc:{name:'a.txt',text:'Hello'},index:0}});
test('preserves shared membership, status and reading indicator',()=>{const result=parseLegacy(backup());assert.equal(result.words[0].normalized,'get out of');assert.equal(result.words[0].mastery,'PASSIVE');assert.equal(result.banks[0].words[0],result.banks[1].words[0]);assert.equal(result.currentBankId,'b');assert.equal(result.hasReading,true)});
test('rejects a bank referencing a missing word',()=>{const data=backup();data.state.banks[0].words=['missing'];assert.throws(()=>parseLegacy(data),/不存在/)});
test('rejects duplicate words after normalization',()=>{const data=backup();data.state.words.push({word:'get out of',meaning:'其他',status:'new',example:''});assert.throws(()=>parseLegacy(data),/重复/)});
test('rejects prototype property names masquerading as mastery',()=>{const data=backup();data.state.words[0].status='constructor';assert.throws(()=>parseLegacy(data),/无效/)});
