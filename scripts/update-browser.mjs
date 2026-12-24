// Fresh, disposable Chrome only. Never route a test to the play server.
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const base=process.argv.includes('--baseline');
const url='http://127.0.0.1:8159/local-play.html?quick';
const dir='.play/update-dec24/'+Date.now();
mkdirSync(dir,{recursive:true});
console.log(dir);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 let navigations=0,polls=0,release='2026-12-24T01-00-00-000Z';
 page.on('pageerror',error=>errors.push(error.message));
 // Count actual document requests. Removing a stale query with replaceState is not a reload.
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())navigations++;});
 await page.route('**/__hearthwild_health',route=>{
   polls++;
   return route.fulfill({json:{service:'hearthwild-play',release}});
 });
 await page.route('**/audio/**',route=>route.abort());
 const menu=page.locator('button[aria-label="Menu"]');
 const button=name=>page.getByRole('button',{name,exact:true});
 const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:86});
 const info=()=>page.evaluate(()=>{
   const e=window.__engine,s=e.game.state;
   return {seed:s.seed,time:s.time,speed:s.speed,paused:s.paused,lab:!!e.game.testMode};
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await button('Pause').click({timeout:60000});
 const original=await info();
 console.log({original});
 assert.ok(original.paused);
 // Cross the previous five-minute minimum age, then wait through real idle polls.
 await page.evaluate(()=>{
   const now=Date.now;
   Date.now=()=>now()+310000;window.resetClock=()=>{Date.now=now;};
 });
 release='2026-12-24T01-01-00-000Z';
 if(!base)await menu.click();
 await page.waitForTimeout(19700);
 console.log({navigations,polls,errors});
 if(!base)await page.evaluate(()=>window.resetClock());
 assert.ok(polls>=2);
 assert.equal(navigations,base?2:1);
 if(!base){
   assert.deepEqual(await info(),original);
   const update=button('Save & update');
   await update.waitFor({timeout:6000});
   await shot('menu');
   const reload=async(control=update)=>{
     const next=page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame(),timeout:35000});
     await control.click({timeout:7000});
     await next;
     await page.waitForFunction(()=>window.__engine?.game?.started&&!window.__engine?.game?.awaitingStart&&
        !sessionStorage.getItem('hearthwild:update-resume:v1'),undefined,{timeout:55000});
     await page.waitForTimeout(700);
     assert.equal(await page.locator('.hw-start').count(),0);
     return info();
   };
   // A blocked per-tab bookmark cannot safely authorize navigation.
   await page.evaluate(()=>{
     const put=Storage.prototype.setItem;
     Storage.prototype.setItem=function(k,v){
       if(k==='hearthwild:update-resume:v1')throw Error('Bookmark storage unavailable');
       return put.call(this,k,v);
     };
     window.unblockMark=()=>{Storage.prototype.setItem=put;};
   });
   await update.click();
   const retry=button('Retry update');
   await retry.waitFor({timeout:40000});
   assert.deepEqual(await info(),original);
   assert.equal(navigations,1);
   console.log('Blocked bookmark kept original open. Retrying.');
   await page.evaluate(()=>window.unblockMark());
   const saved=await reload(retry);
   console.log({saved});
   assert.deepEqual(saved,original);
   assert.equal(navigations,2);
   await shot('resumed');
   assert.ok(await page.evaluate(()=>window.__engine.startTestSession()));
   const lab=await page.evaluate(async()=>{
     const e=window.__engine;
     await e.setPaused(true);
     e.game.state.speed=8;e.pushHud();
     return e.game.testMode;
   });
   assert.ok(lab);
   const beforeLab=await info();
   await menu.click({timeout:6000});
   const resumedLab=await reload();
   console.log({beforeLab,resumedLab});
   assert.deepEqual(resumedLab,beforeLab);
   await page.evaluate(()=>window.__engine.endTestSession());
   assert.deepEqual(await info(),original);
   // Simulate a genuine same-tab recovery mark that disagrees with the saved village.
   const wrong=original.seed+1;
   await page.evaluate(seed=>{
     const s=window.__engine.game.state;
     // An old Lab request cannot override a pending campaign update.
     history.replaceState(null,'',location.href+'&resumeLab=1');
     sessionStorage.setItem('hearthwild:update-resume:v1',JSON.stringify({seed,time:s.time,at:Date.now(),testMode:false,paused:false,speed:1,x:0,z:0,dist:40,yaw:0}));
   },wrong);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('.hw-start-error').waitFor({timeout:50000});
   const warning=await page.locator('.hw-start-error').innerText();
   assert.ok(warning.includes(String(wrong)));
   assert.deepEqual(await info(),original);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('hearthwild:update-resume:v1')),null);
   await shot('mismatch');
   console.log({warning,navigations,errors});
   assert.equal(navigations,4);
   assert.ok(!page.url().includes('resumeLab'));
   await page.evaluate(seed=>{
     sessionStorage.setItem('hearthwild:update-resume:v1',JSON.stringify({seed,time:77,at:Date.now(),testMode:true,paused:false,speed:8,x:0,z:0,dist:40,yaw:0}));
   },wrong);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('.hw-start-error').waitFor({timeout:50000});
   const labWarning=await page.locator('.hw-start-error').innerText();
   assert.match(labWarning,/Test Lab could not resume/);
   assert.deepEqual(await info(),original);
   console.log({labWarning,navigations,errors});
   assert.equal(navigations,5);
   assert.deepEqual(errors,[]);
 }
}finally{await browser.close();}
