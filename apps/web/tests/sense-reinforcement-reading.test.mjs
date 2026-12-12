import test from 'node:test';
import assert from 'node:assert/strict';
import {senseReinforcementReading} from '../src/features/vocabulary/model/sense-reinforcement-reading.ts';
const row=(text,latestReinforce=1)=>({text,latestReinforce});
test('only unresolved reports become unique exact-word targets, in report order',()=>{
 const items=[row('ignored',0),row('Address',3),row('address',2),row('look up'),row('bad,term'),row('run'),row('other',-1),row('charge')];
 assert.deepEqual(senseReinforcementReading(items),{terms:['address','run','charge'],location:{name:'reading-lab',query:{targets:'address, run, charge',unopened:'1'}}});
});
test('no valid pending target means no reading link',()=>{
 assert.deepEqual(senseReinforcementReading([row('run',0),row('bad.*'),row('book',NaN),row('take',0.5)]),{terms:[],location:null});
 assert.deepEqual(senseReinforcementReading([]),{terms:[],location:null});
});
test('bounded recommendations respect the current reading catalog limits',()=>{
 const many=senseReinforcementReading(Array.from({length:10},(_,i)=>row(String.fromCharCode(97+i))));
 assert.equal(many.terms.length,8);
 const long=senseReinforcementReading(Array.from({length:8},(_,i)=>row(String.fromCharCode(97+i).repeat(99))));
 assert.equal(long.terms.length,4);assert.ok(long.location.query.targets.length<=500);
});
