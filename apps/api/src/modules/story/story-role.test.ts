import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PrismaClient } from '@prisma/client';
import { parseRoleReview, sendRoleTurn, finishRoleSession } from './story-role';
const turns=[{role:'assistant' as const,content:'Do you need a room?'},{role:'user' as const,content:'I am looking for a room.'}];
test('AI review must quote actual user utterances, not fabricated or assistant text',()=>{
 const review={summary:'表达清楚。',strengths:[{quote:'looking for a room',comment:'表达自然。'}],improvements:[{quote:'I am looking for a room.',suggestion:'I am looking for a room near the library.',reason:'补充地点。'}],nextPractice:'询问房租。'};
 assert.equal(parseRoleReview(JSON.stringify(review),turns).strengths[0].quote,'looking for a room');
 assert.throws(()=>parseRoleReview(JSON.stringify({...review,strengths:[{quote:'Do you need a room?',comment:'bad'}]}),turns));
 assert.throws(()=>parseRoleReview(JSON.stringify({...review,improvements:[{quote:'I want a car',suggestion:'test',reason:'test'}]}),turns));
});
test('role session persists real turns, handles retry and does not fabricate feedback',async()=>{
 let row={id:'session',level:'A2',provider:'api',scenarioId:'a2-01:role',revisionId:'a2-01:v1',snapshot:{role:'Mia',title:'Housing',category:'housing',situation:'Rent',opening:'Hi!',goals:['Ask about rent','Ask for directions','Confirm costs'],targets:[{senseId:'rent-fee',text:'rent',meaning:'房租'}],chapterTitle:'The Blue Door',plot:'Auckland story'},turns:[{role:'assistant',content:'Hi!'}],status:'active',version:0,review:null,updatedAt:new Date()};
 const db={storyRoleSession:{findUnique:async()=>row,updateMany:async({where,data}:any)=>{if(where.version!==row.version||where.status!==row.status)return {count:0};row={...row,...data,version:row.version+1};return {count:1}}}} as unknown as PrismaClient;
 let calls=0;
 const reply=async(_provider:unknown,system:string,history:unknown[])=>{calls++;assert.ok(system.includes('fictional role'));assert.equal(history.length,2);return 'The rent is paid each week.'};
 const input={id:'req',version:0,content:'What is the rent?'};
 const result=await sendRoleTurn(db,'session',input,reply);
 assert.equal(result.rounds,1);assert.equal(result.targetPresence[0].occurrences,1);assert.equal(result.version,1);
 assert.equal((await sendRoleTurn(db,'session',input,reply)).version,1);assert.equal(calls,1);
 await assert.rejects(()=>sendRoleTurn(db,'session',{...input,id:'other'},reply));
 const finish={id:'done',version:1,goals:[0],reflection:'Need practice',aiReview:false};
 const completed=await finishRoleSession(db,'session',finish,reply);
 assert.equal(completed.status,'completed');assert.equal(calls,1);
 assert.equal((await finishRoleSession(db,'session',finish,reply)).version,2);
 await assert.rejects(()=>finishRoleSession(db,'session',{...finish,goals:[0,1]},reply));
});
