import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PROGRESS_PLAYWRIGHT_MODULE);
const output=resolve(process.env.PROGRESS_SCREENSHOT_DIR||'progress-browser-artifacts');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PROGRESS_CHROME_PATH,headless:true,args:['--no-sandbox']});
const mobile=process.env.LINGOLIFE_BROWSER_MOBILE==='1';
const page=await browser.newPage({viewport:{width:1440,height:960},colorScheme:'light'});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const words=Array.from({length:40},(_,i)=>({id:String(i),text:'test-'+i,meaning:'测试',part:'n.',example:'',phonetic:'',mastery:['NEW','PASSIVE','LEARNING','ACTIVE'][i%4]}));
const date='2026-12-11T08:00:00.000Z';
const report={
 words:40,wordsWithoutSenses:8,senses:44,mastery:{NEW:12,PASSIVE:16,LEARNING:10,ACTIVE:6},
 skills:[{kind:'meaning',attempts:10,correct:8,accuracy:.8,recentAssessed:5,recentWrong:2},{kind:'blank',attempts:10,correct:7,accuracy:.7,recentAssessed:5,recentWrong:3}],
 recentLimit:100,review:{due:4,fresh:12,upcoming:10,missingExample:2,reviewed:32,forgotten:3,events:60},
 memory:{reviewed:32,new:12,targetRetention:.9,belowTarget:5,critical:2,atTarget:27,meanRetrievability:.92,medianStabilityDays:7,meanDifficulty:4,totalLapses:3,overdue:4,riskItems:[]},
 readingRecognition:{summary:{eligible:32,observed:8,multiBody:2,multiFirstRecognized:2,needsReinforcement:0,senseBodyPairs:10,accepted:10,scanned:10,limited:false},items:[]},
 recurrence:{summary:{senses:44,mappedToStory:12,unmapped:32,ambiguous:0,multiChannel:6,singleChannel:7,noEvidence:31,storyOpportunities:12,storyTouched:8,readingCaptures:9,dialogueTurns:4,quizAttempts:20,roleSessionsScanned:2,roleHistoryLimited:false},items:[],notice:'测试统计口径'},
 priorityCount:1,priorities:[{id:'sense-1',wordId:'1',text:'example',part:'n.',meaning:'例子',reasons:['due'],lastRating:1,reviewDueAt:date}],
};
const fixture={
 '/api/banks':{banks:[],currentBankId:null},'/api/words':words,
 '/api/practice':{completed:20,correct:15,schedules:[{reviews:12}]},
 '/api/activity':{days:Array.from({length:7},(_,i)=>({date:'2026-12-'+String(5+i).padStart(2,'0'),practice:i+1,review:7-i})),chats:4,legacyChats:0,historyRestored:false},
 '/api/journey':{choices:3},'/api/life-events/stats':{completed:2,correct:2},
 '/api/recurrence':{targets:[],counts:{reading_lookup:10,chat_used:4},distinctWords:8,recent:[]},
 '/api/practice/personal-sense-diagnostics':report,
 '/api/recurrence/transfer':{asOf:date,from:'2026-09-12T08:00:00Z',total:0,items:[],summary:{observed:0,promoted:0,needsContext:0,needsOutput:0,ordered:0,noPromotion:0,multiScene:0,recallRisk:0}}
};
let diagnosticRequests=0,growthRequests=0,snapshotRequests=0;
const plan={date:'2026-12-11',budget:50,adaptive:false,priorDays:0,processed:0,left:50,due:0,fresh:0,cooling:0,missing:0,reviewTarget:0,newTarget:0,unallocated:50,extraDue:0,availableRoots:0,observed:{activeDays:0,roots:0,rate:0,adequate:false},goals:[]};
fixture['/api/vocabulary/milestones']={maps:[],history:[],plan,recorded:40,knownForms:30,knownPhrases:0,headwordEstimate:28,ambiguousForms:0,families:{coveredGroups:0,totalGroups:0,multipleKnownMembers:0,knownMembers:0,groups:[]},themes:[],senses:{known:0,total:0},collocations:{known:0,total:0},milestones:[],bands:[],days:[],pace:[],imports:[],notice:'测试词汇口径'};
fixture['/api/vocabulary/reading/growth']={scanRows:[],assessmentGrowth:[],assessmentRows:[],transferRows:[],yieldRows:[],completed:0,coverageSeries:[],strategies:[],trend:[],levels:[],skills:[],recent:[],notice:'测试阅读口径'};
await page.route('**/api/**',async route=>{
 const path=new URL(route.request().url()).pathname;
 if(path==='/api/practice/personal-sense-diagnostics')diagnosticRequests++;
 if(path==='/api/vocabulary/milestones')growthRequests++;
 if(path==='/api/vocabulary/milestones/snapshot'&&route.request().method()==='POST'){snapshotRequests++;return route.fulfill({json:{ok:true}})}
 if(route.request().method()!=='GET'||!Object.hasOwn(fixture,path)){
  errors.push('Unexpected request: '+route.request().method()+' '+path);
  return route.fulfill({status:404,json:{message:'Unexpected fixture request'}});
 }
 return route.fulfill({json:fixture[path]});
});
const base=process.env.PROGRESS_WEB_URL||'http://127.0.0.1:4173';
const main=page.locator('main.progress-page');
const tabs=main.locator('.progress-tabs');
const select=async name=>tabs.getByRole('button',{name,exact:true}).click();
const shot=async name=>{
 if(!mobile&&name.endsWith('-mobile'))return;
 await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'})});
 await page.screenshot({path:resolve(output,name+'.png'),fullPage:true,animations:'disabled'});
};
const noOverflow=async()=>assert(await main.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Progress content must fit its width');
try{
 await page.goto(base+'/progress');
 await main.locator('.progress-overview').getByText('75%',{exact:true}).waitFor();
 const week=main.locator('.progress-overview .panel').filter({has:page.getByRole('heading',{name:'近七天词汇练习与复习',exact:true})});
 const checkWeek=async(restored)=>{
  await week.getByText('累计 56 次',{exact:true}).waitFor();
  assert.deepEqual(await week.locator('.legend span').allTextContents(),['词汇练习','词汇复习']);
  assert.equal(await week.getByRole('img').count(),7);
  await week.getByRole('img',{name:'2026-12-05：词汇练习 1 次，词汇复习 7 次',exact:true}).waitFor();
  const info=page.getByRole('dialog',{name:'统计说明',exact:true});
  assert.equal(await info.isVisible(),false);
  await week.getByRole('button',{name:'统计说明',exact:true}).click();
  const text=await info.innerText();
  for(const phrase of ['按浏览器本地日期','提交次数','同一提交重试只计一次','重新作答另计','不含自制专项练习和阅读理解','次数不代表掌握程度'])assert.ok(text.includes(phrase),phrase);
  assert.equal(text.includes('历史每日汇总'),restored);
  assert.ok(await info.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}));
  await page.keyboard.press('Escape');
  await info.waitFor({state:'hidden'});
 };
 await checkWeek(false);
 assert.equal(await main.locator('.progress-overview .panel').count(),2);
 assert.equal(diagnosticRequests,0,'Diagnostics must load only when opened');
 assert.equal(growthRequests,0,'Growth must load only when opened');
 assert.equal(snapshotRequests,0,'Overview must not write growth snapshots');
 assert.equal(await tabs.getByRole('button').count(),6);
 assert.equal(await main.getByRole('heading',{name:'累计学习记录'}).isVisible(),false);
 await noOverflow();await shot('01-overview-desktop');
 const hint=main.getByRole('button',{name:'各阶段掌握比例'});
 await hint.click();
 const popup=page.getByRole('dialog',{name:'各阶段掌握比例'});
 await popup.waitFor();
 assert.match(await popup.innerText(),/按当前星级统计，1 星及以上计入已认识，不代表独立答对率。生词 · 10 词 · 25%/);
 const surface=popup.locator('.progress-hint-content');
 const surfaceStyle=await surface.evaluate(el=>{
  const s=getComputedStyle(el),r=el.getBoundingClientRect();
  return {background:s.backgroundColor,padding:s.paddingTop,shadow:s.boxShadow,width:r.width,left:r.left,right:r.right,viewport:window.innerWidth};
 });
 assert.equal(surfaceStyle.background,'rgb(255, 255, 255)','Teleported hint must have an opaque surface');
 assert.equal(surfaceStyle.padding,'14px','Teleported hint must retain padding');
 assert.notEqual(surfaceStyle.shadow,'none');
 assert(surfaceStyle.width<=361&&surfaceStyle.left>=0&&surfaceStyle.right<=surfaceStyle.viewport,'Hint must wrap and stay inside viewport');
 await shot('02-info-popover');
 await page.keyboard.press('Escape');
 await popup.waitFor({state:'hidden'});
 await select('学习复盘');
 await main.getByRole('heading',{name:'累计学习记录'}).waitFor();
 await main.getByRole('heading',{name:'每日学习复盘'}).waitFor();
 assert.equal(await main.getByRole('heading',{name:'词汇跨场景复现',exact:true}).first().isVisible(),false);
 assert.equal(await main.getByRole('heading',{name:'词汇掌握情况'}).isVisible(),false);
 await noOverflow();await shot('03-review-desktop');
 await select('词汇成长');
 await main.locator('#growth-overview').waitFor();
 await noOverflow();await shot('03a-growth-desktop');
 await select('阅读能力');
 await main.getByRole('heading',{name:'阅读信息获取能力'}).waitFor();
 await noOverflow();await shot('03c-reading-desktop');
 assert.equal(growthRequests,1,'Growth, reading and review must reuse the report');
 assert.equal(snapshotRequests,1,'Switching primary views must not rewrite snapshots');
 await select('词汇成长');
 await main.getByRole('navigation',{name:'词汇成长分类'}).getByRole('button',{name:'词汇复现'}).click();
 await main.getByRole('heading',{name:'词汇跨场景复现',exact:true}).waitFor();
 assert.equal(await main.getByRole('heading',{name:'累计学习记录'}).isVisible(),false);
 await shot('03b-recurrence-desktop');
 await select('学习诊断');
 await main.getByRole('heading',{name:'资料覆盖'}).waitFor();
 assert.equal(diagnosticRequests,1);
 assert.equal(await main.locator('.diagnostic-queue[open]').count(),0);
 assert.equal(await main.getByRole('heading',{name:'FSRS 回忆与日程'}).isVisible(),false);
 const priority=main.locator('details.diagnostic-queue').filter({hasText:'优先处理'});
 await priority.locator('summary').click();
 await priority.getByRole('button',{name:'复习此义项'}).waitFor();
 await priority.locator('summary').click();
 assert.equal(await priority.getByRole('button',{name:'复习此义项'}).isVisible(),false);
 await shot('04-diagnostics-desktop');
 await select('记忆复习');
 await main.getByRole('heading',{name:'FSRS 回忆与日程'}).waitFor();
 assert.equal(await main.getByRole('heading',{name:'资料覆盖'}).isVisible(),false);
 assert.equal(diagnosticRequests,1,'Memory and diagnostics share the same report');
 await shot('04b-memory-desktop');
 await main.getByRole('button',{name:'数据备份',exact:true}).click();
 await main.getByRole('link',{name:'导出数据库 JSON'}).waitFor();
 assert.equal(await main.getByRole('link',{name:'导出数据库 JSON'}).getAttribute('href'),'/api/backup/export');
 await select('学习诊断');
 await main.getByRole('heading',{name:'资料覆盖'}).waitFor();
 assert.equal(diagnosticRequests,1,'Switching tabs should preserve diagnostics');
 fixture['/api/activity'].historyRestored=true;
 await page.goto(base+'/progress#vocabulary-transfer');
 await main.getByRole('heading',{name:'逐词跨场景迁移证据'}).waitFor();
 await main.getByRole('button',{name:'收起',exact:true}).waitFor();
 assert.equal(await tabs.getByRole('button',{name:'词汇成长',exact:true}).getAttribute('aria-pressed'),'true');
 if(mobile){await page.setViewportSize({width:390,height:844});}
 await select('概览');
 await main.getByRole('heading',{name:'词汇掌握情况'}).waitFor();
 await checkWeek(true);
 await noOverflow();await shot('05-overview-mobile');
 await select('学习诊断');
 await main.getByRole('heading',{name:'资料覆盖'}).waitFor();
 await noOverflow();await shot('06-diagnostics-mobile');
 await select('记忆复习');
 await main.getByRole('heading',{name:'FSRS 回忆与日程'}).waitFor();
 await noOverflow();await shot('07-memory-mobile');
 await select('词汇成长');
 await main.getByRole('navigation',{name:'词汇成长分类'}).getByRole('button',{name:'词汇复现'}).click();
 await noOverflow();await shot('08-recurrence-mobile');
 await main.getByRole('navigation',{name:'词汇成长分类'}).getByRole('button',{name:'万词目标'}).click();
 await main.locator('#growth-overview').waitFor();
 await noOverflow();await shot('08b-growth-mobile');
 await page.goto(base+'/progress/growth#growth-map');
 await page.waitForURL(url=>url.pathname==='/progress'&&url.searchParams.get('tab')==='growth');
 await main.locator('#growth-map').waitFor();
 await noOverflow();await shot('09-growth-map-mobile');
 await select('阅读能力');
 await main.getByRole('heading',{name:'阅读信息获取能力'}).waitFor();
 await noOverflow();await shot('10-reading-mobile');
 await select('学习复盘');
 await main.getByRole('heading',{name:'每日学习复盘'}).waitFor();
 await noOverflow();await shot('11-review-mobile');
 assert.deepEqual(errors,[],'No browser errors or unexpected API calls');
 // Reuse the production-bundle Chromium harness and isolated API fixtures for home dispatch.
 fixture['/api/banks']={banks:[{id:'bank-a',name:'测试词库',words}],currentBankId:'bank-a'};
 fixture['/api/journey']={sceneIndex:0};
 fixture['/api/vocabulary/breadth/status']={date:'2026-12-11',asOf:date,today:{words:0,known:0,later:0,promoted:0},recommended:{budget:50,left:50,handledIds:[]},due:0,states:[]};
 const dailyPlan={date:'2026-12-11',timeZone:'UTC',bankId:'bank-a',review:{done:0,available:8,goal:10,remaining:3,due:3,fresh:5},quiz:{done:0,available:0,goal:10,remaining:0,mode:'mixed',meaningWrong:0,blankWrong:0},gaps:{wordsWithoutSenses:0,missingExample:0}};
 fixture['/api/practice/personal-sense-daily']=dailyPlan;
 fixture['/api/practice/personal-senses']={due:3,newCount:5,upcoming:0,missingExample:0,nextDueAt:null,items:[]};
 await page.setViewportSize({width:1440,height:960});
 await page.goto(base+'/dashboard');
 const next=page.getByRole('region',{name:'当前推荐任务'});
 await next.getByRole('heading',{name:'优先复习到期义项'}).waitFor();
 assert.match(await next.innerText(),/3 个到期义项/);
 const homeSide=page.getByRole('region',{name:'学习辅助信息'});
 const homeDaily=page.getByRole('region',{name:'每日个人词汇计划'});
 const sideLayout=await homeSide.evaluate(el=>({width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width,padding:getComputedStyle(el).paddingLeft}));
 assert(sideLayout.width>300&&sideLayout.width<sideLayout.parent,'Desktop auxiliary column uses grid track rather than global sidebar width');
 assert.equal(sideLayout.padding,'0px');
 const explanation=homeDaily.locator('details.daily-explanation');
 assert.equal(await explanation.getAttribute('open'),null,'Detailed daily explanation is collapsed by default');
 await explanation.locator('summary').click();
 assert(await explanation.locator('p').isVisible());
 await explanation.locator('summary').click();
 const masteryDetails=page.locator('details.mastery-overview');
 const sprintDetails=page.locator('details.hero-today');
 assert.equal(await masteryDetails.getAttribute('open'),null);
 assert.equal(await sprintDetails.getAttribute('open'),null);
 assert.equal(await masteryDetails.getByRole('button',{name:'查看生词 10 词'}).isVisible(),false);
 await masteryDetails.locator('summary').click();
 assert(await masteryDetails.getByRole('button',{name:'查看生词 10 词'}).isVisible());
 await masteryDetails.locator('summary').click();
 await sprintDetails.locator('summary').click();
 assert(await sprintDetails.getByRole('progressbar',{name:'今日速览建议预算进度'}).isVisible());
 await sprintDetails.locator('summary').click();
 await shot('12-home-review-desktop');
 if(mobile){
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>{const el=document.querySelector('.home-secondary');return !!el&&Math.abs(el.getBoundingClientRect().width-el.parentElement.getBoundingClientRect().width)<2});
  assert(await homeSide.getByText('当前词库列表中暂无可识别的考试词库', {exact:false}).isVisible(),'Mobile auxiliary descriptions remain visible');
  const mobileSize=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:window.innerWidth}));
  assert(mobileSize.scroll<=mobileSize.viewport+1,'Home must not overflow horizontally');
  const mobileTaskY=await page.getByRole('heading',{name:'今日学习',exact:true}).evaluate(el=>el.getBoundingClientRect().top+window.scrollY);
  assert(mobileTaskY<800,'Mobile daily learning heading must reach the first 800px');
  await shot('13-home-review-mobile');
 }
 fixture['/api/practice/personal-sense-daily']={...dailyPlan,review:{...dailyPlan.review,due:0}};
 await page.getByRole('button',{name:'刷新概览',exact:true}).click();
 await next.getByRole('heading',{name:'积累下一批新词'}).waitFor();
 fixture['/api/practice/personal-sense-daily']=dailyPlan;
 await page.getByRole('button',{name:'刷新概览',exact:true}).click();
 await next.getByRole('heading',{name:'优先复习到期义项'}).waitFor();
 await next.getByRole('button',{name:'开始义项复习 →'}).click();
 await page.waitForURL(url=>url.pathname==='/practice'&&url.searchParams.get('kind')==='review'&&url.searchParams.get('limit')==='3'&&url.searchParams.get('bank')==='bank-a');
 await page.getByRole('heading',{name:'练习中心',exact:true}).waitFor();
 assert.deepEqual(errors,[],'No browser errors or unexpected API calls during home dispatch');
 console.log('Progress Chromium acceptance: passed (production bundle with isolated synthetic API fixtures, including snapshot POST).');
}catch(error){
 await shot('failure').catch(()=>{});
 throw error;
}finally{await browser.close()}

// Preserve the legacy direct invocation; the verification runner owns CMS separately.
if(process.env.LINGOLIFE_PROGRESS_ONLY!=='1')await import('./cms-catalog-browser.mjs');
