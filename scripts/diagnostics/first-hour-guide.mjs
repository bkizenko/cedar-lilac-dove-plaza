// Run with a local game URL. Each invocation uses a new disposable browser context.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {checkedUrl} from '../browser-guard.mjs';
const url=checkedUrl(process.argv[2]);
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.setDefaultTimeout(30000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await page.addInitScript(()=>localStorage.setItem('hearthwild:graphics-quality','low'));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.locator('[data-start="new"]').press('Enter');
 await page.getByRole('button',{name:/Pine Strait/}).press('Enter');
 await page.locator('.hw-start-go:enabled').press('Enter',{timeout:90000});
 const guide=page.locator('[data-first-hour-goals]');
 await guide.waitFor({timeout:90000});
 const tray=page.getByRole('region',{name:'Build',exact:true});
 const placing=page.getByRole('status',{name:'Placing'});
 for(const [goal,name,key] of [['shelter','Hut','Enter'],['storehouse','Storehouse','Space']]){
  const row=guide.getByRole('button',{name:new RegExp('Build a '+goal)});
  await guide.getByRole('button',{name:/Hide the first steps/}).focus();
  for(let i=0;i<3;i++){
   await page.keyboard.press('Tab');
   if(await row.evaluate(el=>el===document.activeElement))break;
  }
  assert.ok(await row.evaluate(el=>el===document.activeElement),goal+' can be reached with Tab');
  await page.keyboard.press(key);
  const tile=tray.getByRole('button',{name,exact:true});
  await tile.waitFor();
  assert.ok(await tile.evaluate(el=>el===document.activeElement&&el.classList.contains('is-on')),name+' is highlighted and focused');
  assert.ok(await tile.locator('.hw-cost').innerText(),name+' cost is visible');
  assert.equal(await placing.count(),0);
  await tile.click({trial:true});
  await page.keyboard.press(key);
  await placing.waitFor();
  assert.equal(await placing.locator('.hw-place-main b').first().innerText(),name);
  await page.keyboard.press('Escape');
  await guide.waitFor();
  assert.equal(await placing.count(),0);
  console.log(goal,'→',name,key,'→ placement → Escape');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
