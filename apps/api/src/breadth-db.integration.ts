// Synthetic fixtures only; never use a learner database. Run after migrate deploy.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import 'reflect-metadata';
import { AppController, Database } from './routes';
import { planSpoken } from './oanc-spoken-import';
import { parseOancWritten, importOancBanks, oancSource } from './oanc-frequency-import';
import { planCollocations, importCorpusCollocations } from './oanc-collocation-import';
import { applyDictionary, selectDictionaryEntries } from './ecdict-import';
import { applyKnownWords, previewKnownWords } from './known-word-import';
import { recordBreadthDecision, readBreadthStatus } from './breadth-learning';
import { readFrequencyQueue } from './frequency-queue';
import { captureVocabularySnapshot } from './vocabulary-milestones';
import { expansionQueue, confirmExpansion } from './breadth-expansion';
import { readReadingRadar, saveReadingRadar, fillRadarMeaning } from './reading-radar';
const keys=['zzbreadthfixturealpha','zzbreadthfixturebeta','zzbreadthfixturegamma','zzbreadthfixturedelta'];
const [alpha,beta,gamma,delta]=keys;
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
async function verify(){
 if(process.env.BREADTH_DB_VERIFY!=='1')throw Error('Use an isolated, freshly migrated test database and explicitly set BREADTH_DB_VERIFY=1.');
 const db=new Database();
 try{
  assert.equal(await db.word.count({where:{normalized:{in:keys}}}),0,'Fixture already exists; use a fresh isolated database');
  assert.equal(await db.wordBreadthDecision.count(),0,'Breadth verification requires a fresh learning history');
  assert.equal(await db.knownVocabularyImport.count(),0,'Breadth verification requires a fresh import history');
  // The production parser accepts a reduced explicit limit for fixture tests.
  const writtenCsv=['lemma,pos,count,per_million,genres_present,n_magazine,n_academic,n_travel,n_government,n_fiction,n_letters',
    [alpha,'NOUN',20,5,1,20,0,0,0,0,0].join(','),
    [alpha,'VERB',10,2.5,1,10,0,0,0,0,0].join(','),
    [beta,'NOUN',25,6.25,1,25,0,0,0,0,0].join(','),
    [gamma,'NOUN',10,2.5,1,10,0,0,0,0,0].join(',')
  ].join('\n');
  const parsed=parseOancWritten(writtenCsv,3),sha=hash(writtenCsv);
  const written={snapshot:{...oancSource,id:'oanc-written-v1-'+sha,sourceSha256:sha,sourceRows:parsed.sourceRows},ranked:parsed.ranked,banks:[{name:'CI synthetic written '+sha,words:parsed.ranked.map(r=>r.lexemeKey)}]};
  const first=await importOancBanks(db,written),second=await importOancBanks(db,written);
  assert.equal(first.createdWords,3);assert.equal(second.createdWords,0);assert.equal(second.addedLinks,0);
  assert.equal(await db.lexemeFrequency.count({where:{snapshotId:first.snapshotId}}),3);
  const spoken=planSpoken(Buffer.from('word,count,per_million\n'+beta+',20,5\n'+alpha+',10,2.5\n'+delta+',5,1.25\n'));
  const spokenResult=await importOancBanks(db,spoken);
  assert.equal(spokenResult.createdWords,1);
  assert.notEqual(spokenResult.snapshotId,first.snapshotId);
  assert.equal(await db.word.count({where:{normalized:{in:keys}}}),4);
  assert.deepEqual((await readFrequencyQueue(db,{snapshotId:first.snapshotId,mode:'all'})).rows.map(r=>r.lexemeKey),[alpha,beta,gamma]);
  assert.deepEqual((await readFrequencyQueue(db,{snapshotId:spokenResult.snapshotId,mode:'all'})).rows.map(r=>r.lexemeKey),[beta,alpha,delta]);
  await db.word.update({where:{normalized:alpha},data:{meaning:'手工释义',part:'手工词性',phonetic:'manual',mastery:'ACTIVE'}});
  const csv='word,phonetic,definition,translation,pos,exchange\n'+keys.map(k=>k+',fixture,fixture,n. 测试释义,n:100,').join('\n');
  const entries=selectDictionaryEntries(csv,new Set(keys)).entries;
  assert.equal(entries.length,4);
  const dictionary=await applyDictionary(db,hash(csv),entries);
  assert.equal(dictionary.meaning,3);assert.equal(dictionary.phonetic,3);assert.equal(dictionary.part,3);
  const original=await db.word.findUniqueOrThrow({where:{normalized:alpha}});
  assert.deepEqual([original.meaning,original.part,original.phonetic,original.mastery],['手工释义','手工词性','manual','ACTIVE']);
  const repeated=await applyDictionary(db,hash(csv),entries);
  assert.deepEqual([repeated.meaning,repeated.phonetic,repeated.part],[0,0,0]);
  const corpus=planCollocations(Buffer.from(JSON.stringify({meta:{source:'Open American National Corpus (OANC), https://anc.org/data/oanc/',min_joint_count:3,min_head_frequency:25,tokens_counted:1000,measure:'logDice'},entries:{[alpha]:{NOUN:{freq:30,verb:[[beta,5,8]]}}}})));
  const imported=await importCorpusCollocations(db,corpus);
  assert.equal(imported.pairs,1);assert.equal((await importCorpusCollocations(db,corpus)).groups,1);
  assert.equal(await db.lexemeCorpusCollocation.count({where:{snapshotId:imported.snapshotId}}),1);
  const b=await db.word.findUniqueOrThrow({where:{normalized:beta}}),g=await db.word.findUniqueOrThrow({where:{normalized:gamma}});
  const now=new Date('2026-12-09T02:00:00Z'),day=86400000;
  const later={id:randomUUID(),action:'later' as const};
  const deferred=await recordBreadthDecision(db,b.id,later,now);
  assert.equal(deferred.decision.dueAt?.getTime(),now.getTime()+day);
  assert.equal((await recordBreadthDecision(db,b.id,later,now)).replayed,true);
  await assert.rejects(()=>recordBreadthDecision(db,b.id,{id:later.id,action:'known'},now));
  await assert.rejects(()=>recordBreadthDecision(db,b.id,{id:randomUUID(),action:'later'},now));
  const stats=await readBreadthStatus(db,now);
  assert.equal(stats.today.actions,1);assert.equal(stats.deferred,1);
  assert.equal((await readBreadthStatus(db,new Date(now.getTime()+day))).due,1);
  const next=await recordBreadthDecision(db,b.id,{id:randomUUID(),action:'later'},new Date(now.getTime()+day));
  assert.equal(next.decision.dueAt?.getTime(),now.getTime()+4*day);
  await recordBreadthDecision(db,g.id,{id:randomUUID(),action:'known'},now);
  assert.equal((await db.word.findUniqueOrThrow({where:{id:g.id}})).mastery,'PASSIVE');
  // Re-import does not duplicate a batch, erase higher mastery or remove the history of a deferred word.
  const input={text:[alpha,beta,'ZZBREADTHFIXTUREBETA',delta].join('\n'),format:'txt' as const,column:0,header:false,sourceName:'CI synthetic known words'};
  const preview=await previewKnownWords(db,input);
  assert.equal(preview.unique,3);assert.equal(preview.duplicates,1);assert.equal(preview.promote,2);
  await assert.rejects(()=>applyKnownWords(db,{...input,id:preview.id,confirmed:false}));
  const applied=await applyKnownWords(db,{...input,id:preview.id,confirmed:true});
  assert.equal(applied.promoted,2);assert.equal(applied.unchanged,1);
  assert.equal((await applyKnownWords(db,{...input,id:preview.id,confirmed:true})).replayed,true);
  assert.equal(await db.knownVocabularyImportEntry.count({where:{importId:preview.id}}),3);
  assert.equal(await db.wordBreadthState.count({where:{wordId:b.id}}),0);
  assert.equal(await db.wordBreadthDecision.count({where:{wordId:b.id}}),2);
  assert.equal((await db.word.findUniqueOrThrow({where:{id:b.id}})).mastery,'PASSIVE');
  assert.equal((await db.word.findUniqueOrThrow({where:{normalized:alpha}})).mastery,'ACTIVE');
  assert.equal((await readFrequencyQueue(db,{snapshotId:first.snapshotId,mode:'ready'})).total,0);
  // An article-derived learning plan keeps its baseline and reuses personal words.
  const radarNew='zzradarfixturenew',radarOther='zzradarfixtureother';
  const document=await db.readingDocument.create({data:{name:'CI reading radar',text:[alpha,alpha,radarNew,radarNew,radarOther].join(' ')}});
  const before=await readReadingRadar(db,document.id);
  assert.equal(before.coverage.exactPercent,40);
  assert.equal(before.candidates[0].token,radarNew);
  assert.equal(before.candidates[0].count,2);
  await assert.rejects(()=>saveReadingRadar(db,document.id,{digest:before.digest,tokens:[alpha]}));
  const saved=await saveReadingRadar(db,document.id,{digest:before.digest,tokens:[radarNew]});
  assert.equal(saved.createdWords,1);
  assert.equal(saved.addedLinks,1);
  const after=await readReadingRadar(db,document.id);
  assert.equal(after.plans[0].baselinePercent,40);
  assert.equal(after.plans[0].projectedPercent,80);
  assert.equal(after.plans[0].currentPercent,40);
  assert.equal(after.plans[0].missingMeaning,1);
  await fillRadarMeaning(db,document.id,saved.id,{token:radarNew,meaning:'测试释义'});
  await assert.rejects(()=>fillRadarMeaning(db,document.id,saved.id,{token:radarNew,meaning:'覆盖已有释义'}));
  const w=await db.word.findUniqueOrThrow({where:{normalized:radarNew}});
  assert.equal(w.meaning,'测试释义');
  assert.equal(w.mastery,'NEW');
  assert.equal(await db.vocabularyEncounter.count({where:{wordId:w.id}}),0);
  await recordBreadthDecision(db,w.id,{id:randomUUID(),action:'known'},now);
  const learned=await readReadingRadar(db,document.id);
  assert.equal(learned.plans[0].currentPercent,80);
  assert.equal(learned.plans[0].known,1);
  assert.equal(learned.plans[0].deltaPercent,40);
  assert.equal((await saveReadingRadar(db,document.id,{digest:before.digest,tokens:[radarNew]})).replayed,true);
  assert.equal(await db.readingRadarPlan.count({where:{documentId:document.id}}),1);
  // Isolated personal units: independent mastery, stale content and archive checks.
  const s1=await db.wordSense.create({data:{wordId:original.id,part:'n.',meaning:'测试义项一',fingerprint:hash('sense-one')}});
  const s2=await db.wordSense.create({data:{wordId:original.id,part:'v.',meaning:'测试义项二',fingerprint:hash('sense-two'),mastery:'ACTIVE'}});
  const single=await db.wordSense.create({data:{wordId:b.id,part:'n.',meaning:'独立义项',fingerprint:hash('sense-single')}});
  const chunk=await db.wordSenseCollocation.create({data:{senseId:s1.id,senseFingerprint:s1.fingerprint,phrase:alpha+' test',meaning:'测试搭配',kind:'fixed',fingerprint:hash('chunk')}});
  const range={snapshotId:first.snapshotId,band:'1'};
  const multi=await expansionQueue(db,{kind:'sense',...range});
  assert.equal(multi.items.some(x=>x.id===s1.id),true);assert.equal(multi.items.some(x=>x.id===single.id),false);
  assert.equal((await expansionQueue(db,{kind:'sense',multiOnly:'false',...range})).items.some(x=>x.id===single.id),true);
  assert.equal((await expansionQueue(db,{kind:'collocation',category:'fixed',...range})).items.find(x=>x.id===chunk.id)?.fingerprint,chunk.fingerprint);
  const a={senseId:s1.id,senseFingerprint:s1.fingerprint};
  await assert.rejects(()=>confirmExpansion(db,'sense',s1.id,{...a,senseFingerprint:'stale'}));
  assert.equal((await confirmExpansion(db,'sense',s1.id,a)).promoted,true);
  assert.equal((await confirmExpansion(db,'sense',s1.id,a)).promoted,false);
  assert.equal((await confirmExpansion(db,'sense',s2.id,{senseId:s2.id,senseFingerprint:s2.fingerprint})).promoted,false);
  const c={...a,fingerprint:chunk.fingerprint,version:chunk.version};
  await assert.rejects(()=>confirmExpansion(db,'collocation',chunk.id,{...c,fingerprint:'stale'}));
  await assert.rejects(()=>confirmExpansion(db,'collocation',chunk.id,{...c,version:chunk.version+1}));
  assert.equal((await confirmExpansion(db,'collocation',chunk.id,c)).promoted,true);
  assert.equal((await confirmExpansion(db,'collocation',chunk.id,c)).promoted,false);
  assert.equal((await db.wordSense.findUniqueOrThrow({where:{id:s2.id}})).mastery,'ACTIVE');
  assert.equal((await db.word.findUniqueOrThrow({where:{id:original.id}})).mastery,'ACTIVE');
  assert.equal((await db.wordSense.findUniqueOrThrow({where:{id:s1.id}})).reviewVersion,s1.reviewVersion);
  assert.equal((await db.wordSenseCollocation.findUniqueOrThrow({where:{id:chunk.id}})).reviewVersion,chunk.reviewVersion);
  await db.wordSense.update({where:{id:s1.id},data:{archivedAt:new Date()}});
  await assert.rejects(()=>confirmExpansion(db,'collocation',chunk.id,c));
  const snapshotTime=new Date('2026-12-09T02:00:00Z');
  await captureVocabularySnapshot(db,snapshotTime);
  const snap=await db.vocabularyDailySnapshot.findUniqueOrThrow({where:{date:'2026-12-09'}});
  await db.word.update({where:{id:original.id},data:{mastery:'NEW'}});
  await captureVocabularySnapshot(db,new Date(snapshotTime.getTime()+60000));
  const decreased=await db.vocabularyDailySnapshot.findUniqueOrThrow({where:{date:'2026-12-09'}});
  assert.equal(decreased.knownForms,snap.knownForms-1);
  assert.equal(await db.vocabularyDailySnapshot.count({where:{date:'2026-12-09'}}),1);
  await captureVocabularySnapshot(db,snapshotTime);
  assert.equal((await db.vocabularyDailySnapshot.findUniqueOrThrow({where:{date:'2026-12-09'}})).capturedAt.getTime(),decreased.capturedAt.getTime());
  // Invoke the actual controller methods on the isolated database. DTO transport
  // validation is covered separately; this tests the real transaction and reads.
  const controller=new AppController(db);
  const bank=await db.bank.create({data:{name:'CI curation regression',nameKey:'ci curation regression'}});
  await db.bankWord.createMany({data:[{bankId:bank.id,wordId:original.id},{bankId:bank.id,wordId:b.id}]});
  const page=await controller.bankSenseCuration(bank.id,'0','1',undefined,'all');
  assert.equal(page.total,2);assert.equal(page.items.length,1);
  assert.ok(page.items[0].dictionaryCandidates.some(x=>x.part==='n.'&&x.meaning==='测试释义'));
  const items=[
   {wordId:original.id,expectedText:original.text,part:'adj.',meaning:'审核回归甲',example:'This '+original.text+' is a test.'},
   {wordId:b.id,expectedText:b.text,part:'adj.',meaning:'审核回归乙',example:''}
  ];
  const scope={wordId:{in:[original.id,b.id]}},beforeCount=await db.wordSense.count({where:scope});
  const quality=await controller.previewBankSenseCuration(bank.id,{items});
  assert.equal(quality.summary.checked,2);assert.equal(quality.summary.missingExample,1);
  assert.equal(quality.summary.exampleFormat,0);
  assert.equal(await db.wordSense.count({where:scope}),beforeCount,'Preview must remain read-only');
  const wrongMember={items:[items[0],{...items[1],wordId:g.id,expectedText:g.text}]};
  await assert.rejects(()=>controller.previewBankSenseCuration(bank.id,wrongMember));
  await assert.rejects(()=>controller.saveBankSenseCuration(bank.id,wrongMember));
  const stale={items:[items[0],{...items[1],expectedText:'renamed fixture'}]};
  await assert.rejects(()=>controller.previewBankSenseCuration(bank.id,stale),/改名/);
  await assert.rejects(()=>controller.saveBankSenseCuration(bank.id,stale),/改名/);
  assert.equal(await db.wordSense.count({where:scope}),beforeCount,'Rejected batch must not write any sense');
  assert.equal((await controller.saveBankSenseCuration(bank.id,{items})).created,2);
  const stored=await db.wordSense.findFirstOrThrow({where:{wordId:original.id,part:'adj.',meaning:'审核回归甲'}});
  assert.equal(await db.wordSenseExample.count({where:{senseId:stored.id,text:items[0].example}}),1);
  const savedWithoutExample=await db.wordSense.findFirstOrThrow({where:{wordId:b.id,part:'adj.',meaning:'审核回归乙'}});
  assert.equal(savedWithoutExample.example,'');
  assert.equal((await controller.saveBankSenseCuration(bank.id,{items})).duplicates,2);
  assert.equal(await db.wordSense.count({where:scope}),beforeCount+2);
  await db.wordSense.update({where:{id:stored.id},data:{archivedAt:new Date()}});
  const repeatedQuality=await controller.previewBankSenseCuration(bank.id,{items});
  assert.equal(repeatedQuality.summary.existing,2);
  assert.ok(repeatedQuality.rows[0].issues.some(x=>x.code==='archived'));
  assert.ok(repeatedQuality.rows[1].issues.some(x=>x.code==='existing'));
  assert.equal((await controller.saveBankSenseCuration(bank.id,{items})).duplicates,2);
  assert.ok((await db.wordSense.findUniqueOrThrow({where:{id:stored.id}})).archivedAt);
  console.log('Verified synthetic frequency, dictionary protection, corpus, breadth, known words, reading radar, growth snapshots and curation preview/save on isolated PostgreSQL.');
 }finally{await db.$disconnect()}
}
void verify().catch(e=>{console.error(e);process.exitCode=1});
