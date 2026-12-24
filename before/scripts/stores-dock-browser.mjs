import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=process.argv[2]??'http://127.0.0.1:8126/?quick';
assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[],failures=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 const bar=page.locator('.hw-res:not(.hw-res-pop)');
 await page.locator('.hw-speed-set button').first().click({timeout:60000});
 await page.locator('.hw-paused').waitFor({state:'attached',timeout:8000});
 await page.evaluate(()=>document.fonts.ready);
 for(const [width,height] of [[1280,720],[1024,768],[1366,768],[1440,900],[1920,1080],[1101,720],[820,768],[1501,900],[390,844]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(450);
  const result=await bar.evaluate(n=>{
   const rect=e=>e.getBoundingClientRect();
   const names=[...n.querySelectorAll('li')].filter(e=>e.offsetWidth>0).map(e=>e.dataset.resource||'more');
   const missed=[...n.querySelectorAll('button')].filter(b=>b.offsetWidth>0).filter(b=>{
    const {x,y,width,height}=rect(b);
    return !b.contains(document.elementFromPoint(x+width/2,y+height/2));
   }).map(b=>b.ariaLabel);
   const boxes=[...document.querySelectorAll('.hw-res,.hw-time,.hw-speed,.hw-paused,.hw-goals,.hw-rail,.hw-flag,.hw-scope')].filter(e=>e.offsetWidth>0);
   const overlaps=[];
   for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1)){
    const p=rect(a),q=rect(b);
    if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>.5&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>.5)overlaps.push([a.className,b.className]);
   }
   return {names,missed,overlaps,room:n.clientWidth,needed:n.scrollWidth,speed:Math.round(rect(document.querySelector('.hw-speed')).left)};
  });
  console.log(width,JSON.stringify(result));
  if(result.missed.length||result.overlaps.length||result.needed>result.room+1||result.speed<0)failures.push(width);
  if(width<=1500){
   assert.deepEqual(result.names,['food','wood','people','more']);
   const more=bar.locator('.hw-res-more');
   await more.click({timeout:3500});
   const menu=page.locator('.hw-res-pop');
   await menu.waitFor({timeout:3000});
   const secondary=await menu.evaluate(n=>[...n.children].map(c=>c.dataset.resource));
   for(const id of ['water','stability','stone'])assert.ok(secondary.includes(id),id);
   if(width===1280){
    await menu.locator('[data-resource=water] button').click({timeout:4000});
    await menu.waitFor({state:'detached',timeout:3000});
    await page.locator('[aria-label="water production funnel"]').waitFor({timeout:4000});
    await page.getByLabel('Close production funnel').click({timeout:3000});
    await bar.locator('[data-resource=wood] button').click({timeout:4000});
    await page.locator('[aria-label="wood production funnel"]').waitFor({timeout:4000});
    await page.getByLabel('Close production funnel').click({timeout:3000});
   }else{
    await more.click({timeout:3000});
   }
  }else{
   assert.ok(!result.names.includes('more')&&result.names.includes('water')&&result.names.includes('stability'));
  }
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(failures,[],'clipped or overlapping controls');
}finally{await browser.close()}
