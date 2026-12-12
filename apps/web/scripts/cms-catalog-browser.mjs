import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PROGRESS_PLAYWRIGHT_MODULE);
const out=resolve(process.env.PROGRESS_SCREENSHOT_DIR||'progress-browser-artifacts','cms-catalog');
await mkdir(out,{recursive:true});
const seed=JSON.parse(await readFile(new URL('../../../packages/db/content/story-v1.json',import.meta.url),'utf8'));
const browser=await chromium.launch({executablePath:process.env.PROGRESS_CHROME_PATH,headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:960}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const date='2026-12-09T00:00:00Z';
const chapters=seed.chapters.slice(0,1).map(c=>({id:c.id,level:c.level,index:c.index,volume:c.volume,latest:{id:'story-v2',version:2,title:'故事草稿',zh:c.zh,words:300,createdAt:date,publishedAt:null},published:{id:'story-v1',version:1,title:'故事旧版',zh:c.zh,words:300,createdAt:date,publishedAt:date},revisionCount:2}));
const remote={reading:Array.from({length:28},(_,i)=>({documentId:'reading-'+i,assetId:'asset-'+i,level:'B1',createdAt:date,document:{name:'阅读材料 '+String(i).padStart(2,'0')}})),exercises:[],publishedExercises:[],batches:[],limited:false,limit:100};
const labPassage={id:'a2:lab-fixture',level:'A2',title:'A quiet place to study',zh:'安静的学习地点',theme:'社区生活',source:'LingoLife 原创教学文章 · 难度目标',paragraphs:['Mia studies English after work. She visits a small library because her home is noisy. The library gives her a quiet place to read and practise.','The library opens early on weekdays. Mia plans her visits and writes new words in a notebook. She feels more confident each week.'],questions:[{id:'a2:lab-fixture:q1',focus:'main-idea',quote:'Mia studies English after work.',prompt:'Why does Mia visit the library?',options:['Her home is noisy.','She works at the library.','She wants to meet her brother.'],correct:0,explanation:'The text says that her home is noisy.'},{id:'a2:lab-fixture:q2',focus:'detail',quote:'Mia plans her visits and writes new words in a notebook.',prompt:'What does Mia write in her notebook?',options:['Work plans','New words','Library rules'],correct:1,explanation:'She writes new words in a notebook.'}]};
const labPassageJson=JSON.stringify(labPassage),labDigest=createHash('sha256').update(labPassageJson).digest('hex'),labEnvelope={format:1,passageJson:labPassageJson,digest:labDigest};
const labSource={id:labPassage.id,level:'A2',title:labPassage.title,digest:labDigest,wordCount:43,paragraphs:2,questions:2,historySessions:3,publishedVersions:0,alreadyPublished:false,draftId:null,draftVersion:null};
let labDraft=null,labReview=null,labPublished=false;

let current=null,saves=0,conflict=false,batchWrites=0,batchConflict=false,batchPlan=null;const batchMeta=new Map();
await page.route('**/api/**',async route=>{
 const req=route.request(),path=new URL(req.url()).pathname,method=req.method();
 if(method==='GET'&&path==='/api/banks')return route.fulfill({json:{banks:[{id:'fixture-bank',name:'测试词库'}],currentBankId:'fixture-bank'}});
 if(method==='GET'&&path==='/api/banks/fixture-bank/sense-curation'){
  const params=new URL(req.url()).searchParams;
  return route.fulfill({json:{bankId:'fixture-bank',offset:Number(params.get('offset')||0),limit:50,filter:params.get('filter')||'unbuilt',total:2,matchedTotal:2,wordsWithSenses:0,wordsWithoutSenses:2,activeSenses:0,missingSenseExamples:0,missing:{part:0,meaning:0,phonetic:0,example:0},items:[]}});
 }
 if(method==='POST'&&path==='/api/banks/fixture-bank/sense-curation/lookup'){
  const words=req.postDataJSON().words;
  return route.fulfill({json:{bankId:'fixture-bank',items:words.map(text=>({wordId:text==='book'?'w-book':'w-notebook',text,existing:[]}))}});
 }
 if(method==='GET'&&path==='/api/words')return route.fulfill({json:[]});
 if(method==='GET'&&path==='/api/cms/story')return route.fulfill({json:{seasons:seed.seasons,assets:seed.assets,chapters}});
 if(method==='GET'&&path==='/api/cms/story/content-catalog')return route.fulfill({json:remote});
 if(method==='GET'&&path==='/api/cms/story/content-catalog/page'){
  const p=new URL(req.url()).searchParams,all=Array.from({length:126},(_,i)=>({key:'reading:db-'+i,kind:'reading',state:'published',title:'全库阅读 '+String(i).padStart(3,'0'),level:'B1',updatedAt:date,source:'database',action:'reading',id:'db-'+i,detail:'已发布阅读文档',reviewKey:'reading:db-'+i}));
  const matches=all.filter(x=>x.title.includes(p.get('q')||'')&&(!p.get('kind')||p.get('kind')==='all'||p.get('kind')===x.kind)),pages=Math.max(1,Math.ceil(matches.length/25)),n=Math.min(Number(p.get('page')||1),pages);
  return route.fulfill({json:{items:matches.slice((n-1)*25,n*25),total:matches.length,page:n,pages}});
 }

 if(method==='GET'&&path==='/api/cms/story/reading/lab/sources'){
  return route.fulfill({json:{items:[{...labSource,draftId:labDraft?.draftId??null,draftVersion:labDraft?.version??null,publishedVersions:labPublished?1:0,alreadyPublished:labPublished}]}});
 }
 if(method==='GET'&&path==='/api/cms/story/reading/lab/sources/'+encodeURIComponent(labPassage.id)){
  return route.fulfill({json:{assetId:labPassage.id,envelope:labDraft?.envelope??labEnvelope,source:labPublished?'published':'static'}});
 }
 if(method==='POST'&&path==='/api/cms/story/reading/lab/import-preview'){
  const body=req.postDataJSON();assert.deepEqual(body.ids,[labPassage.id]);
  return route.fulfill({json:{items:[{...labSource,draftId:labDraft?.draftId??null,draftVersion:labDraft?.version??null}],totals:{selected:1,historySessions:3,matchingHistory:3,alreadyPublished:0,withDraft:0},notice:'预演只读；历史答案和查词记录未读取。'}});
 }
 if(method==='POST'&&path==='/api/cms/story/reading/lab/drafts'){
  const body=req.postDataJSON();assert.equal(body.assetId,labPassage.id);
  labDraft={draftId:'lab-draft-1',assetId:body.assetId,version:(labDraft?.version??0)+1,envelope:body.envelope,name:JSON.parse(body.envelope.passageJson).title,updatedAt:date};
  labReview=null;
  return route.fulfill({json:{draftId:labDraft.draftId,assetId:body.assetId,version:labDraft.version,digest:body.envelope.digest,updatedAt:date}});
 }
 if(method==='GET'&&path==='/api/cms/story/reading/lab/drafts/lab-draft-1'){
  if(!labDraft)return route.fulfill({status:404,json:{message:'草稿不存在'}});
  return route.fulfill({json:labDraft});
 }
 if(method==='POST'&&path==='/api/cms/story/reading/lab/drafts/lab-draft-1/publish'){
  const body=req.postDataJSON();assert.equal(body.expectedVersion,labDraft.version);assert.equal(body.confirmed,true);assert.equal(labReview?.status,'approved');
  labPublished=true;labDraft=null;return route.fulfill({json:{documentId:'lab-draft-1',assetId:'lab:'+labPassage.id,digest:labEnvelope.digest,unchanged:false}});
 }
 if(method==='GET'&&path==='/api/cms/story/interactive-assets'){
  const items=[
   {id:'fixture-role',type:'role-scenario',typeLabel:'角色对话情景',title:'CMS Fixture Role',level:'B1',chapterId:'fixture-chapter',chapterIndex:1,parentId:'fixture-chapter',parentLabel:'章节 1',content:{title:'CMS Fixture Role',turns:[]},relationCount:1,historyCount:2,historyExtraCount:0,relationHealthy:true,lifecycle:'legacy-live',updatedAt:null},
   {id:'fixture-character',type:'world-character',typeLabel:'世界角色',title:'CMS Fixture Character',level:'B1',chapterId:null,chapterIndex:null,parentId:null,parentLabel:null,content:{bio:'Fixture'},relationCount:1,historyCount:0,historyExtraCount:0,relationHealthy:true,lifecycle:'legacy-live',updatedAt:null},
   {id:'fixture-event',type:'world-event',typeLabel:'世界事件',title:'CMS Fixture Event',level:'B1',chapterId:'fixture-chapter',chapterIndex:1,parentId:'fixture-character',parentLabel:'CMS Fixture Character',content:{title:'CMS Fixture Event',choices:[]},relationCount:2,historyCount:1,historyExtraCount:0,relationHealthy:true,lifecycle:'legacy-live',updatedAt:null},
   {id:'fixture-place',type:'life-place',typeLabel:'生活地点',title:'CMS Fixture Place',level:'B1',chapterId:null,chapterIndex:null,parentId:null,parentLabel:null,content:{title:'CMS Fixture Place'},relationCount:1,historyCount:0,historyExtraCount:0,relationHealthy:true,lifecycle:'legacy-live',updatedAt:null},
   {id:'fixture-activity',type:'life-activity',typeLabel:'生活活动',title:'CMS Fixture Activity',level:'B1',chapterId:null,chapterIndex:null,parentId:'fixture-place',parentLabel:'CMS Fixture Place',content:{title:'CMS Fixture Activity'},relationCount:1,historyCount:3,historyExtraCount:0,relationHealthy:true,lifecycle:'legacy-live',updatedAt:null},
   {id:'fixture-listening',type:'listening-lesson',typeLabel:'故事听力',title:'CMS Fixture Listening',level:'B1',chapterId:'fixture-chapter',chapterIndex:1,parentId:'fixture-revision',parentLabel:'Fixture revision · V1',content:{title:'CMS Fixture Listening',turns:[],questions:[]},relationCount:1,historyCount:4,historyExtraCount:2,relationHealthy:true,lifecycle:'legacy-live',updatedAt:null}
  ];
  const p=new URL(req.url()).searchParams,type=p.get('type')||'',q=(p.get('q')||'').toLowerCase(),level=p.get('level')||'',chapter=p.get('chapterId')||'';
  const matches=items.filter(x=>(!type||x.type===type)&&(!level||x.level===level)&&(!chapter||x.chapterId===chapter)&&(!q||(x.title+' '+x.id+' '+JSON.stringify(x.content)).toLowerCase().includes(q)));
  const page=Number(p.get('page')||1),pageSize=Number(p.get('pageSize')||25),pages=Math.max(1,Math.ceil(matches.length/pageSize));
  return route.fulfill({json:{items:matches.slice((page-1)*pageSize,page*pageSize),total:matches.length,page,pages,pageSize,summary:[
   {type:'role-scenario',label:'角色对话情景',total:1},{type:'world-character',label:'世界角色',total:1},{type:'world-event',label:'世界事件',total:1},{type:'life-place',label:'生活地点',total:1},{type:'life-activity',label:'生活活动',total:1},{type:'listening-lesson',label:'故事听力',total:1}
  ],readOnly:true,notice:'只读测试数据'}});
 }
 if(method==='GET'&&path.startsWith('/api/cms/story/interactive-assets/')){
  const id=path.split('/').at(-1),item={id:'fixture-event',type:'world-event',typeLabel:'世界事件',title:'CMS Fixture Event',level:'B1',chapterId:'fixture-chapter',chapterIndex:1,parentId:'fixture-character',parentLabel:'CMS Fixture Character',content:{title:'CMS Fixture Event',choices:[{reply:'Continue'}]},relationCount:2,historyCount:1,historyExtraCount:0,relationHealthy:true,lifecycle:'legacy-live',updatedAt:null};
  if(id!=='fixture-event')return route.fulfill({status:404,json:{message:'内容资产不存在'}});
  return route.fulfill({json:{...item,related:[{id:'fixture-character',label:'CMS Fixture Character'}],relationshipAudit:{healthy:true,relatedRecords:1,learningHistoryRecords:1,learningHistoryBreakdown:{sessionsOrDecisionsOrActionsOrAttempts:1,intensiveDictations:0},policy:'只读显示学习历史。'}}});
 }
 if(method==='GET'&&path==='/api/cms/story/training')return route.fulfill({json:{modules:[{id:'grammar',label:'语法知识树',source:'grammar-path.ts',total:120,flagged:0}],items:[]}});
 if(method==='GET'&&path==='/api/cms/story/content-inventory')return route.fulfill({json:{
  asOf:date,
  registrySummary:{total:15,byStatus:{'partially-managed':3,'cms-managed':2,'code-managed':6,'database-unmanaged':1,'metadata-only':1,'local-only':1,'managed-outside-cms':1},byPriority:{P0:6,P1:6,P2:3}},
  registry:[
   ['personal-vocabulary','个人词汇与目标词库','learner-authored','postgres','partially-managed','P1'],
   ['shared-lexicon','共享词典与 CEFR 参考义项','reference','postgres','partially-managed','P1'],
   ['story-chapters','主线故事章节与版本','curriculum','postgres','cms-managed','P2'],
   ['cms-reading','CMS 生产的阅读文档','curriculum','postgres','cms-managed','P2'],
   ['reading-lab-fixed','固定分级阅读训练','curriculum','typescript','code-managed','P0'],
   ['topic-courses','主题词汇、主题阅读与螺旋咖啡课程','curriculum','typescript','code-managed','P0'],
   ['reading-extensions','核心阅读、自适应阅读与拓展等级课程','curriculum','typescript','code-managed','P0'],
   ['fixed-training','固定训练题库','curriculum','typescript','code-managed','P0'],
   ['fixed-life-expression','人生事件、构词与固定表达训练','curriculum','mixed','code-managed','P0'],
   ['story-interactive','故事角色、世界、生活与听力扩展','curriculum','postgres','database-unmanaged','P0'],
   ['scenario-games','情境探索、方位与互动游戏','curriculum','mixed','code-managed','P1'],
   ['media-files','媒体文件与素材元数据','media','mixed','metadata-only','P1'],
   ['ai-candidate-library','AI 创作会话与候选资产','curriculum','mixed','local-only','P1'],
   ['learner-authored-content','个人造句与词族关系','learner-authored','postgres','managed-outside-cms','P2'],
   ['reference-corpora','词频、语料与外部词表','reference','mixed','partially-managed','P1']
  ].map(([id,label,scope,storage,status,priority])=>({
   id,label,scope,storage,status,priority,sourceFiles:['fixture/'+id+'.ts'],databaseModels:[],
   relatedHistoryModels:id==='reading-lab-fixed'?['ReadingLabSession']:[],
   countSources:id==='reading-lab-fixed'?[{collection:'fixedContent',id:'readingPassages'},{collection:'fixedContent',id:'readingQuestions'}]:id==='fixed-training'?[{collection:'fixedTraining',id:'grammar'}]:[],
   consumers:[label],currentEntry:id==='reading-lab-fixed'?'源码维护；只读身份审计':label+' 管理入口',
   currentCapabilities:['目录检索','详情查看'],gaps:priority==='P0'?['没有完整 CMS 编辑和发布入口']:[],
   historyPolicy:id==='reading-lab-fixed'?'保留 passageId + passageDigest + level。':'保留既有稳定身份与学习历史。'
  })),
  database:[{id:'readingDocuments',label:'阅读文档',total:350},{id:'studioReadings',label:'CMS 发布阅读（文档子集）',total:280}],
  fixedContent:[{id:'readingPassages',label:'固定分级阅读篇章',total:15,note:'与主题单元存在重叠。'},{id:'readingQuestions',label:'固定分级阅读理解题',total:63}],
  fixedTraining:[{id:'grammar',label:'语法知识树',total:120}]
 }});
 if(method==='POST'&&path==='/api/cms/story/content-review/lookup')return route.fulfill({json:[...(current?[current]:[]),...(labReview?[labReview]:[]),...batchMeta.values()].filter(x=>req.postDataJSON().keys.includes(x.targetKey))});
 if(method==='GET'&&path==='/api/cms/story/content-review/history')return route.fulfill({json:{items:[],nextBefore:null}});
 if(method==='POST'&&path==='/api/cms/story/content-review/batch/preview'){
  const body=req.postDataJSON();assert.equal(body.targets.length,2);
  const items=body.targets.map(x=>({...x,from:batchMeta.get(x.key)?.priority??'normal',to:body.priority,changed:(batchMeta.get(x.key)?.priority??'normal')!==body.priority}));
  batchPlan={token:'fixture-preview',items,changed:items.filter(x=>x.changed).length};return route.fulfill({json:batchPlan});
 }
 if(method==='POST'&&path==='/api/cms/story/content-review/batch/execute'){
  const body=req.postDataJSON();assert.equal(body.confirmed,true);assert.equal(body.token,batchPlan.token);
  if(batchConflict){batchConflict=false;return route.fulfill({status:409,json:{message:'批量审核版本已变化，请刷新后重新选择'}})}
  const items=batchPlan.items.filter(x=>x.changed).map(x=>({targetKey:x.key,version:x.expectedVersion+1,status:'pending',priority:x.to,tags:[],checks:[],note:'',updatedAt:date}));
  for(const x of items)batchMeta.set(x.targetKey,x);batchWrites++;return route.fulfill({json:{changed:items.length,items}});
 }
 if(method==='POST'&&path==='/api/cms/story/content-review/save'){
  const body=req.postDataJSON();
  if(body.key==='reading:lab-draft-1'){
   assert.equal(body.expectedVersion,labReview?.version??0);
   if(body.review.status==='approved')assert.equal(body.expectedDraftVersion,labDraft.version,'approval must bind to the current draft version');
   labReview={...body.review,targetKey:body.key,version:body.expectedVersion+1,updatedAt:date};
   return route.fulfill({json:{...labReview,...(body.review.status==='approved'?{contentApproval:{draftId:'lab-draft-1',reviewedVersion:body.expectedDraftVersion}}:{})}});
  }
  assert.equal(body.key,'story:story-v2');assert.equal(body.expectedVersion,current?.version??0);
  if(conflict){conflict=false;current={...current,version:current.version+1,note:'其他会话已编辑'};return route.fulfill({status:409,json:{message:'审核记录已更新，请重新读取'}})}
  assert.equal(body.review.note,current?.note??'');assert.deepEqual(body.review.tags,current?.tags??[]);assert.deepEqual(body.review.checks,current?.checks??[]);assert.equal(body.review.status,current?.status??'pending');
  saves++;current={...body.review,targetKey:body.key,version:body.expectedVersion+1,updatedAt:date};return route.fulfill({json:current});
 }
 errors.push('Unexpected '+method+' '+path);return route.fulfill({status:404,json:{message:'Unexpected fixture request'}});
});
const shot=async name=>{await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0)});await page.screenshot({path:resolve(out,name+'.png'),fullPage:true,animations:'disabled'})};
const main=page.locator('main.cms'),catalog=main.locator('.content-catalog');
try{
 await page.goto((process.env.PROGRESS_WEB_URL||'http://127.0.0.1:4173')+'/cms');
 await main.getByLabel('快速跳转管理页面').selectOption('catalog');
 await catalog.getByText('已加载 30 项 · 匹配 30 项',{exact:true}).waitFor();
 assert.equal(await catalog.getByRole('row').count(),26);
 await shot('01-assets-desktop');
 await catalog.getByRole('button',{name:/审核队列/}).click();
 await catalog.getByRole('row',{name:/故事草稿/}).waitFor();
 assert.equal(await catalog.getByRole('row').count(),2);
 await catalog.getByRole('button',{name:/审核记录：故事草稿/}).click();
 const drawer=catalog.getByRole('complementary',{name:'资产详情'});
 await drawer.getByRole('combobox',{name:'优先级',exact:true}).selectOption('high');
 const drawerBox=await drawer.boundingBox();
 assert.ok(drawerBox&&drawerBox.width>=360,'Desktop detail uses its allocated grid column');
 await shot('02-review-desktop');
 page.once('dialog',d=>d.dismiss());
 await drawer.getByRole('button',{name:'关闭审核记录'}).click();
 assert.equal(await drawer.isVisible(),true);
 await drawer.getByRole('button',{name:'保存审核记录'}).click();
 await drawer.getByText('审核记录已保存，发布状态保持原样。',{exact:true}).waitFor();
 assert.equal(saves,1);
 await drawer.getByRole('button',{name:'关闭审核记录'}).click();
 await drawer.waitFor({state:'hidden'});
 await catalog.getByRole('button',{name:/全部资产/}).click();
 await catalog.getByLabel('搜索资产').fill('阅读材料 27');
 assert.equal(await catalog.getByRole('row').count(),2);
 await catalog.getByRole('button',{name:'清除筛选'}).click();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'No global horizontal overflow; table scrolls internally');
 await shot('03-assets-mobile');
 await catalog.getByRole('button',{name:/审核队列/}).click();
 await catalog.getByRole('button',{name:/审核记录：故事草稿/}).click();
 const mobilePriority=drawer.getByRole('combobox',{name:'优先级',exact:true});
 await mobilePriority.waitFor();
 assert.equal(await mobilePriority.inputValue(),'high','Saved priority remains after reopening');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Mobile review does not overflow the viewport');
 await shot('04-review-mobile');
 await drawer.getByRole('button',{name:'关闭审核记录'}).click();
 await drawer.waitFor({state:'hidden'});
 await page.setViewportSize({width:1440,height:960});
 const inline=catalog.getByRole('combobox',{name:'优先级：故事草稿',exact:true});
 await inline.selectOption('low');
 await catalog.getByText('已保存优先级：故事草稿',{exact:true}).waitFor();
 assert.equal(await inline.inputValue(),'low');assert.equal(saves,2);
 conflict=true;
 await inline.selectOption('normal');
 await catalog.getByText('审核记录已更新，请重新读取',{exact:true}).waitFor();
 assert.equal(await inline.count(),0,'Stale version cannot be edited again');
 await catalog.getByRole('button',{name:'刷新资产',exact:true}).click();
 await page.waitForFunction(()=>(()=>{const el=document.querySelector('select[aria-label="优先级：故事草稿"]');return !!el&&!el.disabled&&el.value==='low'})());assert.equal(await inline.inputValue(),'low');
 await inline.selectOption('high');
 await catalog.getByText('已保存优先级：故事草稿',{exact:true}).waitFor();
 assert.equal(saves,3);assert.equal(current.note,'其他会话已编辑');
 await shot('05-inline-priority-desktop');
 await page.setViewportSize({width:390,height:844});
 const scroll=catalog.getByRole('region',{name:'资产表格，可横向滚动'});
 const action=catalog.getByRole('columnheader',{name:'操作',exact:true});
 await scroll.evaluate(el=>{el.scrollLeft=0});
 const left=await action.boundingBox();
 await scroll.evaluate(el=>{el.scrollLeft=el.scrollWidth});
 const right=await action.boundingBox();
 assert.ok(left&&right&&Math.abs(left.x-right.x)<2,'Action column stays reachable during horizontal scroll');
 await shot('06-fixed-action-mobile');
 await page.setViewportSize({width:1440,height:960});
 await catalog.getByText('全库资产数量',{exact:true}).click();
 await catalog.getByRole('button',{name:'读取全库数量'}).click();
 const inventory=catalog.getByRole('table',{name:'数据库资产数量'});
 await inventory.getByRole('row',{name:'阅读文档 350',exact:true}).waitFor();
 assert.equal(await inventory.getByRole('row',{name:'CMS 发布阅读（文档子集） 280',exact:true}).count(),1);
 await catalog.getByRole('table',{name:'固定训练数量'}).getByRole('row',{name:'语法知识树 120',exact:true}).waitFor();
 await shot('07-inventory-desktop');
 await catalog.getByText('全库资产数量',{exact:true}).click();
 await catalog.getByRole('button',{name:'数据库全量',exact:true}).click();
 await catalog.getByText('数据库匹配 126 项 · 本页 25 项',{exact:true}).waitFor();
 await catalog.getByRole('button',{name:'下一页',exact:true}).click();
 await catalog.getByRole('row',{name:/全库阅读 025/}).waitFor();
 await catalog.getByLabel('搜索资产').fill('全库阅读 125');
 await catalog.getByRole('button',{name:'搜索数据库',exact:true}).click();
 await catalog.getByText('数据库匹配 1 项 · 本页 1 项',{exact:true}).waitFor();
 await catalog.getByRole('row',{name:/全库阅读 125/}).waitFor();
 await shot('08-database-search');
 await catalog.getByLabel('搜索资产').fill('全库阅读 12');
 await catalog.getByRole('button',{name:'搜索数据库',exact:true}).click();
 await catalog.getByText('数据库匹配 6 项 · 本页 6 项',{exact:true}).waitFor();
 await catalog.getByRole('checkbox',{name:'选择本页全部审核对象'}).check();
 await catalog.getByText('已选 6 项',{exact:true}).waitFor();
 await catalog.getByRole('button',{name:'取消选择',exact:true}).click();
 await catalog.getByRole('checkbox',{name:'选择：全库阅读 120',exact:true}).check();
 await catalog.getByRole('checkbox',{name:'选择：全库阅读 121',exact:true}).check();
 await catalog.getByRole('button',{name:'预览修改',exact:true}).click();
 await catalog.getByText('2 项将修改 · 0 项保持原样',{exact:true}).waitFor();
 assert.equal(batchWrites,0);
 const previewDialog=catalog.getByRole('dialog',{name:'批量修改预览'});
 await previewDialog.waitFor();
 assert.equal(await previewDialog.evaluate(el=>el.matches(':modal')),true);
 await shot('09-batch-preview');
 await page.keyboard.press('Escape');
 await previewDialog.waitFor({state:'hidden'});
 assert.equal(batchWrites,0);
 await catalog.getByRole('button',{name:'预览修改',exact:true}).click();
 await previewDialog.waitFor();
 await previewDialog.getByRole('button',{name:'确认批量修改',exact:true}).click();
 await catalog.getByText('已批量修改 2 项优先级',{exact:true}).waitFor();
 assert.equal(batchWrites,1);
 await catalog.getByRole('checkbox',{name:'选择：全库阅读 120',exact:true}).check();
 await catalog.getByRole('checkbox',{name:'选择：全库阅读 121',exact:true}).check();
 await catalog.getByRole('combobox',{name:'批量优先级',exact:true}).selectOption('low');
 await catalog.getByRole('button',{name:'预览修改',exact:true}).click();
 await catalog.getByText('2 项将修改 · 0 项保持原样',{exact:true}).waitFor();
 batchConflict=true;
 await catalog.getByRole('button',{name:'确认批量修改',exact:true}).click();
 await catalog.getByText('批量审核版本已变化，请刷新后重新选择',{exact:true}).waitFor();
 assert.equal(batchWrites,1);
 assert.equal(batchMeta.get('reading:db-120').priority,'high');
 await catalog.getByRole('button',{name:'刷新资产',exact:true}).click();
 await catalog.getByRole('checkbox',{name:'选择：全库阅读 120',exact:true}).waitFor();
 await catalog.getByRole('button',{name:/全部资产/}).click();
 await catalog.getByText('已加载 30 项 · 匹配 30 项',{exact:true}).waitFor();
 await catalog.getByLabel('搜索资产').fill('故事');
 await catalog.getByRole('button',{name:'审核记录：故事草稿',exact:true}).click();
 const advance=drawer.getByRole('button',{name:'下一条审核',exact:true});
 await drawer.getByRole('combobox',{name:'优先级',exact:true}).selectOption('low');
 page.once('dialog',d=>d.dismiss());
 await advance.click();
 await drawer.getByRole('heading',{name:'版本审核 · 故事草稿',exact:true}).waitFor();
 const saveNext=drawer.getByRole('button',{name:'保存并审核下一条',exact:true});
 await saveNext.click();
 await drawer.getByRole('heading',{name:'版本审核 · 故事旧版',exact:true}).waitFor();
 assert.equal(saves,4);
 assert.equal(current.priority,'low');
 await drawer.getByRole('button',{name:'上一条审核',exact:true}).click();
 await drawer.getByRole('heading',{name:'版本审核 · 故事草稿',exact:true}).waitFor();
 const savedPriority=drawer.getByRole('combobox',{name:'优先级',exact:true});
 await savedPriority.waitFor();
 assert.equal(await savedPriority.inputValue(),'low');
 await shot('10-continuous-review');
 await drawer.getByRole('button',{name:'关闭审核记录'}).click();
 const fixtureAssets=[{id:'candidate-a',sessionId:'fixture-session-a',turnIndex:1,mode:'cards',level:'B1',title:'词卡候选 A',content:'book\tn.\t书\tI read a book.',updatedAt:date},{id:'candidate-b',sessionId:'fixture-session-b',turnIndex:1,mode:'cards',level:'B1',title:'词卡候选 B',content:'pen\tn.\t笔\tI have a pen.',updatedAt:date}];
 await page.evaluate(assets=>localStorage.setItem('lingolife:studio-library:v1',JSON.stringify({version:1,sessions:[],assets})),fixtureAssets);
 await page.reload();
 await main.getByLabel('快速跳转管理页面').selectOption('assistant');
 const assistant=main.locator('.studio-assistant');
 await assistant.getByRole('button',{name:'创作资料库',exact:true}).click();
 await assistant.getByRole('button',{name:'候选资产',exact:true}).click();
 await assistant.locator('.library-item').filter({hasText:'词卡候选 A'}).getByRole('button',{name:'编辑',exact:true}).click();
 const editor=assistant.locator('.library-editor');
 const grid=editor.getByRole('region',{name:'词卡结构化录入'});
 await grid.getByRole('textbox',{name:'具体释义 1',exact:true}).fill('书籍');
 await grid.getByRole('button',{name:'＋ 新增词卡',exact:true}).click();
 const newWord=grid.getByRole('textbox',{name:'单词 2',exact:true});
 await newWord.waitFor();
 assert.equal(await newWord.evaluate(el=>document.activeElement===el),true);
 await newWord.fill('notebook');
 await grid.getByRole('textbox',{name:'词性 2',exact:true}).fill('n.');
 await grid.getByRole('textbox',{name:'具体释义 2',exact:true}).fill('笔记本');
 await grid.getByRole('textbox',{name:'例句 2',exact:true}).fill('I carry a notebook.');
 await shot('15-card-grid-desktop');
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Card grid does not cause page-level mobile overflow');
 const mobileGrid=grid.getByRole('region',{name:'词卡表格，可横向滚动'});
 assert.ok(await mobileGrid.evaluate(el=>el.scrollWidth>el.clientWidth),'Wide card grid scrolls within its own region');
 await shot('16-card-grid-mobile');
 await page.setViewportSize({width:1440,height:960});
 await editor.getByLabel('标题',{exact:true}).fill('词卡候选 A 修订');
 page.once('dialog',d=>d.dismiss());
 await editor.getByRole('button',{name:'下一份候选',exact:true}).click();
 assert.equal(await editor.getByLabel('标题',{exact:true}).inputValue(),'词卡候选 A 修订');
 await editor.getByRole('button',{name:'保存并编辑下一份',exact:true}).click();
 assert.equal(await editor.getByLabel('标题',{exact:true}).inputValue(),'词卡候选 B');
 await editor.getByRole('button',{name:'上一份候选',exact:true}).click();
 assert.equal(await editor.getByLabel('标题',{exact:true}).inputValue(),'词卡候选 A 修订');
 assert.equal(await grid.getByRole('textbox',{name:'具体释义 1',exact:true}).inputValue(),'书籍');
 assert.equal(await grid.getByRole('textbox',{name:'单词 2',exact:true}).inputValue(),'notebook');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lingolife:studio-library:v1')).assets.find(a=>a.id==='candidate-a').content),'book\tn.\t书籍\tI read a book.\nnotebook\tn.\t笔记本\tI carry a notebook.');
 await grid.getByRole('button',{name:'原始 TSV · 批量粘贴',exact:true}).click();
 const source=grid.getByRole('textbox',{name:'待匹配词卡 TSV'});
 const previous=await source.inputValue();
 await source.fill('保留的非标准原文');
 await grid.getByText('当前文本含非标准 TSV 行，请先修订原文。原始内容完整保留。',{exact:true}).waitFor();
 assert.equal(await source.inputValue(),'保留的非标准原文');
 await source.fill(previous);
 await grid.getByRole('textbox',{name:'单词 2',exact:true}).waitFor();
 await grid.getByRole('button',{name:'收起原始 TSV',exact:true}).click();
 await editor.getByLabel('标题',{exact:true}).fill('不应覆盖的修订');
 await page.evaluate(()=>{const key='lingolife:studio-library:v1',lib=JSON.parse(localStorage.getItem(key));lib.assets.find(a=>a.id==='candidate-b').title='外部更新 B';localStorage.setItem(key,JSON.stringify(lib))});
 await editor.getByRole('button',{name:'保存并编辑下一份',exact:true}).click();
 await assistant.getByText('资料库已被其他页面修改或无法读取，请重新读取后再保存',{exact:true}).waitFor();
 assert.equal(await editor.getByLabel('标题',{exact:true}).inputValue(),'不应覆盖的修订');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lingolife:studio-library:v1')).assets.find(a=>a.id==='candidate-a').title),'词卡候选 A 修订');
 await shot('11-continuous-candidate');
 // Reload the saved library after the deliberate conflict so the handoff screenshot
 // represents a clean editor state while retaining the conflict assertions above.
 await page.reload();
 await main.getByLabel('快速跳转管理页面').selectOption('assistant');
 await assistant.getByRole('button',{name:'创作资料库',exact:true}).click();
 await assistant.getByRole('button',{name:'候选资产',exact:true}).click();
 await assistant.locator('.library-item').filter({hasText:'词卡候选 A 修订'}).getByRole('button',{name:'编辑',exact:true}).click();
 await editor.getByRole('button',{name:'匹配并加入建卡',exact:true}).click();
 const handoff=assistant.getByRole('region',{name:'AI 词卡候选交接'});
 await handoff.waitFor();
 const handoffGrid=handoff.getByRole('region',{name:'词卡结构化录入'});
 assert.equal(await handoffGrid.getByRole('textbox',{name:'单词 1',exact:true}).inputValue(),'book');
 assert.equal(await handoffGrid.getByRole('textbox',{name:'单词 2',exact:true}).inputValue(),'notebook');
 await handoff.getByRole('button',{name:'匹配词库并预览',exact:true}).click();
 await handoff.getByText(/可用 2 条/).waitFor();
 await shot('17-card-handoff-desktop');
 page.once('dialog',d=>d.accept());
 await handoff.getByRole('button',{name:'加入 2 条草稿并进入批量建卡',exact:true}).click();
 await page.waitForFunction(()=>{const value=localStorage.getItem('lingolife:curation-drafts:v1');return !!value&&JSON.parse(value).length===2});
 const staged=await page.evaluate(()=>JSON.parse(localStorage.getItem('lingolife:curation-drafts:v1')));
 assert.deepEqual(staged.map(entry=>[entry.bankId,entry.wordId,entry.drafts.length,entry.drafts[0].selected]),[['fixture-bank','w-book',1,true],['fixture-bank','w-notebook',1,true]]);
 await shot('11-continuous-candidate');
 const reading={format:1,mode:'reading',level:'B1',title:'A morning at the library',paragraphs:['Every morning, I walk to the library with a notebook. The quiet room helps me focus on my English lessons.','After reading a short story, I write down several useful words and practice them with a friend. We meet again on Friday.'],vocabulary:[{text:'library',meaning:'图书馆'}],mainIdea:'Daily practice helps learning.',questions:[{prompt:'Where does the writer go?',options:['The library','The market'],answer:0,explanation:'The first paragraph names the library.'},{prompt:'When do they meet again?',options:['Friday','Monday'],answer:0,explanation:'The second paragraph names Friday.'}]};
 await page.evaluate(({reading,date})=>localStorage.setItem('lingolife:studio-library:v1',JSON.stringify({version:1,sessions:[],assets:[{id:'reading-canvas-fixture',sessionId:'reading-session',turnIndex:1,mode:'reading',level:'B1',title:reading.title,content:JSON.stringify(reading),updatedAt:date}]})),{reading,date});
 await page.reload();
 await main.getByLabel('快速跳转管理页面').selectOption('assistant');
 await assistant.getByRole('button',{name:'创作资料库',exact:true}).click();
 await assistant.getByRole('button',{name:'候选资产',exact:true}).click();
 await assistant.locator('.library-item').filter({hasText:reading.title}).getByRole('button',{name:'编辑',exact:true}).click();
 const focus=assistant.getByRole('dialog',{name:'文章编辑工作区'});
 await focus.waitFor();
 assert.equal(await focus.evaluate(el=>el.matches(':modal')),true);
 const canvas=focus.getByRole('article',{name:'文章正文画布'});
 await canvas.waitFor();
 assert.equal(await focus.getByRole('button',{name:'保存阅读修订',exact:true}).count(),1);
 await focus.getByRole('button',{name:'内容设置',exact:true}).click();
 await focus.getByLabel('候选资产名称',{exact:true}).waitFor();
 assert.equal(await focus.getByLabel('候选正文',{exact:true}).isVisible(),false);
 await focus.getByText('原始 JSON · 高级编辑',{exact:true}).click();
 await focus.getByLabel('候选正文',{exact:true}).waitFor();
 await focus.getByRole('button',{name:'正文',exact:true}).click();
 assert.equal(await editor.getByLabel('候选正文',{exact:true}).isVisible(),false);
 await canvas.getByRole('textbox',{name:'段落 1',exact:true}).fill(reading.paragraphs[0]+' I enjoy this routine.');
 page.once('dialog',d=>d.dismiss());
 await page.keyboard.press('Escape');
 await focus.waitFor();
 assert.equal(await canvas.getByRole('textbox',{name:'段落 1',exact:true}).inputValue(),reading.paragraphs[0]+' I enjoy this routine.');
 await focus.getByRole('button',{name:'正文预览',exact:true}).click();
 await editor.getByRole('article',{name:'文章正文预览'}).getByText(/I enjoy this routine/).waitFor();
 await shot('12-reading-canvas-preview');
 await editor.getByRole('button',{name:'编辑正文',exact:true}).click();
 await editor.getByRole('button',{name:'保存阅读修订',exact:true}).click();
 await assistant.getByText('候选修订已保存',{exact:true}).waitFor();
 const persisted=await page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('lingolife:studio-library:v1')).assets[0].content));
 assert.equal(persisted.paragraphs[0],reading.paragraphs[0]+' I enjoy this routine.');
 assert.deepEqual(persisted.questions,reading.questions);
 assert.deepEqual(persisted.vocabulary,reading.vocabulary);
 await shot('13-reading-canvas-desktop');
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Reading editor avoids global horizontal overflow');
 await shot('14-reading-canvas-mobile');
 assert.ok(await focus.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Focused workspace does not overflow horizontally');
 await focus.getByRole('button',{name:'返回资料库'}).click();
 await focus.waitFor({state:'hidden'});
 await assistant.locator('.library-item').filter({hasText:reading.title}).getByRole('button',{name:'编辑',exact:true}).click();
 await focus.waitFor();
 assert.equal(await focus.getByRole('textbox',{name:'段落 1',exact:true}).inputValue(),reading.paragraphs[0]+' I enjoy this routine.');
 await page.keyboard.press('Escape');
 await main.getByLabel('快速跳转管理页面').selectOption('catalog');
 await page.setViewportSize({width:1440,height:960});
 const registryPanel=main.locator('.content-catalog');
 await registryPanel.getByRole('button',{name:/内容资产注册表/}).click();
 await registryPanel.getByRole('heading',{name:'内容资产注册表'}).waitFor();
 await registryPanel.getByRole('heading',{name:'固定分级阅读训练'}).waitFor();
 const registryDetail=registryPanel.getByRole('complementary',{name:'资产族详情'});
 await registryDetail.getByText('ReadingLabSession',{exact:true}).waitFor();
 assert.equal(await registryDetail.getByText('ReadingLabSession',{exact:true}).isVisible(),true,'Related learning history remains visible in asset details');
 await registryPanel.getByRole('textbox',{name:'搜索内容资产'}).fill('reading-lab-fixed');
 assert.equal(await registryPanel.locator('.registry-table tbody tr').count(),1);
 await registryPanel.getByRole('button',{name:'清除筛选'}).click();
 await shot('18-asset-registry-desktop');
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Asset registry does not cause page-level mobile overflow');
 assert.equal(await registryDetail.getByText('ReadingLabSession',{exact:true}).isVisible(),true,'Related learning history remains visible on mobile');
 await shot('19-asset-registry-mobile');
 await page.setViewportSize({width:1440,height:960});
 await registryPanel.getByRole('button',{name:'全部资产'}).click();
 const inventoryDetails=main.locator('details.catalog-scope').first();
 await inventoryDetails.locator('summary').click();
 await inventoryDetails.getByRole('button',{name:'读取全库数量'}).click();
 const fixedInventory=inventoryDetails.getByRole('table',{name:'固定内容数量'});
 await fixedInventory.getByRole('row').filter({hasText:'固定分级阅读篇章'}).getByText('15',{exact:true}).waitFor();
 await fixedInventory.getByRole('row').filter({hasText:'固定分级阅读理解题'}).getByText('63',{exact:true}).waitFor();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Asset inventory does not cause page-level mobile overflow');
 await shot('21-asset-inventory-mobile');
 await page.setViewportSize({width:1440,height:960});
 await registryPanel.getByRole('button',{name:/内容资产注册表/}).click();
 await registryPanel.getByRole('heading',{name:'内容资产注册表'}).waitFor();
 assert.equal(await registryPanel.locator('.registry-table tbody tr').count(),15,'All 15 registered asset families are visible');
 await registryPanel.getByRole('combobox',{name:'按优先级筛选'}).selectOption('P0');
 assert.equal(await registryPanel.locator('.registry-table tbody tr').count(),6,'All P0 asset families are filterable');
 await registryPanel.getByRole('combobox',{name:'按优先级筛选'}).selectOption('P1');
 assert.equal(await registryPanel.locator('.registry-table tbody tr').count(),6,'All P1 asset families are filterable');
 await registryPanel.getByRole('combobox',{name:'按优先级筛选'}).selectOption('P2');
 assert.equal(await registryPanel.locator('.registry-table tbody tr').count(),3,'All P2 asset families are filterable');
 await registryPanel.getByRole('combobox',{name:'按优先级筛选'}).selectOption('all');
 await registryPanel.getByRole('combobox',{name:'按管理状态筛选'}).selectOption('code-managed');
 assert.equal(await registryPanel.locator('.registry-table tbody tr').count(),6,'Management status filter covers code-managed assets');
 await registryPanel.getByRole('combobox',{name:'按管理状态筛选'}).selectOption('all');
 const assetNames=['个人词汇与目标词库','共享词典与 CEFR 参考义项','主线故事章节与版本','CMS 生产的阅读文档','固定分级阅读训练','主题词汇、主题阅读与螺旋咖啡课程','核心阅读、自适应阅读与拓展等级课程','固定训练题库','人生事件、构词与固定表达训练','故事角色、世界、生活与听力扩展','情境探索、方位与互动游戏','媒体文件与素材元数据','AI 创作会话与候选资产','个人造句与词族关系','词频、语料与外部词表'];
 for(const name of assetNames){
  await registryPanel.getByRole('button',{name,exact:true}).click();
  await registryPanel.getByRole('complementary',{name:'资产族详情'}).getByRole('heading',{name,exact:true}).waitFor();
 }
 await registryPanel.getByRole('button',{name:'互动内容'}).click();
 await registryPanel.getByRole('heading',{name:'互动内容资产'}).waitFor();
 const interactive=registryPanel.locator('.interactive-assets');
 await interactive.getByRole('row',{name:/CMS Fixture Role/}).waitFor();
 assert.equal(await interactive.locator('.interactive-summary button').count(),6,'Six database-backed interactive content families are visible');
 assert.equal(await interactive.locator('.interactive-table tbody tr').count(),6);
 await interactive.getByRole('row',{name:/CMS Fixture Event/}).getByRole('button',{name:'CMS Fixture Event'}).click();
 const interactiveDetail=interactive.getByRole('complementary',{name:'互动内容详情'});
 await interactiveDetail.getByRole('heading',{name:'CMS Fixture Event'}).waitFor();
 await interactiveDetail.getByText('学习历史记录',{exact:true}).waitFor();
 await shot('22-interactive-assets-desktop');
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Interactive asset directory does not cause page-level mobile overflow');
 await shot('23-interactive-assets-mobile');
 await page.setViewportSize({width:1440,height:960});
 await interactive.getByRole('combobox',{name:'内容类型'}).selectOption('listening-lesson');
 await interactive.getByRole('button',{name:'搜索',exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll('.interactive-assets .interactive-table tbody tr').length===1);
 assert.equal(await interactive.locator('.interactive-table tbody tr').count(),1,'Type filter returns the listening family');
 await interactive.getByRole('button',{name:'清除',exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll('.interactive-assets .interactive-table tbody tr').length===6);
 assert.equal(await interactive.locator('.interactive-table tbody tr').count(),6);
 await registryPanel.getByRole('button',{name:/内容资产注册表/}).click();
 await registryPanel.getByRole('heading',{name:'内容资产注册表'}).waitFor();
 await registryPanel.getByRole('button',{name:'固定训练题库',exact:true}).click();
 await registryPanel.getByRole('button',{name:'打开现有入口',exact:true}).click();
 await main.getByRole('heading',{name:'训练内容管理'}).waitFor();
  await main.getByText('固定题库只读目录 · 当前内容直接来自实际训练模块。',{exact:true}).waitFor();

 await main.getByLabel('快速跳转管理页面').selectOption('catalog');
 await catalog.getByRole('button',{name:'固定阅读',exact:true}).waitFor();
 await catalog.getByRole('button',{name:'固定阅读',exact:true}).click();
 const lab=main.locator('.lab-manager');
 await lab.getByRole('heading',{name:'固定分级阅读'}).waitFor();
 assert.equal(await catalog.locator('.catalog-workspace').count(),0,'Reading Lab view replaces the generic asset table');
 await lab.getByLabel('选择当前结果').check();
 await lab.getByRole('button',{name:'导入预演 · 1'}).click();
 await lab.getByRole('heading',{name:'导入预演'}).waitFor();
 await lab.getByRole('row',{name:/A quiet place to study/}).waitFor();
 await shot('24-reading-lab-import-preview');
 await lab.getByRole('button',{name:'打开',exact:true}).click();
 await lab.getByLabel('标题',{exact:true}).waitFor();
 await shot('25-reading-lab-editor-desktop');
 await page.setViewportSize({width:390,height:844});
 await shot('26-reading-lab-editor-mobile');
 await page.setViewportSize({width:1440,height:960});
 await lab.getByLabel('标题',{exact:true}).fill('A quieter place to study');
 await lab.getByLabel('段落（每个空行分隔一段）',{exact:true}).fill(labPassage.paragraphs.join('\\n\\n')+'\\n\\nMia also reviews her notes every Friday.');
 await lab.getByRole('button',{name:'保存草稿',exact:true}).click();
 await lab.getByRole('heading',{name:/版本审核/}).waitFor();
 const labReview=lab.locator('.review-editor');
 await labReview.getByLabel('审核状态').selectOption('in_review');
 const labChecks=labReview.locator('fieldset input[type=checkbox]');for(let i=0;i<await labChecks.count();i++)await labChecks.nth(i).check();
 await labReview.getByRole('button',{name:'保存审核记录',exact:true}).click();
 await labReview.getByLabel('审核状态').selectOption('approved');
 await labReview.getByRole('button',{name:'保存审核记录',exact:true}).click();
 await lab.getByLabel('我已核对正文、题目、引用和答案，并确认发布此版本。').check();
 page.once('dialog',dialog=>dialog.accept());
 await lab.getByRole('button',{name:'发布版本',exact:true}).click();
 await lab.getByText('已发布',{exact:true}).waitFor();
 assert.ok(await lab.locator('.lab-workspace').evaluate(el=>el.classList.contains('overview')),'published Reading Lab returns to the full-width overview');
 await shot('27-reading-lab-published-desktop');
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Reading Lab manager avoids global horizontal overflow');
 await shot('28-reading-lab-published-mobile');
 await page.setViewportSize({width:1440,height:960});
 assert.deepEqual(errors,[]);
 console.log('CMS catalog Chromium acceptance: production bundle, isolated API fixtures; actual database behavior verified separately.');
}catch(e){await shot('failure').catch(()=>{});throw e}finally{await browser.close()}
