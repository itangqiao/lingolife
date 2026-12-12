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
async function checkCompletion(width){
 const page=await browser.newPage({viewport:{width,height:900}});
 page.setDefaultTimeout(6500);
 const errors=[],writes=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 let completeCount=0,failDirectory=false,stored=null,attemptId=null;
 const first={...chapter,id:'A2-03',volume:1,title:'Chapter three',zh:'第三章',topic:'Test story',words:15,question:'What happened?',prompt:'How would you respond?',options:['Understanding answer'],choices:['Story decision']};
 const next={...first,id:'A2-04',revisionId:'rev2',title:'Chapter four',zh:'第四章'};
 await page.route('**/*',route=>{
  const req=route.request();
  const {pathname,origin}=new URL(req.url());
  if(origin!=='http://localhost')return route.abort();
  if(pathname.startsWith('/assets/'))return route.fulfill({path:fileURLToPath(new URL(pathname.slice(1),dist))});
  if(!pathname.startsWith('/api/'))return route.fulfill({path:fileURLToPath(new URL('index.html',dist))});
  if(pathname==='/api/banks')return route.fulfill({json:{banks:[],currentBankId:null}});
  if(pathname==='/api/words')return route.fulfill({json:[]});
  if(pathname==='/api/practice')return route.fulfill({json:{schedules:[]}});
  if(req.method()!=='GET')writes.push(pathname);
  if(pathname==='/api/story'){
   requests.push(req.method());
   if(failDirectory){failDirectory=false;return route.fulfill({status:503,json:{message:'Directory offline'}})}
   return route.fulfill({json:{...board('Completion fixture'),volumes:[{id:1,title:'Story volume'}],chapters:[{...first,status:stored?'completed':'ready'},{...next,status:stored?'ready':'locked'}],completed:stored?1:0}});
  }
  if(pathname==='/api/story/A2-03')return route.fulfill({json:{...first,saved:stored}});
  if(pathname==='/api/story/A2-04')return route.fulfill({json:next});
  if(pathname==='/api/story/A2-03/complete'){
   completeCount++;
   const payload=req.postDataJSON();
   if(attemptId===null)attemptId=payload.id;
   else assert.equal(payload.id,attemptId);
   assert.equal(payload.revisionId,'rev1');
   assert.equal(payload.answerIndex,0);
   assert.equal(payload.choice,0);
   assert.equal(payload.answer,'Fictional English response.');
   if(width===1440&&completeCount===1)return route.fulfill({status:503,json:{message:'Try again'}});
   stored={id:payload.id,choice:0,correct:true,answer:payload.answer,reference:'A model response.',effect:'The next chapter has changed.',correctIndex:0,difficulty:'right'};
   failDirectory=true;
   return route.fulfill({json:stored});
  }
  return route.fulfill({status:503,json:{}});
 });
 const button=name=>page.getByRole('button',{name,exact:true}).first();
 const missing=name=>page.getByRole('group',{name:'未完成项目'}).getByRole('button',{name,exact:true});
 const focused=()=>page.evaluate(()=>document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent?.trim());
 const submit=page.locator('.chapter-completion').getByRole('button',{name:/完成本章并保存选择/});
 await page.goto(home);
 await button('故事旅程').click();
 await page.getByText('Completion fixture',{exact:true}).first().waitFor();
 await button('继续主线故事 →').click();
 await page.waitForURL(directory+'&chapter=A2-03');
 await page.getByText('还差 3 项。点击可直接补上：').waitFor();
 assert.equal(await page.getByRole('group',{name:'未完成项目'}).evaluate(el=>getComputedStyle(el).flexWrap),'wrap');
 assert.equal(await submit.isDisabled(),true);
 await missing('理解题').focus();
 await page.keyboard.press('Tab'); assert.equal(await focused(),'英文回应');
 await page.keyboard.press('Tab'); assert.equal(await focused(),'剧情选择');
 await page.keyboard.press('Enter'); assert.equal(await focused(),'Story decision');
 await button('Story decision').click();
 await missing('理解题').click(); assert.equal(await focused(),'Understanding answer');
 await button('Understanding answer').click();
 await missing('英文回应').click(); assert.equal(await focused(),'英文回应');
 await page.getByLabel('英文回应').fill('Fictional English response.');
 assert.equal(await submit.isEnabled(),true);
 assert.equal(writes.length,0); // Optional recall and focus navigation never write.
 if(width===1440){
  await submit.click();
  await page.getByText('保存未确认：Try again',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('英文回应').inputValue(),'Fictional English response.');
  assert.equal(await submit.isEnabled(),true);
 }
 await submit.focus();
 await submit.evaluate(el=>{el.click();el.click()});
 await page.getByRole('heading',{name:'本章已保存'}).waitFor();
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'story-completion-heading');
 await page.getByText('目录暂时无法刷新。答案已保存，无需再次提交。').waitFor();
 assert.equal(completeCount,width===1440?2:1);
 assert.equal(await submit.count(),0);
 assert.equal(await button('继续下一章 →').count(),0);
 if(width<=390)assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 if(width===1440&&process.env.STORY_COMPLETION_CAPTURE_PATH){
  await page.locator('.chapter-completion').scrollIntoViewIfNeeded();
  await page.screenshot({path:process.env.STORY_COMPLETION_CAPTURE_PATH});
 }
 await button('看理解题解析').click();
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'story-understanding');
 assert.equal(await page.getByText('本章理解题正确').isVisible(),true);
 const requestCount=requests.length;
 await button('重试刷新目录').click();
 await button('继续下一章 →').waitFor();
 assert.deepEqual(requests.slice(requestCount),['GET']);
 assert.deepEqual(writes,Array(completeCount).fill('/api/story/A2-03/complete'));
 await button('继续下一章 →').click();
 await page.waitForURL(directory+'&chapter=A2-04');
 await page.getByRole('heading',{name:'Chapter four'}).waitFor();
 assert.deepEqual(errors,[]);
 await page.close();
 console.log(width,'completion PASS');
}

try{
 await check(1440);await check(390);
 for(const width of [1440,390,320])await checkCompletion(width);
}finally{await browser.close()}
