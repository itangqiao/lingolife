import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PROGRESS_PLAYWRIGHT_MODULE);
const out=resolve(process.env.PROGRESS_SCREENSHOT_DIR||'progress-browser-artifacts','content-import');
await mkdir(out,{recursive:true});
const seed=JSON.parse(await readFile(new URL('../../../packages/db/content/story-v1.json',import.meta.url),'utf8'));
const chapter=structuredClone(seed.chapters[0]);
chapter.title+=' (browser fixture)';
const bundle={format:1,seasons:[],assets:[],chapters:[chapter]};
const browser=await chromium.launch({executablePath:process.env.PROGRESS_CHROME_PATH,headless:true,args:['--no-sandbox']});
const mobile=process.env.LINGOLIFE_BROWSER_MOBILE==='1';
const page=await browser.newPage({viewport:{width:1440,height:960},colorScheme:'light'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const latest={id:chapter.id+':v1',version:1,title:seed.chapters[0].title,zh:chapter.zh,words:300,createdAt:'2026-12-09T00:00:00Z',publishedAt:'2026-12-09T00:00:00Z'};
const catalog={seasons:seed.seasons,assets:seed.assets,chapters:[{id:chapter.id,level:chapter.level,index:chapter.index,volume:chapter.volume,latest,published:latest,revisionCount:1}]};
let previews=0,saves=0,conflict=false;
const expected={ [chapter.id]:latest.id };
const results=[{id:chapter.id,version:2,action:'draft'}];
await page.route('**/api/**',async route=>{
 const req=route.request(),path=new URL(req.url()).pathname,method=req.method();
 if(method==='GET'&&path==='/api/banks')return route.fulfill({json:{banks:[],currentBankId:null}});
 if(method==='GET'&&path==='/api/words')return route.fulfill({json:[]});
 if(method==='GET'&&path==='/api/cms/story')return route.fulfill({json:catalog});
 if(method==='POST'&&path==='/api/cms/story/validate'){
  assert.deepEqual(req.postDataJSON(),bundle);
  return route.fulfill({status:201,json:{valid:true,chapters:1,targets:chapter.targets.length}});
 }
 if(method==='POST'&&path==='/api/cms/story/import/preview'){
  previews++;assert.deepEqual(req.postDataJSON(),{bundle,expectedLatest:expected});
  if(conflict)return route.fulfill({status:409,json:{message:'已有更新版本，请重新载入'}});
  return route.fulfill({status:201,json:{results}});
 }
 if(method==='POST'&&path==='/api/cms/story/save'){
  saves++;assert.deepEqual(req.postDataJSON(),{bundle,expectedLatest:expected});
  catalog.chapters[0].latest={...latest,id:chapter.id+':v2',version:2,title:chapter.title,publishedAt:null};
  return route.fulfill({status:201,json:{results}});
 }
 errors.push('Unexpected '+method+' '+path);return route.fulfill({status:404,json:{message:'Unexpected fixture request'}});
});
const shot=async name=>{await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0)});await page.screenshot({path:resolve(out,name+'.png'),fullPage:true,animations:'disabled'})};
const main=page.locator('main.cms');
try{
 await page.goto((process.env.PROGRESS_WEB_URL||'http://127.0.0.1:4173')+'/cms');
 await main.getByLabel('快速跳转管理页面').selectOption('import');
 await main.getByLabel('JSON 内容包').fill(JSON.stringify(bundle));
 await main.getByRole('button',{name:'预演导入'}).click();
 await main.getByText('1 章新草稿 · 0 章无变化。预演通过，数据库未变更。',{exact:true}).waitFor();
 assert.equal(previews,1);assert.equal(saves,0);await shot('01-preview-desktop');
 conflict=true;
 await main.getByRole('button',{name:'保存为草稿'}).click();
 await main.getByText('已有更新版本，请重新载入',{exact:true}).waitFor();
 assert.equal(saves,0);await shot('02-conflict');
 conflict=false;
 page.once('dialog',async dialog=>{assert.match(dialog.message(),/确认导入为草稿/);await dialog.dismiss()});
 await main.getByRole('button',{name:'保存为草稿'}).click();
 // Only the import action must become enabled after cancellation; hidden panels may retain disabled controls.
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('main.cms button')).some(b=>b.textContent?.trim()==='保存为草稿'&&!b.disabled));
 assert.equal(saves,0);
 page.once('dialog',async dialog=>{assert.match(dialog.message(),/确认导入为草稿/);await dialog.accept()});
 await main.getByRole('button',{name:'保存为草稿'}).click();
 await main.getByText('内容包已导入。请在章节列表逐章审核和发布。',{exact:true}).waitFor();
 assert.equal(saves,1);assert.equal(previews,4);await shot('03-saved-draft');
 if(mobile){await page.setViewportSize({width:390,height:844});await shot('04-mobile');}
 assert.deepEqual(errors,[]);
 console.log('Content import Chromium acceptance passed: production bundle, isolated API fixtures; real PostgreSQL behavior is checked separately by story-db.integration.ts.');
}catch(e){await shot('failure').catch(()=>{});throw e}finally{await browser.close()}
