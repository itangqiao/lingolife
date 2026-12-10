import test from 'node:test';
import assert from 'node:assert/strict';
import {parseVisionReview,parseVisionResult} from './studio-image-vision';
const path='/media/story/generated/a.png';
test('vision request requires explicit image transfer confirmation',()=>{assert.throws(()=>parseVisionReview({path,prompt:'scene',references:[]}));assert.throws(()=>parseVisionReview({path:'/media/story/../a.png',prompt:'scene',references:[],confirmed:true}));assert.deepEqual(parseVisionReview({path,prompt:'scene',references:[path,'/media/story/ref.png','/media/story/ref.png'],confirmed:true}).references,['/media/story/ref.png'])});
test('vision result requires four distinct evidence-backed dimensions',()=>{const items=['character','scene','style','context'].map(id=>({id,status:'uncertain',evidence:'insufficient visible evidence'}));assert.equal(parseVisionResult({items,suggestion:'review manually'}).items.length,4);assert.throws(()=>parseVisionResult({items:[items[0],items[0],items[2],items[3]],suggestion:''}));assert.throws(()=>parseVisionResult({items:items.map(i=>({...i,status:'perfect'})),suggestion:''}))});
