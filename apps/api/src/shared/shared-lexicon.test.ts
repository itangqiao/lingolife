import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSenseReview, senseReviewStatus, registerLexemes } from './shared-lexicon';
import type { Prisma } from '@prisma/client';
const fixture={lexemeKey:' Charge ',meaning:'测试义项',cefr:'B1',evidence:'Synthetic test evidence',source:'https://example.invalid/fixture',confirmed:true};
test('CEFR review requires an explicitly confirmed sense and valid HTTPS source',()=>{
 assert.equal(parseSenseReview(fixture).lexemeKey,'charge');
 assert.equal(parseSenseReview({...fixture,cefr:'C2'}).cefr,'C2');
 for(const input of [{...fixture,cefr:'IELTS 7'},{...fixture,confirmed:false},{...fixture,source:'http://example.invalid'},{...fixture,source:'https://user:pass@example.invalid'},{...fixture,evidence:''}])assert.throws(()=>parseSenseReview(input));
});
test('a cited level is distinct from an explicitly reviewed sense',()=>{
 const evidence={cefr:'B1',source:'https://example.invalid',evidence:'fixture'};
 assert.equal(senseReviewStatus({...evidence,reviewedAt:null}),'source-provided');
 assert.equal(senseReviewStatus({...evidence,reviewedAt:new Date()}),'reviewed');
 assert.equal(senseReviewStatus({...evidence,cefr:null,reviewedAt:null}),'ungraded');
});
test('registering vocabulary deduplicates normalized shared spellings without creating levels or senses',async()=>{
 const recorded:{normalized:string;text:string;forms:string[]}[]=[];
 const tx={lexeme:{createMany:async({data}:{data:typeof recorded})=>{recorded.push(...data);return {count:data.length}}}} as unknown as Prisma.TransactionClient;
 await registerLexemes(tx,[{text:' Charge '},{text:'charge'},{text:'DON’T'},{text:"don't"}]);
 assert.deepEqual(recorded.map(r=>r.normalized),['charge',"don't"]);
 assert.ok(recorded.every(r=>r.forms.length===0));
});
