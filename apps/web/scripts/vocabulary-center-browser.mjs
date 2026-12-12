import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.VOCABULARY_PLAYWRIGHT_MODULE);
const output=resolve(process.env.VOCABULARY_SCREENSHOT_DIR||'vocabulary-browser-artifacts');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.VOCABULARY_CHROME_PATH,headless:true,args:['--no-sandbox']});
const mobile=process.env.LINGOLIFE_BROWSER_MOBILE==='1';
const page=await browser.newPage({viewport:{width:1440,height:960},colorScheme:'light'});
const base=process.env.VOCABULARY_WEB_URL||'http://127.0.0.1:4173';
const key='lingolife.breadth.checkpoint.v1';
const errors=[],writes=[],imports=[];
page.on('pageerror',e=>errors.push(e.message));
const word=(id,text,meaning,extra={})=>({id,text,meaning,part:'n.',phonetic:'',example:'',mastery:'NEW',...extra});
const words=[word('a1','alpha','甲'),word('a2','beta','乙'),word('a3','delta','丁',{mastery:'ACTIVE',phonetic:'/delta/',example:'A delta.'}),word('b1','gamma','丙')];
const members={a:['a1','a2','a3'],b:['b1','a3']};
const date=new Date().toISOString();
const status={date:'2026-12-12',asOf:date,today:{actions:0,words:0,known:0,later:0,promoted:0},recommended:{budget:50,left:50,handledIds:[]},deferred:0,due:0,states:[]};
const banks=()=>Object.entries(members).map(([id,ids])=>({id,name:id==='a'?'雅思测试词库':'自定义测试词库',words:words.filter(w=>ids.includes(w.id))}));
await page.route('**/api/**',async route=>{
 const req=route.request(),method=req.method(),path=new URL(req.url()).pathname;
 const json=value=>route.fulfill({json:value});
 if(method==='GET'){
  const data={
   '/api/banks':{banks:banks(),currentBankId:'a'},'/api/words':words,
   '/api/legacy/backups':[],'/api/legacy/history':{history:null},
   '/api/vocabulary/breadth/status':status,'/api/vocabulary/frequency/snapshots':[],
   '/api/word-families':[],
   '/api/reading':[],'/api/recurrence':{targets:[]},
   '/api/practice':{schedules:[],mistakes:[],completed:0,correct:0},
   '/api/practice/personal-senses':{due:0,newCount:0,upcoming:0,missingExample:0,nextDueAt:null,items:[]},
   '/api/practice/phonetics/stats':[],
   '/api/words/a1/mission':{answer:''},
   '/api/journey':{spatialIndex:0,sceneIndex:0,alex:45,mia:30,choices:0},
   '/api/life-events':{events:[{id:'event-a',title:'测试预约变更',category:'daily',person:'Mia',attempts:0}],recommendedId:'event-a',completed:0,correct:0,recent:[]},
   '/api/life-events/event-a':{id:'event-a',level:'A2',title:'测试预约变更',category:'daily',person:'Mia',message:'The hotel changed my booking. Can you help me?',question:'What should you do first?',options:['I will contact the hotel and confirm the booking.','I will ignore the message.'],targets:[]},
   '/api/vocabulary/reading/catalog':{items:[],notice:'测试阅读目录',targets:[]},
  };
  if(Object.hasOwn(data,path))return json(data[path]);
  if(/^\/api\/words\/[^/]+\/senses$/.test(path)||/^\/api\/practice\/media-vocabulary\/words\/[^/]+$/.test(path))return json([]);
 }
 if(method==='PATCH'&&path==='/api/words/a1'){
  const payload=req.postDataJSON();writes.push({method,path,payload});
  const row=words.find(w=>w.id==='a1');
  for(const field of ['meaning','part','phonetic','example'])if(typeof payload[field]==='string')row[field]=payload[field];
  return json(row);
 }
 if(method==='POST'&&path==='/api/banks/a/words'){
  const batch=req.postDataJSON().words;
  imports.push([batch.length,batch.at(-1)?.text,batch.at(-1)?.meaning]);
  return json({added:batch.length,existing:0,duplicates:0});
 }
 if(method==='POST'&&path==='/api/banks/b/members'){
  const payload=req.postDataJSON();writes.push({method,path,payload});
  assert.equal(payload.wordId,'a1');if(!members.b.includes('a1'))members.b.push('a1');
  return json({ok:true});
 }
 if(method==='DELETE'&&path==='/api/banks/b/members/a1'){
  writes.push({method,path});members.b=members.b.filter(id=>id!=='a1');
  return json({ok:true});
 }
 if(method==='POST'&&path==='/api/life-events/event-a/choice')return json({correct:true,correctChoice:0,outcome:'The hotel can confirm the original booking.',prompt:'Write a polite reply.',reference:'I will contact the hotel and confirm the booking.'});
 if(method==='POST'&&path==='/api/words/a1/breadth-decision'){
  const payload=req.postDataJSON();writes.push({method,path,payload});
  assert.equal(payload.action,'known');assert.match(payload.id,/^[0-9a-f-]{36}$/i);
  const row=words.find(w=>w.id==='a1');row.mastery='PASSIVE';
  status.today={actions:1,words:1,known:1,later:0,promoted:1};status.recommended.left=49;status.recommended.handledIds=['a1'];
  return json({mastery:'PASSIVE',replayed:false,decision:{id:payload.id,wordId:'a1',createdAt:date,before:'NEW',after:'PASSIVE',dueAt:null}});
 }
 errors.push('Unexpected API: '+method+' '+path);
 return route.fulfill({status:404,json:{message:'Unexpected fixture request'}});
});
const tabs=page.getByRole('navigation',{name:'词汇中心视图'});
const sidebar=page.locator('#app-navigation');
const list=page.getByRole('region',{name:'词汇列表'});
const main=page.locator('.shell main');
const editor=page.locator('.vocabulary-editor');
const batch=page.getByRole('region',{name:'万词速览'});
const tab=name=>tabs.getByRole('link',{name,exact:true});
const shot=async name=>{
 await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'})});
 await page.screenshot({path:resolve(output,name+'.png'),fullPage:true,animations:'disabled'});
};
const active=async name=>{
 // Navigation guards and route updates can complete after the click returns.
 await tab(name).and(page.locator('[aria-current="page"]')).waitFor();
 assert.equal(await tab(name).getAttribute('aria-current'),'page');
 assert.equal(await sidebar.getByRole('link',{name:'词汇中心',exact:true,includeHidden:true}).getAttribute('aria-current'),'location');
 assert.equal(await sidebar.getByRole('link',{name:'万词速览',exact:true,includeHidden:true}).count(),0);
 assert.equal(await sidebar.getByRole('link',{name:'目标词库',exact:true,includeHidden:true}).count(),0);
};
const row=id=>list.locator('.vocabulary-word').filter({has:page.locator('#word-detail-button-'+id)});
const noOverflow=async()=>assert(await main.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Main content must fit viewport');
const checkpoint=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
const waitCheckpoint=async()=>page.waitForFunction(key=>!!localStorage.getItem(key),key);
const accept=()=>page.once('dialog',dialog=>dialog.accept());
async function checkCheckpointOutage(){
 // A confirmed word, an unacknowledged decision and a fresh word, in that order.
 const savedBatch={version:1,ids:['a1','b1','a2'],skipped:[],decisions:{a1:'known'},pending:{b1:{id:'12345678-1234-1234-1234-123456789012',action:'known'}},ranks:{},size:50,scope:'all',snapshotId:'',band:1,crossBand:true,mode:'continuous',revealMode:'visible'};
 const endpoint='/api/vocabulary/frequency/snapshots';
 let down=endpoint;
 const requests=[];
 await page.route('**/api/**',route=>{
  const r=route.request(),path=new URL(r.url()).pathname;
  if(r.method()!=='GET')requests.push(path);
  if(path==='/api/practice/personal-sense-daily'){
   const task={done:0,available:0,goal:5,remaining:0};
   return route.fulfill({json:{date:status.date,timeZone:'UTC',bankId:'a',review:{...task,due:0,fresh:0},quiz:{...task,mode:'meaning',meaningWrong:0,blankWrong:0},gaps:{wordsWithoutSenses:0,missingExample:0}}});
  }
  if(path===down)return route.fulfill({status:503,json:{message:'Synthetic outage'}});
  if(path===endpoint)return route.fulfill({json:[{id:'freq',sourceKey:'test',unit:'lemma',_count:{entries:1000}}]});
  return route.fallback();
 });

 await page.evaluate(([key,v])=>localStorage.setItem(key,JSON.stringify(v)),[key,savedBatch]);
 await page.goto(base+'/dashboard');
 await page.getByRole('button',{name:'恢复速览 →'}).click();
 const retrySources=batch.getByRole('button',{name:'重新读取词频来源'});
 const retryState=batch.getByRole('button',{name:'重新读取学习状态'});
 const gamma=batch.locator('.breadth-text').filter({hasText:'gamma'});
 await gamma.waitFor();
 await retrySources.waitFor();
 assert.deepEqual(await checkpoint(),savedBatch);
 await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname===endpoint&&r.status()===503),retrySources.click()]);
 await batch.getByText(/词频来源暂不可用：Synthetic outage/).waitFor();
 down='';
 await retrySources.click();
 await retrySources.waitFor({state:'hidden'});
 await gamma.waitFor();
 assert.deepEqual(await checkpoint(),savedBatch);
 for(const path of ['/api/words','/api/vocabulary/breadth/status',endpoint]){
  down=path;
  const checkpointValue=path===endpoint?{...savedBatch,snapshotId:'freq'}:savedBatch;
  await page.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),[key,checkpointValue]);
  await page.reload();
  if(path==='/api/words')await page.getByText('学习数据加载失败',{exact:true}).waitFor();
  else await retryState.waitFor();
  await page.getByText(/Synthetic outage/).first().waitFor();
  assert.equal(await gamma.count(),0);
  assert.deepEqual(await checkpoint(),checkpointValue);
 }
 down='';
 await retryState.click();
 await gamma.waitFor();
 assert.deepEqual(await checkpoint(),{...savedBatch,snapshotId:'freq'});
 assert.deepEqual(requests,[],'Checkpoint recovery must not issue writes');
}
try{
 await page.goto(base+'/wordbooks');
 await page.locator('.bank-row').first().waitFor();
 await active('目标词库');
 assert.equal(await page.locator('.bank-table').count(),0,'No duplicate word table');
 await noOverflow();await shot('01-target-banks-desktop');
 // A quoted newline belongs to one entry. Over-limit files must not auto-submit.
 await page.getByRole('button',{name:'导入词汇',exact:true}).click();
 const csvFile=page.locator('#bank-management input[accept*=".csv"]');
 const uploadCsv=rows=>csvFile.setInputFiles({name:'synthetic.csv',mimeType:'text/csv',
  buffer:Buffer.from('word,meaning\r\n'+rows.join('\r\n'))});
 const csvRows=Array.from({length:5001},(_,i)=>'sample'+i+','+
  (i===4999?'"n. 词, ""示例""\nv. 词"':'释义'+i));
 await uploadCsv(csvRows);
 await page.getByText('单次最多导入 5000 词，请分批导入',{exact:true}).waitFor();
 assert.ok(await page.getByRole('button',{name:/^导入\s*个词$/}).isDisabled());
 assert.equal(imports.length,0);
 for(const rows of [csvRows.slice(0,5000),csvRows.slice(5000)]){
  await uploadCsv(rows);
  await page.getByRole('button',{name:'导入 '+rows.length+' 个词',exact:true}).click();
  await page.getByText('导入完成：新增 '+rows.length+' 个，已有 0 个',{exact:true}).waitFor();
 }
 assert.deepEqual(imports,[[5000,'sample4999','n. 词, "示例"\nv. 词'],[1,'sample5000','释义5000']]);
 console.log('CSV limit: rejected 5001; manual batches 5000 + 1 preserved quoted multiline meaning.');
 await page.getByRole('button',{name:'词库管理',exact:true}).click();
 const a=page.locator('.bank-row').filter({hasText:'雅思测试词库'});
 await a.getByRole('link',{name:'查看词表'}).click();
 await row('a1').waitFor();await active('词汇总表');
 assert.equal(await list.locator('.vocabulary-word').count(),3);
 assert.equal(await row('b1').count(),0);
 assert.equal(await page.getByLabel('筛选词库来源').inputValue(),'bank:a');
 await noOverflow();await shot('02-filtered-word-list');
 await row('a1').getByRole('button',{name:'编辑',exact:true}).click();
 await editor.getByRole('button',{name:'个人义项',exact:true}).click();
 await editor.getByRole('heading',{name:'新增义项'}).waitFor();
 await editor.getByLabel('具体释义').fill('尚未保存的义项');
 await editor.getByRole('button',{name:'基础资料',exact:true}).click();
 assert.equal(await editor.getByLabel('具体释义').isVisible(),false);
 await editor.getByRole('button',{name:'个人义项',exact:true}).click();
 assert.equal(await editor.getByLabel('具体释义').inputValue(),'尚未保存的义项');
 page.once('dialog',dialog=>dialog.dismiss());
 await tab('目标词库').click();
 assert.equal(new URL(page.url()).pathname,'/vocabulary','Draft cancellation must retain route');
 assert.equal(await editor.getByLabel('具体释义').inputValue(),'尚未保存的义项');
 await editor.getByLabel('具体释义').fill('');
 await editor.getByRole('button',{name:'词库关联',exact:true}).click();
 await editor.getByLabel('选择自定义词库').selectOption('b');
 await editor.getByRole('button',{name:'加入词库',exact:true}).click();
 // Playwright has locators are relative to the candidate section, not the editor root.
 const membership=editor.locator('section.panel').filter({has:page.getByRole('heading',{name:'词库关联',exact:true})});
 const b=membership.locator('.row').filter({hasText:'自定义测试词库'}).filter({has:page.getByRole('button',{name:'移出',exact:true})});
 await b.waitFor();assert(members.b.includes('a1'),'Member was actually added');
 accept();await b.getByRole('button',{name:'移出',exact:true}).click();await b.waitFor({state:'detached'});
 assert(!members.b.includes('a1'),'Member was actually removed');
 assert.equal(writes.filter(w=>w.method==='POST'&&w.path==='/api/banks/b/members').length,1);
 assert.equal(writes.filter(w=>w.method==='DELETE'&&w.path==='/api/banks/b/members/a1').length,1);
 await editor.getByRole('button',{name:'基础资料',exact:true}).click();
 await editor.locator('form').first().getByLabel('释义',{exact:true}).fill('甲（已编辑）');
 const drawerBounds=await editor.boundingBox();assert(drawerBounds&&drawerBounds.width<=620&&drawerBounds.height<=960&&Math.abs(drawerBounds.x+drawerBounds.width-1440)<2,'Desktop editor stays in the right drawer');
 await shot('03-unified-editor');
 await editor.locator('form').first().getByRole('button',{name:'保存',exact:true}).click();
 await editor.waitFor({state:'detached'});
 await row('a1').getByText('甲（已编辑）',{exact:true}).waitFor();
 assert.equal(words.find(w=>w.id==='a1').mastery,'NEW');
 assert(!Object.hasOwn(writes.find(w=>w.method==='PATCH').payload,'mastery'));
 assert(!Object.hasOwn(writes.find(w=>w.method==='PATCH').payload,'spelling'),'Unchanged spelling must not be rewritten');
 await main.getByRole('button',{name:'＋ 添加词汇',exact:true}).click();
 await editor.getByLabel('单词或短语').fill('discard-me');accept();
 await editor.getByRole('button',{name:'取消',exact:true}).click();
 await editor.waitFor({state:'detached'});
 await main.getByRole('button',{name:'＋ 添加词汇',exact:true}).click();
 assert.equal(await editor.getByLabel('单词或短语').inputValue(),'');
 accept();await editor.getByRole('button',{name:'取消',exact:true}).click();
 await editor.waitFor({state:'detached'});
 await page.goto(base+'/wordbooks?scope=bank:a&mastery=NEW&quality=phonetic');
 await page.getByRole('link',{name:'在词汇总表查看和编辑 →'}).click();
 await row('a1').waitFor();assert.equal(await list.locator('.vocabulary-word').count(),2);
 assert.equal(await row('a3').count(),0);assert.equal(await row('b1').count(),0);
 await page.goBack();await active('目标词库');
 await tab('万词速览').click();await active('万词速览');
 const recommendation=batch.getByRole('button',{name:/开始推荐的 .* 词批次/});await recommendation.and(page.locator('button:enabled')).waitFor();
 assert(await recommendation.isEnabled(),'Time-based recommendation is actionable');
 const dailyDetails=batch.locator('.breadth-daily-detail');
 assert.equal(await dailyDetails.getAttribute('open'),null);
 assert.equal(await batch.getByRole('button',{name:'按今日预算组批（最多 100）'}).isVisible(),false);
 await dailyDetails.locator('summary').click();
 assert(await batch.getByRole('button',{name:'按今日预算组批（最多 100）'}).isVisible());
 await dailyDetails.locator('summary').click();
 assert.equal(await batch.locator('.breadth-manual').getAttribute('open'),null);
 await noOverflow();await shot('09-sprint-recommendation-desktop');
 if(mobile){await page.setViewportSize({width:390,height:844});await noOverflow();await shot('10-sprint-recommendation-mobile');}
 await page.setViewportSize({width:1440,height:960});
 await tab('目标词库').click();await active('目标词库');
 await page.locator('.bank-row').filter({hasText:'雅思测试词库'}).getByRole('link',{name:'速览',exact:true}).click();
 await active('万词速览');
 // The route opens manual settings immediately; refresh and applyFrequencyTarget
 // finish before the batch action becomes enabled.
 await batch.getByRole('button',{name:'开始学习',exact:true}).and(page.locator('button:enabled')).waitFor();
 assert.equal(await batch.getByLabel('范围',{exact:true}).inputValue(),'bank:a');
 await batch.getByRole('button',{name:'开始学习',exact:true}).click();
 await batch.locator('.breadth-text').filter({hasText:'alpha'}).waitFor();
 await waitCheckpoint();
 const before=await checkpoint();assert.deepEqual(before.ids,['a1','a2']);assert.equal(before.scope,'bank:a');
 await shot('04-sprint-before-decision');
 await batch.getByRole('button',{name:'确认理解 · 1 星',exact:true}).click();
 await batch.locator('.breadth-text').filter({hasText:'beta'}).waitFor();
 await batch.getByRole('button',{name:'确认理解 · 1 星',exact:true}).waitFor();
 await tab('目标词库').click();await active('目标词库');
 await page.locator('.bank-row').filter({hasText:'自定义测试词库'}).getByRole('link',{name:'速览',exact:true}).click();
 await batch.locator('.breadth-text').filter({hasText:'beta'}).waitFor();
 await page.reload();await batch.locator('.breadth-text').filter({hasText:'beta'}).waitFor();
 const after=await checkpoint();assert.deepEqual(after.ids,before.ids);assert.equal(after.scope,'bank:a');
 assert.deepEqual(after.decisions,{a1:'known'});assert.equal(words.find(w=>w.id==='a3').mastery,'ACTIVE');
 assert.equal(writes.filter(w=>w.path.endsWith('/breadth-decision')).length,1,'No duplicate decision during restoration');
 await shot('05-sprint-restored');
 if(mobile){
  await page.setViewportSize({width:390,height:844});
  await tab('词汇总表').click();await row('a1').waitFor();await noOverflow();await shot('06-word-list-mobile');
  await row('a1').getByRole('button',{name:'编辑',exact:true}).click();
  const mobileDrawer=await editor.boundingBox();assert(mobileDrawer&&mobileDrawer.width<=390&&mobileDrawer.height<=844,'Mobile drawer fits viewport');
  await shot('08-editor-mobile');accept();await editor.getByRole('button',{name:'关闭',exact:true}).click();await editor.waitFor({state:'detached'});
  await tab('目标词库').click();await page.locator('.bank-row').first().waitFor();await noOverflow();await shot('07-target-banks-mobile');
 }
 // Reading center P0 uses the same real browser and strict isolated fixtures.
 await page.setViewportSize({width:1440,height:960});
 await page.goto(base+'/stories');
 const readingNav=page.getByRole('navigation',{name:'阅读中心视图'});
 const readingTab=name=>readingNav.getByRole('link',{name,exact:true});
 const readingActive=async name=>readingTab(name).and(page.locator('[aria-current="page"]')).waitFor();
 await readingActive('分级阅读');
 await main.getByRole('heading',{name:/^我的书架/}).waitFor();
 const readingControls=main.getByRole('navigation',{name:'读物视图'});
 assert.equal(await readingControls.getByRole('button').count(),5);
 assert.equal(await main.getByRole('group',{name:'书架视图'}).count(),0);
 await readingControls.getByRole('button',{name:'词汇分析',exact:true}).click();
 assert.equal(await readingControls.getByRole('button',{name:'词汇分析',exact:true}).getAttribute('aria-pressed'),'true');
 await readingControls.getByRole('button',{name:'我的书架',exact:true}).click();
 await main.getByRole('heading',{name:/^我的书架/}).waitFor();
 assert.equal(await page.locator('#reading-lab').count(),0,'No hidden duplicate training instance on the bookshelf');
 assert.equal(await sidebar.getByRole('link',{name:'沉浸学习',exact:true,includeHidden:true}).getAttribute('aria-current'),'location');
 assert.equal(await sidebar.getByRole('link',{name:'阅读中心',exact:true,includeHidden:true}).count(),0);
 assert.equal(await sidebar.getByRole('link',{name:'信息获取训练',exact:true,includeHidden:true}).count(),0);
 await noOverflow();await shot('11-reading-center-books-desktop');
 await readingTab('信息获取训练').click();await readingActive('信息获取训练');
 await page.locator('#reading-lab').waitFor();
 await page.getByText('测试阅读目录',{exact:true}).waitFor();
 const readingCrumbs=main.getByRole('navigation',{name:'当前位置'});
 assert.equal(await readingCrumbs.getByRole('link',{name:'沉浸学习'}).getAttribute('href'),'/immersion');
 assert.equal(await readingCrumbs.getByRole('link',{name:'阅读中心'}).getAttribute('href'),'/stories');
 assert.equal(await readingCrumbs.getByRole('link',{name:'信息获取训练'}).count(),0);
 const targetDetails=page.locator('details.target-reading');
 assert.equal(await targetDetails.getAttribute('open'),null);
 await targetDetails.locator('summary').click();
 assert(await targetDetails.locator('input').first().isVisible());
 await targetDetails.locator('summary').click();
 assert.equal(new URL(page.url()).pathname,'/stories/lab');
 assert.equal(await page.locator('#reading-lab').count(),1);
 await noOverflow();await shot('12-reading-center-training-desktop');
 if(mobile){await page.setViewportSize({width:390,height:844});await noOverflow();await shot('13-reading-center-training-mobile');}
 await readingTab('分级阅读').click();await readingActive('分级阅读');
 await main.getByRole('heading',{name:/^我的书架/}).waitFor();
 assert.equal(await page.locator('#reading-lab').count(),0);
 await page.goto(base+'/stories?targets=alpha&level=A2&unopened=1#reading-lab');
 await readingActive('信息获取训练');
 assert.equal(new URL(page.url()).pathname,'/stories/lab');
 assert.equal(new URL(page.url()).searchParams.get('targets'),'alpha');
 assert.equal(new URL(page.url()).searchParams.get('level'),'A2');
 assert.equal(new URL(page.url()).hash,'#reading-lab');
 await page.getByText('测试阅读目录',{exact:true}).waitFor();
 assert.notEqual(await targetDetails.getAttribute('open'),null,'Targeted legacy link expands its filter');
 assert.equal(await targetDetails.locator('input').first().inputValue(),'alpha');
 // Verify skill categories, visible child panels and legacy targeted review.
 await page.setViewportSize({width:1440,height:960});
 await page.goto(base+'/practice');
 const practiceNav=page.getByRole('navigation',{name:'练习分类'});
 const practiceTab=name=>practiceNav.getByRole('button',{name,exact:true});
 const practiceReview=page.getByRole('region',{name:'个人义项复习'});
 const quizHeading=main.getByRole('heading',{name:'义项实战',exact:true});
 const phonetics=main.getByRole('region',{name:'基础语音训练'});
 await practiceTab('复习').waitFor();
 assert.equal(await practiceTab('复习').getAttribute('aria-pressed'),'true');
 assert.equal(await practiceReview.count(),0,'FSRS panel stays closed until requested');
 assert.equal(await quizHeading.count(),0);assert.equal(await phonetics.count(),0);
 await main.getByRole('button',{name:/到期词卡复习/}).waitFor();
 await main.getByRole('button',{name:/义项与搭配复习/}).click();
 await practiceReview.waitFor();
 await main.getByRole('button',{name:'返回复习分类'}).click();
 assert.equal(await practiceReview.count(),0);
 await noOverflow();await shot('14-practice-review-desktop');
 await practiceTab('词汇与表达').click();
 assert.equal(await quizHeading.count(),0,'Quiz is opened on demand');
 assert.equal(await main.getByRole('button',{name:/自由造句/}).count(),1);
 await main.getByRole('button',{name:/自由造句/}).click();
 await page.waitForURL(url=>url.pathname==='/mission');
 await main.getByRole('heading',{name:'自由造句',exact:true}).waitFor();
 assert.equal(await main.getByRole('navigation',{name:'当前位置'}).getByRole('link',{name:'练习中心'}).getAttribute('href'),'/practice');
 await main.getByRole('button',{name:'返回练习中心'}).click();
 await page.waitForURL(url=>url.pathname==='/practice');
 await practiceTab('词汇与表达').click();
 await main.getByRole('button',{name:/义项实战/}).click();await quizHeading.waitFor();
 await main.getByRole('button',{name:'返回词汇与表达'}).click();
 assert.equal(await quizHeading.count(),0);
 assert.equal(await main.getByRole('button',{name:/词义选择/}).count(),1);
 assert.equal(await main.getByRole('button',{name:/到期词卡复习/}).count(),0);
 await practiceTab('听力与口语').click();
 assert.equal(await phonetics.count(),0,'Phonetics is opened on demand');
 await noOverflow();await shot('15-practice-listening-desktop');
 await main.getByRole('button',{name:/基础语音训练/}).click();await phonetics.waitFor();
 await main.getByRole('button',{name:'返回听力与口语'}).click();
 assert.equal(await phonetics.count(),0);
 if(mobile){await page.setViewportSize({width:390,height:844});await noOverflow();await shot('16-practice-listening-mobile');}
 await practiceTab('专项训练').click();await main.getByRole('button',{name:/语法知识树/}).waitFor();
 assert.equal(await phonetics.count(),0);
 await page.goto(base+'/practice?reviewWords=a1');
 await main.getByRole('heading',{name:'词卡复习',exact:true}).waitFor();
 await main.getByRole('heading',{name:'alpha',exact:true}).waitFor();
 assert.equal(await practiceNav.count(),0);
 // Immersive hub consolidates sidebar navigation while preserving canonical destinations.
 await page.setViewportSize({width:1440,height:960});
 await page.goto(base+'/immersion');
 await main.getByRole('heading',{name:'沉浸学习',exact:true}).waitFor();
 const immersionLink=sidebar.getByRole('link',{name:'沉浸学习',exact:true,includeHidden:true});
 assert.equal(await immersionLink.getAttribute('aria-current'),'location');
 for(const label of ['英语人生工作台','阅读中心','英语对话','情境应对','闯关挑战','灰港夜话 · 实验'])await main.getByRole('link',{name:new RegExp(label)}).waitFor();
 assert.equal(await sidebar.getByRole('link',{name:'人生事件',exact:true,includeHidden:true}).count(),0);
 assert.equal(await sidebar.getByRole('link',{name:'情境应对',exact:true,includeHidden:true}).count(),0);
 assert.equal(await sidebar.getByRole('link',{name:'人生模拟',exact:true,includeHidden:true}).count(),0);
 assert.equal(await sidebar.getByRole('link',{name:'经典人生模拟',exact:true,includeHidden:true}).count(),0);
 await noOverflow();await shot('17-immersion-hub-desktop');
 const legacy=main.locator('details').filter({hasText:'历史体验'});
 await legacy.locator('summary').click();
 await legacy.getByRole('link',{name:/经典人生模拟/}).waitFor();
 assert.equal(await legacy.getByRole('link',{name:/经典人生模拟/}).getAttribute('href'),'/simulation');
 if(mobile){await page.setViewportSize({width:390,height:844});await noOverflow();await shot('18-immersion-hub-mobile');}
 await page.setViewportSize({width:1440,height:960});
 await page.goto(base+'/events');
 assert.equal(await page.evaluate(()=>window.innerWidth),1440);
 await main.getByRole('heading',{name:'情境应对',exact:true}).waitFor();
 const eventLevel=main.getByRole('group',{name:'英语难度',exact:true});
 const eventMode=main.getByRole('group',{name:'输入模式',exact:true});
 await eventLevel.waitFor();
 for(const level of ['A2','B1','B2','C1'])await eventLevel.getByRole('button',{name:level,exact:true}).waitFor();
 assert.equal(await eventLevel.locator('button[aria-pressed="true"]').count(),1);
 await eventMode.getByRole('button',{name:'阅读',exact:true}).waitFor();
 await eventMode.getByRole('button',{name:'听力',exact:true}).waitFor();
 await main.getByRole('heading',{name:'情境列表',exact:true}).waitFor();
 await main.getByRole('heading',{name:'练习记录',exact:true}).waitFor();
 await main.getByRole('button',{name:'开始练习 →',exact:true}).waitFor();
 await noOverflow();await shot('23-situation-practice-desktop');
 if(mobile){await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>window.innerWidth),390);await noOverflow();await shot('24-situation-practice-mobile');}
 await page.setViewportSize({width:1440,height:960});
 assert.equal(await immersionLink.getAttribute('aria-current'),'location');
 assert.equal(await main.getByRole('navigation',{name:'当前位置'}).getByRole('link',{name:'沉浸学习'}).getAttribute('href'),'/immersion');
 await page.goto(base+'/simulation');
 await main.getByRole('heading',{name:'经典人生模拟',exact:true}).waitFor();
 assert.equal(await main.getByRole('navigation',{name:'当前位置'}).getByRole('link',{name:'沉浸学习'}).getAttribute('href'),'/immersion');
 await main.getByRole('button',{name:/进入开放世界/}).waitFor();
 // Immersive exercises must protect local, unfinished work before route changes.
 await page.setViewportSize({width:1440,height:960});
 await page.goto(base+'/events');
 await main.getByRole('heading',{name:'情境应对',exact:true}).waitFor();
 await main.getByRole('button',{name:/开始练习/}).click();
 await main.getByRole('heading',{name:'测试预约变更',exact:true}).waitFor();
 await main.getByRole('button',{name:'返回情境列表',exact:true}).waitFor();
 await main.getByRole('button',{name:'I will contact the hotel and confirm the booking.',exact:true}).click();
 const eventDialog=page.waitForEvent('dialog').then(async dialog=>{assert.equal(dialog.type(),'confirm');await dialog.dismiss()});
 await sidebar.getByRole('link',{name:'练习中心',exact:true}).click();
 await eventDialog;
 await page.waitForFunction(()=>location.pathname==='/events');
 assert.equal(new URL(page.url()).pathname,'/events','Dismissing the leave prompt must retain the active event');
 await main.getByRole('heading',{name:'测试预约变更',exact:true}).waitFor();
 const eventAcceptDialog=page.waitForEvent('dialog').then(async dialog=>{assert.equal(dialog.type(),'confirm');await dialog.accept()});
 await sidebar.getByRole('link',{name:'练习中心',exact:true}).click();
 await eventAcceptDialog;
 await page.waitForURL(url=>url.pathname==='/practice');
 await page.goto(base+'/directions');
 await main.getByRole('heading',{name:'闯关挑战',exact:true}).waitFor();
 await main.getByRole('button',{name:/方位闯关/}).click();
 await main.getByRole('heading',{name:'方位描述闯关',exact:true}).waitFor();
 const spatialCrumbs=main.getByRole('navigation',{name:'当前位置'});
 assert.equal(await spatialCrumbs.getByRole('link',{name:'沉浸学习'}).getAttribute('href'),'/immersion');
 assert.equal(await spatialCrumbs.getByText('闯关挑战',{exact:true}).count(),1);
 await noOverflow();await shot('19-spatial-challenge-breadcrumbs-desktop');
 if(mobile){await page.setViewportSize({width:390,height:844});await noOverflow();await shot('21-spatial-challenge-breadcrumbs-mobile');}
 assert.equal(await spatialCrumbs.getByRole('link',{name:'沉浸学习'}).getAttribute('href'),'/immersion');
 await page.setViewportSize({width:1440,height:960});
 await main.getByRole('button',{name:'桌子下面',exact:true}).click();
 const spatialDialog=page.waitForEvent('dialog').then(async dialog=>{assert.equal(dialog.type(),'confirm');await dialog.dismiss()});
 await sidebar.getByRole('link',{name:'练习中心',exact:true}).click();
 await spatialDialog;
 await page.waitForFunction(()=>location.pathname==='/directions');
 assert.equal(new URL(page.url()).pathname,'/directions','Dismissing the spatial leave prompt must retain the active challenge');
 await main.getByRole('heading',{name:'方位描述闯关',exact:true}).waitFor();
 const spatialAcceptDialog=page.waitForEvent('dialog').then(async dialog=>{assert.equal(dialog.type(),'confirm');await dialog.accept()});
 await sidebar.getByRole('link',{name:'练习中心',exact:true}).click();
 await spatialAcceptDialog;
 await page.waitForURL(url=>url.pathname==='/practice');
 await page.goto(base+'/directions');
 await main.getByRole('heading',{name:'闯关挑战',exact:true}).waitFor();
 await main.getByRole('button',{name:/英语调查局/}).click();
 await main.getByRole('heading',{name:'英语调查局',exact:true}).waitFor();
 const caseCrumbs=main.getByRole('navigation',{name:'当前位置'});
 assert.equal(await caseCrumbs.getByRole('link',{name:'沉浸学习'}).getAttribute('href'),'/immersion');
 assert.equal(await caseCrumbs.getByText('闯关挑战',{exact:true}).count(),1);
 await noOverflow();await shot('20-case-investigation-breadcrumbs-desktop');
 if(mobile){await page.setViewportSize({width:390,height:844});await noOverflow();await shot('22-case-investigation-breadcrumbs-mobile');}
 assert.equal(await caseCrumbs.getByRole('link',{name:'沉浸学习'}).getAttribute('href'),'/immersion');
 await page.setViewportSize({width:1440,height:960});
 await main.getByRole('button',{name:/Mia’s message/}).click();
 const caseDialog=page.waitForEvent('dialog').then(async dialog=>{assert.equal(dialog.type(),'confirm');await dialog.dismiss()});
 await sidebar.getByRole('link',{name:'练习中心',exact:true}).click();
 await caseDialog;
 await page.waitForFunction(()=>location.pathname==='/directions');
 assert.equal(new URL(page.url()).pathname,'/directions','Case evidence progress must be protected');
 const caseAcceptDialog=page.waitForEvent('dialog').then(async dialog=>{assert.equal(dialog.type(),'confirm');await dialog.accept()});
 await sidebar.getByRole('link',{name:'练习中心',exact:true}).click();
 await caseAcceptDialog;
 await page.waitForURL(url=>url.pathname==='/practice');
 await checkCheckpointOutage();
 assert.deepEqual(errors,[],'No uncaught browser errors or unexpected requests');
 console.log('Vocabulary center Chromium acceptance passed (built app, isolated API fixtures, synthetic data only).');
}catch(error){await shot('failure').catch(()=>{});throw error}
finally{await browser.close()}
