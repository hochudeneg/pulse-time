// Run with Playwright and Microsoft Edge installed.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err));
  page.on('dialog',dialog=>dialog.accept());
  const click=key=>page.locator('[data-act="'+key+'"]').first().click();
  const submit=()=>page.locator('#form .primary').click();
  await page.goto(pathToFileURL(__dirname+'/index.html').href);
  assert.equal(await page.evaluate(()=>document.body.scrollWidth),390);
  await click('new');
  await page.fill('[name=name]','Тест');
  await page.fill('[name=actual]','12');
  await submit();
  const id=await page.evaluate(()=>db.tasks.at(-1).id);
  await click('start:'+id);
  await page.selectOption('[name=limit]','1500');
  await submit();
  await page.evaluate(()=>{db.timer.since-=1500000;tick()});
  await page.reload();
  assert.equal(await page.evaluate(()=>spent(db.tasks.at(-1).id)),2220);
  await click('data');
  const download=page.waitForEvent('download');
  await click('download');
  const file=await (await download).path();
  await click('close');
 await click('view:tasks');
  await click('edit:'+id);
  await click('del:'+id);
  assert.equal(await page.evaluate(()=>db.tasks.length),0);
  await click('data');
  await page.setInputFiles('#upload',file);
  await page.waitForFunction(()=>db.tasks.length===1);
  assert.equal(await page.evaluate(()=>spent(db.tasks[0].id)),2220);
  assert.deepEqual(errors,[]);
  console.log('OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
