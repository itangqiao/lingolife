import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readingPassages} from './reading-lab-content';
import {createReadingLabPassageEnvelope} from './reading-lab-publication-contract';
import {readCurrentReadingLabPassages,readPublishedReadingLabVersions,resolveReadingLabPassage} from './reading-lab-publications';

function dbFor(rows:{assetId:string;digest:string;level:string;candidate:unknown;createdAt:Date;documentId:string}[]){
 return {studioReadingPublication:{findMany:async()=>rows}} as unknown as Parameters<typeof readPublishedReadingLabVersions>[0];
}

test('new Lab sessions resolve to the latest published version',async()=>{
 const original=readingPassages[0],edited={...original,title:original.title+' revised'};
 const envelope=createReadingLabPassageEnvelope(edited);
 const db=dbFor([{assetId:'lab:'+original.id,digest:envelope.digest,level:edited.level,candidate:envelope,createdAt:new Date(),documentId:'doc-new'}]);
 assert.equal((await resolveReadingLabPassage(db,original.id))?.title,edited.title);
 assert.equal((await readCurrentReadingLabPassages(db)).find(p=>p.id===original.id)?.title,edited.title);
});

test('historical sessions resolve exact published and legacy static digests',async()=>{
 const original=readingPassages[0],edited={...original,title:original.title+' revised'};
 const envelope=createReadingLabPassageEnvelope(edited);
 const db=dbFor([{assetId:'lab:'+original.id,digest:envelope.digest,level:edited.level,candidate:envelope,createdAt:new Date(),documentId:'doc-new'}]);
 const legacy=await resolveReadingLabPassage(db,original.id,createReadingLabPassageEnvelope(original).digest);
 const published=await resolveReadingLabPassage(db,original.id,envelope.digest);
 assert.equal(legacy?.title,original.title);
 assert.equal(published?.title,edited.title);
 assert.equal(await resolveReadingLabPassage(db,original.id,'0'.repeat(64)),null);
});

test('invalid publication snapshots are ignored and static source remains available',async()=>{
 const original=readingPassages[0];
 const db=dbFor([{assetId:'lab:'+original.id,digest:'0'.repeat(64),level:original.level,candidate:{format:1},createdAt:new Date(),documentId:'invalid'}]);
 assert.equal((await resolveReadingLabPassage(db,original.id))?.title,original.title);
});

test('independent publications appear in the practice directory and resolve exact historical versions',async()=>{
 const id='cms:12345678-1234-4123-8123-123456789abc',original={...readingPassages[0],id},latest={...original,title:original.title+' revised'};
 const rows=[latest,original].map((p,i)=>{const e=createReadingLabPassageEnvelope(p);return {assetId:'lab:'+id,digest:e.digest,level:p.level,candidate:e,createdAt:new Date(1000-i),documentId:'independent-'+i}});
 const db=dbFor(rows);
 const directory=await readCurrentReadingLabPassages(db);
 assert.equal(directory.length,readingPassages.length+1);
 assert.equal(directory.filter(p=>p.id===id).length,1);
 assert.equal(directory.find(p=>p.id===id)?.title,latest.title);
 assert.equal((await resolveReadingLabPassage(db,id,rows[1].digest))?.title,original.title);
 assert.equal(await resolveReadingLabPassage(db,id,'0'.repeat(64)),null);
});
