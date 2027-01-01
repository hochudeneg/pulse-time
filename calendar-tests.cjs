const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try {
 const p=await browser.newPage();
 p.setDefaultTimeout(3000);
 const errors=[];
 p.on('pageerror',err=>errors.push(err));
 p.on('dialog',d=>d.accept());
 await p.goto(pathToFileURL(__dirname+'/index.html').href);
 await p.evaluate(()=>{
   window.calls=[];
   window.chrome.webview={
     addEventListener:(name,fn)=>window.receive=fn,
     postMessage:o=>calls.push(o)
   }
 });
 await p.addScriptTag({path:__dirname+'/calendar.js'});
 const click=k=>p.locator('[data-act="'+k+'"]').first().click();
 await p.evaluate(()=>receive({data:{connected:false,action:'status'}}));
 await click('view:calendar');
 await click('gc-login');
 await p.evaluate(()=>{
   window.eventData={id:'evt',name:'Встреча <b>проверка</b>',start:day+'T11:00',end:day+'T12:00',etag:'123'};
   receive({data:{action:'login',connected:true,week:week(day)[0],items:[eventData]}})
 });
 await click('gc-pull:0');
 await p.evaluate(()=>receive({data:{action:'list',connected:true,week:week(day)[0],items:[{...eventData,etag:'234'}]}}));
 await click('gc-pull:0');
 assert.deepEqual(await p.evaluate(()=>[db.tasks.length,db.tasks[0].plan,db.logs.length,calls.filter(x=>x.action==='write').length]),[1,60,0,0]);
 assert.equal(await p.locator('[data-act^="gc-push"]').count(),0);
 assert.equal(await p.evaluate(()=>db.tasks[0].googleTag),'234');
 assert.deepEqual(await p.evaluate(()=>calls.map(x=>x.action)),['status','login']);
 assert.deepEqual(errors,[]);
 console.log('Calendar tests OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
