// Run against the production preview with the same Playwright environment as cms-catalog-browser.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PROGRESS_PLAYWRIGHT_MODULE);
const browser=await chromium.launch({executablePath:process.env.PROGRESS_CHROME_PATH,headless:true,args:['--no-sandbox']});
const events=Array.from({length:27},(_,i)=>({
 id:'event-'+(i+1),type:'world-event',typeLabel:'世界事件',title:'Same title',level:'B1',
 chapterId:'ch-1',chapterIndex:0,character:'Fixture',relationCount:1,relationHealthy:true,
 historyCount:0,historyExtraCount:0,content:{},version:0,status:'baseline-pending'
}));
async function check(width){
 const page=await browser.newPage({viewport:{width,height:844}});
 const errors=[],requests=[];
 let missingReads=0;
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(8000);
 await page.route('**/api/**',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname.replace('/api/cms/story','');
  const json=data=>route.fulfill({json:data});
  if(req.method()!=='GET'){errors.push(req.method()+' '+path);return route.abort()}
  if(path==='/api/words')return json([]);
  if(path==='/api/banks')return json({banks:[],currentBankId:null});
  if(path==='')return json({seasons:[],assets:[],chapters:[]});
  if(path==='/content-catalog')return json({reading:[],exercises:[],publishedExercises:[],batches:[],limited:false,limit:100});
  if(path==='/interactive-assets'){
   const n=Number(url.searchParams.get('page'));
   return json({items:events.slice((n-1)*25,n*25),page:n,pages:2,pageSize:25,total:27,summary:[]});
  }
  if(path.startsWith('/interactive-assets/world-event/')){
   if(path.endsWith('/event-26')&&++missingReads===1)return route.fulfill({status:404,json:{message:'事件已删除'}});
   const item=path.endsWith('/event-26')?events.at(-1):events.find(x=>x.id===path.split('/').at(-1));
   return json({...item,related:[],relationshipAudit:{healthy:true,learningHistoryRecords:0,learningHistoryBreakdown:{sessionsOrDecisionsOrActionsOrAttempts:0,intensiveDictations:0}}});
  }
  if(path==='/world-events/workspace')return json({items:events});
  if(path.startsWith('/world-events/')){
   const id=path.split('/')[2];requests.push(id);
   const sourceContent={title:'Editing '+id,category:'friendship',message:'Hello',choices:[]};
   return json({asset:{...events.find(x=>x.id===id),sourceContent},versions:[],history:[],runtime:'Fixture'});
  }
  return json({});
 });
 await page.goto((process.env.PROGRESS_WEB_URL||'http://127.0.0.1:4173')+'/cms');
 const main=page.locator('main.cms');
 await main.getByLabel('快速跳转管理页面').selectOption('catalog');
 await main.locator('.content-catalog').getByRole('button',{name:'互动内容'}).click();
 const list=page.locator('.interactive-assets'),world=page.locator('.world-editor');
 const button=(area,name)=>area.getByRole('button',{name,exact:true});
 await list.locator('.interactive-name').first().waitFor();
 await list.getByLabel('搜索互动内容').fill('Same');
 await list.getByLabel('内容类型').selectOption('world-event');
 await list.getByLabel('学习等级').selectOption('B1');
 await list.getByLabel('章节 ID').fill('ch-1');
 await button(list,'搜索').click();
 await button(list,'下一页').click();
 const row=list.getByRole('row',{name:/event-27/}).getByRole('button');
 await row.click();
 await button(list,'编辑此事件').click();
 const title=world.getByLabel('事件标题');
 await title.waitFor();
 assert.equal(await title.inputValue(),'Editing event-27');
 assert.deepEqual(requests,['event-27']);
 await title.fill('Unsaved');
 const back=button(world,'返回资产目录');
 page.once('dialog',d=>d.dismiss());
 await back.click();
 assert.equal(await title.inputValue(),'Unsaved');
 page.once('dialog',d=>d.accept());
 await back.click();
 await row.waitFor();
 assert.equal(await row.evaluate(el=>document.activeElement===el&&!!el.closest('tr.chosen')),true);
 assert.match(await list.locator('.interactive-footer').innerText(),/第 2 \/ 2 页/);
 assert.deepEqual(await list.locator('.interactive-filters input,.interactive-filters select').evaluateAll(els=>els.map(el=>el.value)),['Same','world-event','B1','ch-1']);
 const missing=list.getByRole('row',{name:/event-26/}).getByRole('button');
 await missing.click();
 await list.getByRole('alert').filter({hasText:'事件已删除'}).waitFor();
 assert.equal(await list.locator('.interactive-detail').count(),0,'404 must remove stale detail');
 assert.equal(await button(list,'编辑此事件').count(),0,'404 must not offer editing the previously selected event');
 assert.equal(await list.locator('tr.chosen').count(),0);
 assert.match(await list.locator('.interactive-footer').innerText(),/第 2 \/ 2 页/);
 assert.deepEqual(await list.locator('.interactive-filters input,.interactive-filters select').evaluateAll(els=>els.map(el=>el.value)),['Same','world-event','B1','ch-1']);
 assert.deepEqual(requests,['event-27']);
 // A mismatched successful response must not reinstate the prior editor target.
 await missing.click();
 await list.getByRole('alert').filter({hasText:'详情与所选内容不匹配'}).waitFor();
 assert.equal(await button(list,'编辑此事件').count(),0);
 await row.click();
 await button(list,'编辑此事件').waitFor();
 const globalEntry=button(list,'世界事件版本管理');
 await globalEntry.click();
 await world.locator('.world-event-row').first().waitFor();
 assert.equal(await title.count(),0);
 await back.click();
 await globalEntry.waitFor();
 assert.ok(await globalEntry.evaluate(el=>document.activeElement===el));
 assert.deepEqual(requests,['event-27']);
 assert.deepEqual(errors,[]);
 await page.close();
 console.log('World event handoff passed at '+width+'px');
}
try{for(const width of [1440,390])await check(width)}finally{await browser.close()}
