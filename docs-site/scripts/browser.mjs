import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:3102';
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900},colorScheme:'light'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base,{waitUntil:'networkidle'});
  await page.getByRole('heading',{name:'LingoLife',exact:true}).first().waitFor();
  await mkdir('evidence',{recursive:true});
  await page.screenshot({path:'evidence/home.png',fullPage:true});
  const sourceLink = page.getByRole('link',{name:"源码目录与职责",exact:true}).first();
  await sourceLink.click();
  await page.getByRole('heading',{name:"LingoLife 源码目录与职责",exact:true}).first().waitFor();
  assert.equal(new URL(page.url()).origin,base);
  assert.equal(new URL(page.url()).pathname,"/docs/source-layout");
  await page.goto(base,{waitUntil:'networkidle'});
  const product = page.getByRole('link',{name:'产品方向',exact:true}).first();
  // The folder is collapsed on a fresh homepage; expand it as a user would.
  if (!(await product.isVisible())) await page.getByText('项目文档',{exact:true}).first().click();
  await product.waitFor({state:'visible'});
  await product.click();
  await page.getByRole('heading',{name:'产品方向',exact:true}).first().waitFor();
  assert.notEqual(new URL(page.url()).pathname,'/');
  await page.screenshot({path:'evidence/product.png',fullPage:true});
  await page.keyboard.press('Control+k');
  const dialog=page.getByRole('dialog');
  await dialog.waitFor();
  const field=dialog.locator('input').first();
  await field.fill('LingoLife');
  await dialog.getByText('LingoLife',{exact:true}).first().waitFor({timeout:15000});
  await page.screenshot({path:'evidence/search.png'});
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
