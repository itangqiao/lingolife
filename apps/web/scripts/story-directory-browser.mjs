// After npm run build: STORY_PLAYWRIGHT_MODULE=/path/to/playwright node scripts/story-directory-browser.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.STORY_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.STORY_CHROME_PATH,headless:true});
const dist=new URL('../dist/',import.meta.url);
const home='http://localhost/dashboard';
const directory='http://localhost/story/reading?level=A2';
const chapter={id:'A2-chapter',level:'A2',title:'Chapter one',zh:'第一章',status:'ready',revisionId:'rev1',version:1,
 scenes:[{art:'park',caption:'Park',paragraphs:['Read me.']}],targets:[],focus:[],options:['Answer'],choices:['Choice'],
 saved:null,learner:{},adaptive:{recallLimit:0},audit:{missing:[]},evidence:{topNew:[],topUnassessed:[]}};
const board=title=>({title,level:'A2',summary:'Story summary',volumes:[],seasons:[],adaptive:{},completed:0,chapters:[]});
async function check(width){
 const page=await browser.newPage({viewport:{width,height:900}});
 page.setDefaultTimeout(5000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let hold=false,late,writing,withChapter=false;
 await page.route('**/*',route=>{
  const {pathname,origin}=new URL(route.request().url());
  if(origin!=='http://localhost')return route.abort();
  if(pathname.startsWith('/assets/'))return route.fulfill({path:fileURLToPath(new URL(pathname.slice(1),dist))});
  if(!pathname.startsWith('/api/'))return route.fulfill({path:fileURLToPath(new URL('index.html',dist))});
  if(pathname==='/api/banks')return route.fulfill({json:{banks:[],currentBankId:null}});
  if(pathname==='/api/words')return route.fulfill({json:[]});
  if(pathname==='/api/practice')return route.fulfill({json:{schedules:[]}});
  if(pathname==='/api/story/A2-chapter')return route.fulfill({json:chapter});
  if(pathname==='/api/story/A2-chapter/complete'){writing=route;return}
  if(pathname==='/api/story'){
   if(hold){hold=false;late=route;return}
   return route.fulfill({json:{...board('Fresh directory'),chapters:withChapter?[chapter]:[]}});
  }
  return route.fulfill({status:503,json:{}});
 });
 const button=name=>page.getByRole('button',{name,exact:true}).first();
 async function enter(delay){
  await button('故事旅程').click();
  await page.getByText('Fresh directory',{exact:true}).first().waitFor();
  hold=delay;
  await page.getByRole('button',{name:/^(继续主线故事|查看章节目录)/}).first().click();
  await page.waitForURL(directory);
 }
 await page.goto(home);
 for(const method of width===1440?['browser','app']:['browser']){
  await enter(true);
  await page.locator('[aria-label="正在读取故事章节"]').waitFor();
  await page.waitForTimeout(520);
  assert.ok(late);
  if(method==='app')await page.getByText('学习首页',{exact:true}).first().click();
  else await page.goBack();
  await button('故事旅程').waitFor();
  assert.equal(page.url(),home);
  await enter(false);
  await page.getByText('当前等级暂时没有故事章节。').waitFor();
  const response=page.waitForResponse(r=>r.url().includes('/api/story?level=A2'));
  await late.fulfill({json:board('Stale directory')});late=null;
  await response;
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.getByText('Stale directory').count(),0);
  assert.ok(await page.getByText('Fresh directory',{exact:true}).count()>0);
  await page.goBack();
  await button('故事旅程').waitFor();
 }
 withChapter=true;
 await page.goto(directory+'&chapter=A2-chapter');
 const answer=page.getByLabel('英文回应');
 await answer.fill('Keep my answer.');
 let prompts=0;
 page.on('dialog',dialog=>{prompts++;return dialog.dismiss()});
 await button('返回章节目录').click();
 assert.equal(prompts,1);
 assert.equal(await answer.inputValue(),'Keep my answer.');
 await button('Answer').click();
 await button('Choice').click();
 const post=page.waitForRequest(r=>r.url().endsWith('/complete'));
 await button('完成本章并保存选择 →').click();
 await post;
 await page.waitForTimeout(100);
 assert.equal(writing.request().method(),'POST');
 if(width===1440){
  await page.getByText('学习首页',{exact:true}).first().click();
  await page.waitForTimeout(250);
  assert.equal(page.url(),directory+'&chapter=A2-chapter');
  assert.equal(prompts,1);
 }
 await writing.fulfill({json:{correct:true,choice:0,answer:'Keep my answer.',effect:'Saved'}});
 await page.getByText('Saved',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 await page.close();
 console.log(width,'PASS');
}
try{await check(1440);await check(390)}finally{await browser.close()}
