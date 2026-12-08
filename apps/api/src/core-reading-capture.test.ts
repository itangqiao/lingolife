import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCapture } from './core-reading-capture';
const unit='a2:adaptive:parcel:v1';
test('capture identity preserves exact context and alternate meanings',()=>{
 const a=resolveCapture(unit,'A2',{paragraph:1,surface:' HOME ADDRESS ',meaning:'住宅地址'});
 assert.equal(a.surface,'home address');assert.equal(a.name,'阅读生词 · A2');
 assert.equal(a.part,'n.');assert.ok(a.context.includes('home address'));
 assert.equal(a.id,resolveCapture(unit,'A2',{paragraph:1,surface:'home address',meaning:'住宅地址'}).id);
 assert.notEqual(a.id,resolveCapture(unit,'A2',{paragraph:1,surface:'home address',meaning:'收件住址'}).id);
 assert.equal(resolveCapture(unit,'A2',{paragraph:1,surface:'shoes',meaning:''}).meaning,'');
 for(const [level,paragraph,surface] of [['B1',1,'home address'],['A2',2,'home address'],['A2',1,'home'],['A2',1,'shoe'],['A2',1,'old home']] as const){
  if(surface==='home')assert.ok(resolveCapture(unit,level,{paragraph,surface,meaning:''}));
  else assert.throws(()=>resolveCapture(unit,level,{paragraph,surface,meaning:''}));
 }
});
