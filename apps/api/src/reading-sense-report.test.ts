import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeReadingSenseRecognition,readingRecognitionEligible,readingRecognitionLimit} from './reading-sense-report';
const sense={id:'s',fingerprint:'fp',part:'v.',meaning:'处理',mastery:'PASSIVE',word:{text:'address',normalized:'address'}};
const row=(id:string,body:string,day:number,result='recognized')=>({id,senseId:'s',senseFingerprint:'fp',term:'address',part:'v.',meaning:'处理',bodyHash:body.repeat(64),passageId:'article-'+id,paragraph:1,context:'We address the issue.',result,createdAt:new Date(Date.UTC(2026,11,day))});
test('repeat readings and article aliases share a body; first and latest sampled outcomes remain separate',()=>{
 const report=summarizeReadingSenseRecognition([sense],[row('new','a',3),row('first','a',1,'reinforce'),row('other','b',2),row('last','b',4,'reinforce')]);
 assert.equal(report.summary.multiBody,1);assert.equal(report.summary.multiFirstRecognized,0);assert.equal(report.summary.needsReinforcement,1);assert.equal(report.summary.senseBodyPairs,2);
 const item=report.items[0];assert.equal(item.records,4);assert.equal(item.firstRecognized,1);assert.equal(item.latestReinforce,1);assert.equal(item.contexts[0].latest,'reinforce');assert.equal(item.contexts[0].first,'recognized');assert.equal(item.contexts[1].first,'reinforce');assert.equal(item.contexts[1].latest,'recognized');
});
test('only current learned sense identity and valid body snapshots count',()=>{
 const stale=[{...row('stale','a',1),senseFingerprint:'old'},{...row('renamed','b',2),term:'old'},{...row('meaning','c',3),meaning:'地址'},{...row('part','d',4),part:'n.'},{...row('invalid','e',5),result:'correct'},{...row('hash','f',6),bodyHash:'bad'}];
 const report=summarizeReadingSenseRecognition([sense,{...sense,id:'new',mastery:'NEW'}],[...stale,row('valid','a',7),row('valid2','b',8),{...row('new','c',9),senseId:'new'}]);
 assert.equal(report.summary.eligible,1);assert.equal(report.summary.accepted,2);assert.equal(report.summary.multiFirstRecognized,1);assert.equal(report.summary.scanned,9);
 assert.equal(readingRecognitionEligible({...sense,meaning:' '}),false);assert.equal(readingRecognitionEligible({...sense,mastery:'NEW'}),false);
});
test('bounded recent sample is explicit, never claims old observations',()=>{
 const rows=Array.from({length:readingRecognitionLimit+1},(_,i)=>({...row(String(i),'a',1),createdAt:new Date(1000+i),result:i===0?'reinforce':'recognized'}));
 const report=summarizeReadingSenseRecognition([sense],rows);
 assert.equal(report.summary.limited,true);assert.equal(report.summary.scanned,1000);assert.equal(report.items[0].records,1000);assert.equal(report.items[0].firstRecognized,1);assert.equal(report.summary.multiBody,0);
 assert.equal(summarizeReadingSenseRecognition([sense],[]).summary.observed,0);
});
