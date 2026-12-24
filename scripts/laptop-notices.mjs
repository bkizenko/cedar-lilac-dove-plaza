// Run against the disposable bundle and generated village from docs/playtests/laptop24-dec24.
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {createPlayServer} from './play-server.mjs';

const dir='.play/laptop24',input=readFileSync('.play/kilo24/late52.json','utf8');
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});
try{
 {
  const label='verified';
  const root=resolve(dir);
  const html=readFileSync(root+'/static/index.html','utf8');
  const server=createPlayServer(root,{fetch:async()=>new Response(html,{headers:{'content-type':'text/html'}})});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  try{
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180));});
   assert.equal((await (await page.request.get(base+'/__hearthwild_health')).json()).release,basename(root));
   await page.route('**/__hearthwild_live_report',route=>route.fulfill({status:204}));
   await page.addInitScript(data=>{
    if(sessionStorage.getItem('initialized'))return;
    sessionStorage.setItem('initialized','1');localStorage.setItem('dawn-of-empire-v17',data);
   },input);
   const button=name=>page.getByRole('button',{name,exact:true});
   const read=()=>page.evaluate(()=>{
    const g=window.__engine.game,s=g.state;
    return {auto:s.autoWorkEnabled,time:s.time,speed:s.speed,paused:s.paused,pop:g.popNow(),walls:s.buildings.filter(b=>b.team===0&&['gate','palisade','stonewall'].includes(b.type)).length,clearing:s.units.filter(u=>u.sitePreparationId!==undefined).length,errors:g.simulationErrors};
   });
   page.setDefaultTimeout(60000);
   await page.goto(base+'/?start=1',{waitUntil:'domcontentloaded'});
   await page.locator('[data-start=continue]').click();
   await page.locator('.hw-start').waitFor({state:'detached'});
   if(!(await read()).paused)await button('Pause').click();
   const start=await read();
   console.log(label,'initial',JSON.stringify(start));
   assert.equal(start.pop,1000);
   await page.mouse.move(430,350);
   await page.evaluate(()=>document.activeElement?.blur());
   await page.waitForTimeout(700);
   const fast=button('Sixteen times speed');
   await fast.click();
   const closeWarning=async()=>{
    const dismiss=page.locator('.hw-critical-dismiss');
    for(let i=0;i<5 && await dismiss.isVisible();i++){
     await dismiss.click();await page.waitForTimeout(350);
    }
   };
   await page.waitForTimeout(500);
   await closeWarning();
   if((await read()).paused)await fast.click();
   await fast.hover();
   await page.waitForTimeout(300);
   const color=()=>page.evaluate(()=>[...document.querySelectorAll('.hw-speed-set .hw-btn.is-on')].map(b=>{
    const s=getComputedStyle(b);return [b.getAttribute('aria-label'),s.color,s.backgroundColor,s.borderColor,s.backgroundImage,b.matches(':hover')];
   }));
   const checkSelected=async name=>{
    const selected=await color();
    console.log('hover',JSON.stringify(selected));
    const row=selected.find(([label])=>label===name);
    assert.ok(row && row[5],name+' should be selected and hovered');
    const luminance=rgb=>{
     assert.match(rgb,/^rgb\(/,'expected solid colour');
     const [r,g,b]=rgb.match(/\d+/g).map(n=>Number(n)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
     return 0.2126*r+0.7152*g+0.0722*b;
    };
    const [low,high]=[luminance(row[1]),luminance(row[2])].sort((a,b)=>a-b);
    assert.equal(row[4],'none');
    assert.ok((high+0.05)/(low+0.05)>=4.5,'clock contrast');
   };
   await checkSelected('Sixteen times speed');
   await page.screenshot({path:dir+'/'+label+'Speed.jpg',quality:88});
   await button('Pause').click();
   await page.waitForTimeout(450);
   await closeWarning();
   await button('Resume').hover();
   await checkSelected('Resume');
   await page.mouse.move(420,300);
   await page.evaluate(()=>{const e=window.__engine;e.game.banner('Well finished — built by Droukond, Vekek and 2 others',100);e.pushHud();});
   await page.waitForTimeout(480);
   const boxes=()=>page.evaluate(()=>{
    const q=document.querySelector('.hw-prio');
    const items={};
    for(const e of document.querySelectorAll('.hw-prio,.hw-prio .hw-fold-bar,.hw-prio .hw-fold-group,.hw-prio .hw-chiprow,.hw-prio .hw-note,.hw-prio .hw-note-x,.hw-prio .hw-note-main b,.hw-mapdock,.hw-clock-row')){
     const r=e.getBoundingClientRect();
     const name=e.getAttribute('data-fold')||e.className||e.tagName;
     items[name]=[r.left,r.top,r.width,r.height,r.bottom,e.scrollHeight].map(Math.round);
    }
    return {room:q.closest('.hw').style.getPropertyValue('--hw-alert-room'),scroll:q.scrollTop,items};
   });
   const warning=page.locator('[data-note="raiders"]');
   if(await warning.isVisible()){
    console.log('raid',JSON.stringify(await boxes()));
    await warning.getByRole('button',{name:'Dismiss'}).click();
    await page.waitForTimeout(350);
   }
   const card=page.locator('[data-note^="banner:Well"]');
   for(const [width,height] of [[1280,720],[1366,768],[1440,900],[1024,768]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(350);
    if(width===1024){
     await card.scrollIntoViewIfNeeded();await page.waitForTimeout(350);
    }
    const towns=await page.locator('.hw-scope-step small').evaluate(el=>{
     const r=el.getBoundingClientRect(), box=el.closest('.hw-scope').getBoundingClientRect();
     const row=el.parentElement.getBoundingClientRect();
     return {text:el.textContent,readable:parseFloat(getComputedStyle(el).fontSize)>=16,
      inside:r.top>=box.top && r.bottom<=box.bottom && row.left>=box.left && row.right<=box.right
       && el.parentElement.scrollWidth<=el.parentElement.clientWidth+1};
    });
    console.log(width,towns,JSON.stringify(await boxes()));
    assert.deepEqual(towns,{text:'10 towns',readable:true,inside:true});
    const bounds=await card.evaluate(e=>{
     const stack=e.closest('.hw-prio').getBoundingClientRect();
     const main=e.querySelector('.hw-note-main b');
     const close=e.querySelector('.hw-note-x').getBoundingClientRect();
     const rect=e.getBoundingClientRect();
     const map=document.querySelector('.hw-mapdock').getBoundingClientRect();
     return {
      visible:rect.top>=stack.top && rect.bottom<=stack.bottom && stack.bottom<=map.top,
      readable:main.scrollHeight<=main.clientHeight+1 && main.scrollWidth<=main.clientWidth+1,
      target:close.width>=44 && close.height>=44 && close.right<=stack.right && close.bottom<=stack.bottom,
     };
    });
    assert.deepEqual(bounds,{visible:true,readable:true,target:true},String(width));
    if(width===1280)await page.screenshot({path:dir+'/'+label+'1280.jpg',quality:88});
   }
   await card.locator('.hw-note-x').click();
   await card.waitFor({state:'detached',timeout:3000});
   assert.deepEqual(errors,[]);assert.deepEqual((await read()).errors,[]);
  }finally{
   await page.close();
   server.closeAllConnections();server.close();
  }
 }
}finally{await browser.close();}
