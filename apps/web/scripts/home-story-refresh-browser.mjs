// Run after the web build; use the same browser settings as story-directory-browser.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.STORY_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.STORY_CHROME_PATH,headless:true});
const dist=new URL('../dist/',import.meta.url);
const chapter=(level,n)=>({id:level+'-'+n,title:level+' chapter '+n,zh:'第'+n+'章',words:100,status:'ready'});
const plan=(level,n)=>({
 level,date:'2026-01-01',story:{completed:n-1,total:6,nextChapter:chapter(level,n)},
 route:{steps:[{id:'reading',status:'ready',title:'继续主线',detail:'阅读一章'}],next:'reading',rewards:0},
 daily:{completed:0,total:1},review:{due:0,newCount:0},adaptive:{mode:'steady',accuracy:null,recallRate:null,chapters:0},
 usage:{},role:{},listening:{},points:{},
});
async function check(width){
 const page=await browser.newPage({viewport:{width,height:900}});
 page.setDefaultTimeout(5000);
 const errors=[],writes=[],reads=[];
 page.on('pageerror',e=>errors.push(e.message));
 let n=3, mismatch=false, failStory=false, failPlan=false;
 await page.route('**/*',route=>{
  const request=route.request(),{pathname,origin,searchParams}=new URL(request.url());
  if(origin!=='http://localhost')return route.abort();
  if(pathname.startsWith('/assets/'))return route.fulfill({path:fileURLToPath(new URL(pathname.slice(1),dist))});
  if(!pathname.startsWith('/api/'))return route.fulfill({path:fileURLToPath(new URL('index.html',dist))});
  if(request.method()!=='GET'){writes.push(pathname);return route.abort()}
  if(pathname==='/api/banks')return route.fulfill({json:{banks:[],currentBankId:null}});
  if(pathname==='/api/words')return route.fulfill({json:[]});
  if(pathname==='/api/practice')return route.fulfill({json:{schedules:[]}});
  const level=searchParams.get('level');
  if(pathname==='/api/story'){
   reads.push('story:'+level);
   return failStory?route.fulfill({status:503,json:{}}):route.fulfill({json:{level,title:'Book',summary:'Story',completed:n-1,chapters:[chapter(level,n)]}});
  }
  if(pathname==='/api/story/dashboard'){
   reads.push('plan:'+level);
   return failPlan?route.fulfill({status:503,json:{message:'学习计划暂时无法加载'}}):route.fulfill({json:plan(mismatch?'A2':level,n)});
  }
  return route.fulfill({status:503,json:{}});
 });
 const button=name=>page.getByRole('button',{name,exact:true});
 const hero=page.locator('.home-hero'),daily=page.locator('.daily-route');
 const visible=async (section,title)=>section.getByText(title,{exact:true}).waitFor();
 await page.goto('http://localhost/dashboard');
 await button('故事旅程').click();
 await visible(hero,'A2 chapter 3');await visible(daily,'A2 chapter 3');
 assert.deepEqual(reads.splice(0).sort(),['plan:A2','story:A2']);
 n=4;await button('刷新概览').click();
 await visible(hero,'A2 chapter 4');await visible(daily,'A2 chapter 4');
 assert.deepEqual(reads.splice(0).sort(),['plan:A2','story:A2']);
 mismatch=true;await button('B1').click();
 await visible(hero,'B1 chapter 4');
 await daily.getByRole('alert').filter({hasText:'B1'}).waitFor();
 assert.equal(await daily.getByRole('button',{name:/开始阅读/}).count(),0);
 mismatch=false;reads.length=0;await button('重新读取学习记录').click();
 await visible(daily,'B1 chapter 4');assert.deepEqual(reads.splice(0),['plan:B1']);
 failStory=true;n=5;await button('刷新概览').click();
 await hero.getByRole('alert').filter({hasText:'B1'}).waitFor();await visible(daily,'B1 chapter 5');
 assert.ok(await daily.getByRole('button',{name:/开始阅读/}).isEnabled());
 failStory=false;failPlan=true;await button('刷新概览').click();
 await daily.getByRole('alert').filter({hasText:'B1'}).waitFor();await visible(hero,'B1 chapter 5');
 assert.ok(await hero.getByRole('button',{name:/继续主线故事/}).isEnabled());
 failPlan=false;n=6;await button('词汇计划').click();await button('故事旅程').click();
 await visible(hero,'B1 chapter 6');await visible(daily,'B1 chapter 6');
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
 await daily.getByRole('button',{name:/开始阅读/}).click();
 await page.waitForURL('http://localhost/story/reading?level=B1&chapter=B1-6');
 await page.close();
 console.log(width,'home story refresh PASS');
}
try{await check(1440);await check(390)}finally{await browser.close()}
