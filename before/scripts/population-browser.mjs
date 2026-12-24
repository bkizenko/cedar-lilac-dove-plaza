import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {populate} from './population-fixture.mjs';

const dir='.play/population-dec24/'+Date.now();
mkdirSync(dir,{recursive:true});
console.log(dir);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 const sizes=process.argv.slice(2).map(Number);
 for(const count of sizes.length?sizes:[100,200,400,800]){
  assert.ok([100,200,400,800].includes(count));
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/audio/**',r=>r.abort());
  await page.goto('http://127.0.0.1:8159/local-play.html?quick',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Pause',exact:true}).click({timeout:60000});
  await page.evaluate('('+populate.toString()+')(window.__engine.game,'+count+')');
  await page.evaluate(()=>{
    const e=window.__engine,g=e.game,v=e.view;
    if(e.workerHost)throw Error('Requires native simulation');
    v.rebuild(g);v.look.set(0,4,41);v.dist=104;v.pitch=.89;v.yaw=0;v.updateCamera(0);
    e.profile.simulationPhases.enabled=true;e.pushHud();
  });
  await page.waitForTimeout(1900);
  await page.evaluate(()=>{window.__engine.game.state.paused=false;});
  await page.waitForTimeout(2000);
  await page.evaluate(()=>window.__engine.profile.reset());
  await page.waitForTimeout(7000);
  const row=await page.evaluate(()=>{
    const e=window.__engine,g=e.game,v=e.view;
    const {drawn,scheduling,renderer,stages,simulationPhases}=e.profile.report();
    const gl=v.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const people=g.state.units.filter(u=>u.hp>0&&u.team===0),orders={};
    for(const u of people)orders[u.order]=(orders[u.order]||0)+1;
    return {count:people.length,orders,buildings:g.state.buildings.length,clock:g.state.time,
      quality:v.quality,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      drawn,scheduling,renderer,stages,phases:simulationPhases.phases,errors:g.simulationErrors};
  });
  writeFileSync(dir+'/'+count+'.json',JSON.stringify(row,null,2)+'\n');
  const {fps,p95Ms,simRate}=row.drawn;
  const round=x=>Math.round(x*100)/100;
  console.log(JSON.stringify({count,quality:row.quality,fps:round(fps),p95Ms:round(p95Ms),simRate:round(simRate),orders:row.orders,
    stages:Object.fromEntries(Object.entries(row.stages).map(([k,v])=>[k,round(v.meanMs)])),
    phases:row.phases.sort((a,b)=>b.meanMs-a.meanMs).slice(0,4).map(p=>[p.phase,round(p.meanMs)])}));
  await page.screenshot({path:dir+'/'+count+'.jpg',quality:85});
  assert.deepEqual(errors,[]);assert.deepEqual(row.errors,[]);
  assert.equal(row.count,count);
  assert.ok(row.drawn.simSeconds>0&&row.drawn.samples>0);
  await page.close();
 }
}finally{await browser.close();}
