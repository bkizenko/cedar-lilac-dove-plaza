// Run with a built play release in an isolated checkout, e.g.
// node verify.mjs .play/current ./screens
import {chromium} from 'playwright';
import {realpathSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [release,out]=process.argv.slice(2);
const root=realpathSync(release);
const {createPlayServer}=await import(pathToFileURL(join(process.cwd(),'scripts/play-server.mjs')));
const server=createPlayServer(root,(await import(pathToFileURL(join(root,'functions/__server.func/index.mjs')))).default);
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
mkdirSync(out,{recursive:true});
async function check(n){

 const browser=await chromium.launch({channel:'chrome',args:['--disable-sync','--disable-background-networking','--mute-audio','--enable-webgl-developer-extensions']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'}),errors=[],warnings=[];
  page.setDefaultTimeout(45000);
  page.on('requestfailed',r=>console.log('failed',r.resourceType(),new URL(r.url()).origin===origin?'local':'external'));
  page.on('pageerror',e=>errors.push(e.message.slice(0,150)));
  page.on('console',m=>{if(m.type()==='error')warnings.push(m.text().slice(0,165));});
  await page.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():r.request().method()==='GET'?r.continue():r.fulfill({status:204}));
  await page.goto(origin+'/?sandbox=battle',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__engine?.game.fieldOnly&&window.__engine.running&&document.querySelector('.hw-battle-open'));
  const check=async()=>page.evaluate(()=>{
    const e=window.__engine,g=e.game,v=e.view,box=e.canvas.getBoundingClientRect();
    const visible=g.state.units.filter(u=>{
      if(u.team!==0)return false;
      const p=v.project(u.x,u.y+.65,u.z);
      return document.elementFromPoint(p.x+box.left,p.y+box.top)===e.canvas;
    }).length;
    const battle=document.querySelector('.hw-battle-open'),r=battle.getBoundingClientRect();
    const overlap=Array.from(document.querySelectorAll('button')).filter(other=>{
      if(other===battle||other.contains(battle))return false;
      const q=other.getBoundingClientRect();
      return q.width>0&&q.height>0&&q.right>r.left&&q.left<r.right&&q.bottom>r.top&&q.top<r.bottom;
    }).map(b=>b.title||b.ariaLabel||b.innerText);
    return {visible,overlap,modal:!!document.querySelector('.hw-critical-back'),teams:[0,1].map(t=>g.state.units.filter(u=>u.team===t).length),errors:g.simulationErrors.length};
  });
  await page.waitForTimeout(1600);
  const initial=await check();console.log('opening',initial);
  await page.screenshot({path:join(out,'opening.jpg'),quality:85});
  assert.ok(initial.visible===48&&!initial.modal);assert.deepEqual(initial.overlap,[]);
  await page.locator('.hw-battle-open').click();
  for(const side of ['own','foe']){
   const inputs=page.locator('fieldset.'+side+' input[type=number]');
   const values=await inputs.evaluateAll(list=>list.map(i=>+i.value));
   for(const [old,count] of [[24,26],[14,14],[10,10]]){
    const i=values.indexOf(old);assert.ok(i>=0);
    if(old!==count*n/50)await inputs.nth(i).fill(String(count*n/50));
   }
  }
  await page.getByRole('button',{name:'Start again',exact:true}).click();
  if(await page.locator('.hw-battle-open').getAttribute('aria-expanded')==='true')await page.locator('.hw-battle-open').click();
  await page.mouse.move(640,350);await page.waitForTimeout(2500);
  const start=await check();console.log('deployed',start);
  await page.screenshot({path:join(out,'deployed.jpg'),quality:85});
  assert.deepEqual(start.teams,[n,n]);assert.ok(start.visible===n);assert.deepEqual(start.overlap,[]);assert.ok(!start.modal&&!start.errors);
  await page.getByRole('button',{name:'Attack',exact:true}).click({timeout:5000});
  await page.waitForFunction(()=>window.__engine.game.state.units.some(u=>u.hp<u.maxHp),null,{timeout:60000});
  const contact=await check();console.log('contact',contact);
  assert.ok(!contact.modal&&!contact.errors);
  await page.screenshot({path:join(out,'contact.jpg'),quality:85});
  assert.deepEqual(errors,[]);console.log('page errors',errors);
 }finally{await browser.close();}
}
try{await check(200);}finally{server.closeAllConnections();server.close();}
