import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StoryController } from './story';
import type { Database } from '../../routes';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateBundle } from './story-import';
const bundle=validateBundle(JSON.parse(readFileSync(resolve(__dirname,'../../../../../packages/db/content/story-v1.json'),'utf8')));
const first=bundle.chapters[0];
const {id,title,zh,topic,targets,level,index,volume,...payload}=first;
const row={id:id+':v1',chapterId:id,version:1,title,zh,topic,payload,targets:targets.map((t,position)=>({position,surface:t.text,kind:t.kind,sense:{meaning:t.meaning,cefr:t.evidence?.level??null,evidence:t.evidence?.sense??null,source:t.evidence?.source??null,lexeme:{forms:t.forms??[]}}}))};
test('story recall stores latest explicit daily self-assessment for a linked word',async()=>{
 const records=new Map<string,{kind:string;wordId:string}>();
 const feedback=new Map<string,{recall:string}>();
 const db={
  $transaction:async(fn:(tx:unknown)=>Promise<unknown>)=>fn(db),
  storyTargetFeedback:{upsert:async(args:{where:{revisionId_target:{target:string}};create:{recall:string};update:{recall:string}})=>{const key=args.where.revisionId_target.target;feedback.set(key,feedback.has(key)?args.update:args.create)}},
  storyChapter:{findUnique:async()=>({id:'a2-01',level:'A2',chapterIndex:0,volumeNumber:1})},
  storyChapterCompletion:{findUnique:async()=>null},
  storyRevision:{findFirst:async()=>row},
  word:{findMany:async()=>[{id:'address-id',text:'address'}]},
  vocabularyEncounter:{upsert:async(args:{where:{id:string};create:{wordId:string;kind:string};update:{kind:string}})=>{
   const previous=records.get(args.where.id);records.set(args.where.id,previous?{...previous,kind:args.update.kind}:args.create);
  }}
 };
 const controller=new StoryController(db as unknown as Database);
 assert.deepEqual(await controller.encounter('a2-01',{target:'address',kind:'story_recall_missed'}),{recorded:true,linkedWord:true});
 assert.deepEqual(await controller.encounter('a2-01',{target:'address',kind:'story_recall_known'}),{recorded:true,linkedWord:true});
 assert.equal(records.size,1);
 assert.equal([...records.values()][0].kind,'story_recall_known');
 assert.deepEqual(await controller.encounter('a2-01',{target:'ticket',kind:'story_recall_missed'}),{recorded:true,linkedWord:false});
 await assert.rejects(()=>controller.encounter('a2-01',{target:'random term',kind:'story_recall_known'}));
 assert.equal(records.size,1);
 assert.equal(feedback.get('address')?.recall,'known');
 assert.equal(feedback.get('ticket')?.recall,'missed');
});
test('a locked chapter cannot generate recall records',async()=>{
 const controller=new StoryController({storyChapter:{findUnique:async()=>({id:'b1-06',level:'B1',chapterIndex:5,volumeNumber:2})},storyChapterCompletion:{findUnique:async()=>null}} as unknown as Database);
 await assert.rejects(()=>controller.encounter('b1-06',{target:'interview',kind:'story_recall_known'}));
});
