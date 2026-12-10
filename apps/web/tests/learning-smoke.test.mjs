import test from 'node:test';
import assert from 'node:assert/strict';
import {checks,localOrigin,verifyLearning} from '../scripts/learning-smoke.mjs';
const json=data=>new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}});
const date='2026-12-09',budget={goal:20,processed:0,left:20,available:0,due:0,target:0};
const rows=Array.from({length:365},(_,i)=>({date:new Date(Date.parse(date)-(364-i)*86400000).toISOString().slice(0,10),processed:0,promoted:0,reviewed:0,correct:0}));
const data=[
 {date,word:budget,specialties:['sense','collocation'].map(kind=>({...budget,kind,ids:[]}))},
 {windowDays:7,rows:[7,14,30].map(days=>({days,cohort:0,eligible:0,tested:0,correct:0,awaiting:0,unobserved:0,notDue:0,missed:0,rate:null,coverage:null}))},
 {through:date,rows,periods:[7,30,90,365].map(days=>({...rows.at(-1),days,start:rows[365-days].date,end:date,recallRate:null}))},
 {revision:null,store:{version:2,current:null,history:[]}},
 {today:date,total:0,matched:0,limit:30,items:[],overlapCounts:{},nextCursor:null},
 {today:date,active:0,ready:0,items:[]},
 {due:0,newCount:0,upcoming:0,missingExample:0,nextDueAt:null,items:[],recognition:{ready:0,reinforce:0,cooling:0,historyLimited:false}},
 []
];
test('read-only probe accepts empty data and requests only local GET endpoints',async()=>{
 const paths=[];const result=await verifyLearning('http://127.0.0.1:5173',{fetcher:async(url,options)=>{
  paths.push(url.pathname+url.search);assert.equal(options.method,'GET');assert.equal(options.redirect,'error');return json(data[paths.length-1]);
 }});
 assert.deepEqual(paths,checks.map(c=>c[1]));assert.ok(result.every(r=>r.ok));
});
test('rejects nonlocal or credential-bearing origins before fetching',async()=>{
 for(const url of ['https://example.com','http://user:pass@localhost','http://localhost/api','ftp://localhost','http://localhost/?q=1'])assert.throws(()=>localOrigin(url));
});
test('continues after bad responses without leaking response content',async()=>{
 let i=0;const result=await verifyLearning('http://localhost:5173',{fetcher:async()=>{
  const n=i++;if(n===0)return json({...data[0],word:{...budget,left:19}});
  if(n===1)return new Response('secret',{status:500});
  if(n===2)return new Response('secret');
  if(n===3)throw Error('secret');
  return json(data[n]);
 }});
 assert.deepEqual(result.map(r=>r.ok),[false,false,false,false,true,true,true,true]);
 assert.doesNotMatch(JSON.stringify(result),/secret/);
});

test('archive first page requires exactly the expected rows and continuation cursor',()=>{
 const validate=checks.find(c=>c[0]==='策略档案')[2];
 const items=Array.from({length:30},(_,i)=>({id:'entry-'+i,date,executionDays:[]}));
 const page={today:date,total:31,matched:31,limit:30,items,overlapCounts:Object.fromEntries(items.map(r=>[r.id,30])),nextCursor:items.at(-1).id};
 assert.doesNotThrow(()=>validate(page));
 assert.throws(()=>validate({...page,nextCursor:null}),/archive cursor/);
 assert.throws(()=>validate({...page,nextCursor:items[0].id}),/archive cursor/);
 assert.throws(()=>validate({...page,items:items.slice(0,29)}),/archive page/);
 const full={...page,total:30,matched:30,nextCursor:null};
 assert.doesNotThrow(()=>validate(full));
 assert.throws(()=>validate({...full,nextCursor:items.at(-1).id}),/archive cursor/);
 const short={...full,matched:1,items:items.slice(0,1)};
 assert.doesNotThrow(()=>validate(short));
});
