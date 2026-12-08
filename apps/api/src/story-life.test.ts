import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lifeBudget } from './story-life';
const action=(day:number,cash:number,slots:number,id='a')=>({id,day,activityId:id,snapshot:{cash,slots}});
test('simulated budget charges rent once per elapsed world day and retains income and expenses',()=>{
 const b=lifeBudget('A2',2,[action(1,65,3),action(1,-18,1,'b'),action(2,0,2,'c')]);
 assert.equal(b.balance,272);assert.equal(b.income,65);assert.equal(b.spending,18);assert.equal(b.rent,25);
 assert.equal(b.spentToday,2);assert.equal(b.remaining,4);
});
test('each level has independent starting rules, and a negative balance is allowed without hiding debt',()=>{
 assert.equal(lifeBudget('A2',20,[]).balance,-225);
 assert.equal(lifeBudget('B1',1,[]).balance,400);
 assert.equal(lifeBudget('B2',1,[]).balance,800);
 assert.equal(lifeBudget('B2',2,[]).remaining,6);
});
