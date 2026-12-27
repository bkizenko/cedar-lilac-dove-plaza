// Fresh, disposable Chrome only. Use an isolated server and profile.
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const base=process.argv.includes('--baseline');
const url=process.env.HW_UPDATE_TEST_URL??'http://127.0.0.1:8159/local-play.html?quick';
const commit=process.env.HW_EXPECTED_COMMIT;
const saveKey='dawn-of-empire-v17';
const campaignKeys=[saveKey,saveKey+':bak'];
const protectedKey=saveKey+':protected';
const labKey=saveKey+':test-lab';
const worldIndex=saveKey+':worlds';
const dir='.play/update-dec24/'+Date.now();
mkdirSync(dir,{recursive:true});
console.log(dir);
const executablePath=process.env.HW_SAVE_CHROMIUM;
const browser=await chromium.launch(executablePath
 ? {executablePath,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
 : {channel:'chrome',args:['--enable-unsafe-swiftshader']});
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
 const readSlot=key=>page.evaluate(key=>new Promise((resolve,reject)=>{
   const stored=localStorage.getItem(key);
   if(!stored?.startsWith('hwidb1:')){resolve(stored);return;}
   const open=indexedDB.open('hearthwild-saves',1);
   open.onerror=()=>reject(open.error);
   open.onupgradeneeded=()=>open.transaction.abort();
   open.onsuccess=()=>{
     const db=open.result;
     const read=db.transaction('slots','readonly').objectStore('slots').get(key);
     read.onerror=()=>{db.close();reject(read.error);};
     read.onsuccess=()=>{
       db.close();
       if(typeof read.result!=='string'||read.result.length!==Number(stored.slice('hwidb1:'.length))){
         reject(Error('Invalid durable payload for '+key));
       }else resolve(read.result);
     };
   };
 }),key);
 const readSlots=async keys=>Promise.all(keys.map(async key=>{
   const raw=await readSlot(key);
   assert.ok(raw?.length,'Missing durable slot '+key);
   return raw;
 }));
 const findWorld=async(name,source)=>{
   const worlds=JSON.parse(await readSlot(worldIndex));
   const world=worlds.find(entry=>entry.name===name&&entry.source===source);
   assert.ok(world,'Missing '+source+' archive '+name);
   return world;
 };
 const digest=raw=>createHash('sha256').update(raw).digest('hex');
 const assertSlots=async(keys,expected,label)=>{
   const actual=await readSlots(keys);
   keys.forEach((key,i)=>assert.equal(digest(actual[i]),digest(expected[i]),label+' '+key));
 };
 const ready=(timeout=55000)=>page.waitForFunction(()=>{
   const e=window.__engine;
   return e?.commandReady&&e.game.started&&!e.game.awaitingStart;
 },undefined,{timeout});
 const menu=page.locator('button[aria-label="Menu"]');
 const button=name=>page.getByRole('button',{name,exact:true});
 const click=async control=>{
   await control.waitFor({timeout:40000});
   const box=await control.boundingBox();
   assert.ok(box);
   await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 };
 const residents=()=>page.evaluate(()=>window.__engine.game.state.units
   .filter(u=>u.team===0&&u.hp>0).map(u=>u.id));
 const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:86});
 const info=()=>page.evaluate(()=>{
   const e=window.__engine,s=e.game.state;
   return {seed:s.seed,time:s.time,speed:s.speed,paused:s.paused,lab:!!e.game.testMode};
 });
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await ready(65000);
 await click(button('Pause'));
 const original=await info();
 console.log({original});
 assert.ok(original.paused);
 const savedName='Guarded update witness';
 let preservedKeys,preserved;
 if(!base){
   const checkpoint=await page.evaluate(async name=>{
     const e=window.__engine;
     const saved=await e.saveNow();
     return {saved,archive:await e.archiveCurrentWorld(name)};
   },savedName);
   assert.ok(checkpoint.saved.saved,checkpoint.saved.message);
   assert.equal(checkpoint.archive,'Saved: '+savedName);
   const named=await findWorld(savedName,'campaign');
   assert.equal(named.seed,original.seed);
   assert.equal(named.time,original.time);
   preservedKeys=[protectedKey,saveKey+':world:'+named.id,worldIndex];
   preserved=await readSlots(preservedKeys);
 }
 // Cross the previous five-minute minimum age, then wait through real idle polls.
 await page.evaluate(()=>{
   const now=Date.now;
   Date.now=()=>now()+310000;window.resetClock=()=>{Date.now=now;};
 });
 release='2026-12-24T01-01-00-000Z';
 if(!base)await click(menu);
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
     await click(control);
     await next;
     await page.waitForFunction(()=>window.__engine?.game?.started&&!window.__engine?.game?.awaitingStart&&
        !sessionStorage.getItem('hearthwild:update-resume:v1'),undefined,{timeout:55000});
     await ready();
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
   await click(update);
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
   await assertSlots(preservedKeys,preserved,'Campaign update changed');
   await shot('resumed');
   assert.ok(await page.evaluate(()=>window.__engine.startTestSession()));
   const campaignBeforeLabUpdate=await readSlots(campaignKeys);
   await page.evaluate(()=>window.__engine.setPaused(false));
   await page.waitForFunction(time=>window.__engine.game.state.time>=time+0.5,original.time,{timeout:25000});
   await page.evaluate(()=>{
     const e=window.__engine;
     e.setPaused(true);
     e.game.state.speed=8;
     e.pushHud();
   });
   const beforeLab=await info();
   assert.ok(beforeLab.lab&&beforeLab.paused&&beforeLab.time>original.time);
   await click(menu);
   const resumedLab=await reload();
   console.log({beforeLab,resumedLab});
   assert.deepEqual(resumedLab,beforeLab);
   await assertSlots(campaignKeys,campaignBeforeLabUpdate,'Lab update changed');
   await assertSlots(preservedKeys,preserved,'Lab update changed');
   const [savedLab]=await readSlots([labKey]);
   assert.notEqual(digest(savedLab),digest(campaignBeforeLabUpdate[0]));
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

   await page.goto(url,{waitUntil:'domcontentloaded'});
   await ready();
   assert.ok(await page.evaluate(()=>window.__engine.restoreLabAfterReload()));
   const promoteFrom=await info();
   assert.equal(promoteFrom.seed,beforeLab.seed);
   assert.equal(promoteFrom.time,beforeLab.time);
   assert.ok(promoteFrom.lab);
   const expectedResidents=await residents();
   assert.ok(expectedResidents.length>0);
   const [previousCampaign]=await readSlots(campaignKeys);
   const message=await page.evaluate(()=>window.__engine.promoteTestSession());
   assert.equal(message,'Test Lab is now your campaign. Both worlds saved.');
   const previous=await findWorld('Previous campaign','campaign');
   const promoted=await findWorld('Promoted Test Lab','lab');
   assert.equal(previous.seed,original.seed);
   assert.equal(previous.time,original.time);
   assert.equal(promoted.seed,promoteFrom.seed);
   assert.equal(promoted.time,promoteFrom.time);
   const [previousRaw,promotedRaw,promotionLab]=await readSlots([
     saveKey+':world:'+previous.id,saveKey+':world:'+promoted.id,labKey,
   ]);
   assert.equal(digest(previousRaw),digest(previousCampaign),'Previous campaign archive changed the checkpoint');
   assert.equal(digest(promotedRaw),digest(promotionLab),'Promoted Lab archive changed the checkpoint');
   await assertSlots(preservedKeys.slice(0,2),preserved,'Promotion changed');
   const newCampaign=await info();
   assert.deepEqual(newCampaign,{...promoteFrom,paused:true,lab:false});
   assert.deepEqual(await residents(),expectedResidents);

   const startUrl=new URL(url);
   startUrl.search='?start=1';
   await page.goto(startUrl.href,{waitUntil:'domcontentloaded'});
   const continueButton=page.locator('[data-start=continue]');
   await continueButton.waitFor({timeout:50000});
   const stamp=await page.locator('.hw-start [data-build-stamp]').innerText();
   if(commit)assert.ok(stamp.startsWith('Build '+commit+' · '),stamp);
   assert.equal((await info()).seed,newCampaign.seed);
   assert.equal((await info()).time,newCampaign.time);
   assert.deepEqual(await residents(),expectedResidents);
   await click(continueButton);
   await page.waitForFunction(time=>window.__engine.game.state.time>time,newCampaign.time,{timeout:40000});
   assert.equal((await info()).lab,false);
   await assertSlots(preservedKeys.slice(0,2),preserved,'Continue changed');
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({
     stamp,original,beforeLab,newCampaign,continued:await info(),residents:expectedResidents.length,
     protectedDigest:digest(preserved[0]),namedDigest:digest(preserved[1]),
     previousCampaignDigest:digest(previousRaw),promotedLabDigest:digest(promotedRaw),navigations,errors,
   }));
 }
}finally{await browser.close();}
