import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCompositionFeedback } from './collocation-composition-feedback';
const original='I share the bills with my friend.';
const targets=[{phrase:'share the bills',meaning:'分摊账单'},{phrase:'save money',meaning:'省钱'}];
const valid={dimensions:['task','coherence','grammar','vocabulary'].map(dimension=>({dimension,comment:'可以进一步补充理由。',excerpt:''})),targets:[{phrase:'share the bills',status:'appropriate',excerpt:'share the bills',comment:'用法合适。'},{phrase:'save money',status:'not-used',excerpt:'',comment:'尚未使用。'}],nextStep:'补充一个原因。',revision:original};
test('accept complete dimension and target feedback and preserve exact evidence',()=>{assert.deepEqual(parseCompositionFeedback(JSON.stringify(valid),original,targets),valid)});
test('reject missing, duplicate or fabricated feedback',()=>{
 assert.throws(()=>parseCompositionFeedback(JSON.stringify({...valid,dimensions:valid.dimensions.slice(1)}),original,targets));
 assert.throws(()=>parseCompositionFeedback(JSON.stringify({...valid,dimensions:[valid.dimensions[0],...valid.dimensions.slice(0,3)]}),original,targets));
 assert.throws(()=>parseCompositionFeedback(JSON.stringify({...valid,targets:[{...valid.targets[0],excerpt:'shared the bills'},valid.targets[1]]}),original,targets));
 assert.throws(()=>parseCompositionFeedback(JSON.stringify({...valid,targets:[valid.targets[0],valid.targets[0]]}),original,targets));
 assert.throws(()=>parseCompositionFeedback(JSON.stringify({...valid,targets:[{...valid.targets[0],excerpt:''},valid.targets[1]]}),original,targets));
});
