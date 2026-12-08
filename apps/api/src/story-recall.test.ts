import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StoryController } from './story';
import type { Database } from './routes';
test('story recall stores the latest explicit daily self-assessment for a linked word',async()=>{
 const records=new Map<string,{kind:string;wordId:string}>();
 const db={
  word:{findMany:async()=>[{id:'address-id',text:'address'}]},
  vocabularyEncounter:{upsert:async(args:{where:{id:string};create:{wordId:string;kind:string};update:{kind:string}})=>{
   const previous=records.get(args.where.id);
   records.set(args.where.id,previous?{...previous,kind:args.update.kind}:args.create);
  }}
 };
 const controller=new StoryController(db as unknown as Database);
 assert.deepEqual(await controller.encounter('a2-01',{target:'address',kind:'story_recall_missed'}),{recorded:true});
 assert.deepEqual(await controller.encounter('a2-01',{target:'address',kind:'story_recall_known'}),{recorded:true});
 assert.equal(records.size,1);
 assert.equal([...records.values()][0].kind,'story_recall_known');
 assert.deepEqual(await controller.encounter('a2-01',{target:'ticket',kind:'story_recall_missed'}),{recorded:false,reason:'not-in-bank'});
 await assert.rejects(()=>controller.encounter('a2-01',{target:'random term',kind:'story_recall_known'}));
 assert.equal(records.size,1);
});
test('a locked chapter cannot generate recall records',async()=>{
 const controller=new StoryController({storyChapterCompletion:{findUnique:async()=>null}} as unknown as Database);
 await assert.rejects(()=>controller.encounter('b1-06',{target:'interview',kind:'story_recall_known'}));
});
