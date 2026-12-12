import test from 'node:test';
import assert from 'node:assert/strict';
import {revisedImagePrompt,retainImageAttempts} from '../src/features/studio/model/studio-image-attempts.ts';
test('revision preserves original brief and bounds combined text',()=>{assert.match(revisedImagePrompt('Original scene','Change lighting'),/^Original scene/);assert.match(revisedImagePrompt('Original scene','Change lighting'),/Change lighting$/);assert.throws(()=>revisedImagePrompt('x'.repeat(4000),'change'));assert.throws(()=>revisedImagePrompt('scene',' '))});
test('attempt history retains distinct recent images',()=>{const a={path:'a',taskKey:'t',rowSnapshot:'s',prompt:'p',references:[],model:'m',bytes:1};const b={...a,path:'b'};assert.deepEqual(retainImageAttempts([a,b],b).map(x=>x.path),['b','a']);assert.equal(retainImageAttempts(Array.from({length:12},(_,i)=>({...a,path:String(i)})),b).length,12)});
