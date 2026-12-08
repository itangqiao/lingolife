import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateBundle } from './story-import';
import { generationPrompt, parseGenerationInput, validateGenerated, type Context } from './story-generate';
const bundle=validateBundle(JSON.parse(readFileSync(resolve(__dirname,'../../../packages/db/content/story-v1.json'),'utf8')));
const prior=bundle.chapters.filter(c=>c.level==='A2').slice(0,1);
const sample=bundle.chapters.find(c=>c.id==='a2-02')!;
const context:Context={id:'a2-02',level:'A2',index:1,volume:1,assets:bundle.assets.map(a=>a.key),previous:prior,earlier:prior.map(c=>({id:c.id,title:c.title,topic:c.topic})),candidates:prior.flatMap(c=>c.targets.map(t=>({text:t.text,meaning:t.meaning,kind:'review' as const,evidence:t.evidence??null,priority:1}))),theme:'A workplace story',personalize:false};
const generated=()=>{
 const c=structuredClone(sample);
 // Use the reviewed meanings from the previous chapter, and ensure two real review targets.
 const review=c.targets.filter(t=>prior[0].targets.some(p=>p.text===t.text));
 for(const t of review){const p=prior[0].targets.find(p=>p.text===t.text)!;t.meaning=p.meaning;t.kind='review'}
 return c;
};
test('generation input enforces explicit level, provider and opt-in',()=>{
 assert.deepEqual(parseGenerationInput({level:'B1',provider:'api',theme:' test ',personalize:false}),{level:'B1',provider:'api',theme:'test',personalize:false});
 for(const input of [{level:'C1',provider:'api',theme:'x',personalize:false},{level:'A2',provider:'bad',theme:'x',personalize:false},{level:'A2',provider:'api',theme:'x'}])assert.throws(()=>parseGenerationInput(input));
});
test('prompt carries both branch openings and bounded vocabulary without source assertions',()=>{
 const p=JSON.parse(generationPrompt(context));
 assert.equal(p.level,'A2');
 assert.equal(p.context.previous[0].choices.length,2);
 assert.deepEqual(p.wordRange,[250,450]);
 assert.ok(p.context.candidates.every((t:Record<string,unknown>)=>!('evidence' in t)));
});
test('model cannot override chapter identity or manufacture CEFR source metadata',()=>{
 const c=generated();
 const fake={level:'A1',sense:'fake',source:'https://fake.invalid'};
 c.targets.forEach(t=>{t.evidence=fake as typeof t.evidence});
 const result=validateGenerated(JSON.stringify({...c,id:'b2-99',level:'B2',index:99}),context);
 assert.equal(result.id,'a2-02');
 assert.equal(result.level,'A2');
 assert.ok(result.targets.every(t=>t.evidence?.source!=='https://fake.invalid'));
});
test('malformed output, unregistered assets and fake review terms are rejected',()=>{
 assert.throws(()=>validateGenerated('not JSON',context));
 const bad=generated();bad.scenes[0].art='unregistered';
 assert.throws(()=>validateGenerated(JSON.stringify(bad),context));
 const fake=generated();const target=fake.targets.find(t=>!prior[0].targets.some(p=>p.text===t.text));assert.ok(target);target.kind='review';
 assert.throws(()=>validateGenerated(JSON.stringify(fake),context));
});
