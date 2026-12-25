export default async(page,shot)=>{
 await page.addInitScript(()=>{
  const R=window.__R={on:false,n:0,ms:0,by:{}};
  const name=f=>{const t=f.type;return typeof t==='function'?(t.displayName||t.name):t&&t.render?(t.render.displayName||t.render.name||'fwd'):t&&t.type?(t.type.displayName||t.type.name||'memo'):null;};
  const walk=(f)=>{let kids=0;for(let c=f.child;c;c=c.sibling)if(!f.alternate||f.child!==f.alternate.child)kids+=c.actualDuration||0;const n=name(f);if(n&&(f.flags&1)){const b=R.by[n]??=[0,0,0];b[0]++;b[1]+=f.actualDuration;b[2]+=Math.max(0,f.actualDuration-kids);}
   if(!f.alternate||f.child!==f.alternate.child)for(let c=f.child;c;c=c.sibling)walk(c);};
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,renderers:new Map(),inject(){return 1;},onScheduleFiberRoot(){},onCommitFiberUnmount(){},onPostCommitFiberRoot(){},onCommitFiberRoot(id,root){if(!R.on)return;R.n++;R.ms+=root.current.actualDuration||0;try{walk(root.current);}catch(e){R.err=String(e);}}};
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
 const say=(t)=>page.evaluate(t=>console.error(t),t);
 await page.evaluate(async()=>{const e=window.__engine,g=()=>e.game;for(const c of [{kind:'world-civs',strength:'Strong',count:3},{kind:'world-action',action:'supplies'},{kind:'world-age',age:3},{kind:'set-auto-work',enabled:true}])await e.dispatch(c).catch(()=>{});const c=g().campOf(0);for(let i=0;i<110;i++){const u=g().spawnUnit('worker',c.x+(i%12)*1.5-9,c.z+Math.floor(i/12)*1.5+3,0);if(u)u.ageT=40000;}const t=g().tribe(0);t.food=5000;t.foodLots={provisions:5000};t.wood=500;t.stone=400;for(let i=0;i<20;i++)g().step(.2);e.pushHud();e.view.renderer.render=()=>{};});
 await page.waitForTimeout(2000);
 const m=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
 const run=async(label,sec=12)=>{const a=await m(),t0=Date.now();await page.evaluate(()=>{Object.assign(window.__R,{on:true,n:0,ms:0,by:{}});window.__f=0;const f=()=>{window.__f++;if(window.__R.on)requestAnimationFrame(f);};requestAnimationFrame(f);let c=0;window.__mo=new MutationObserver(l=>{c+=l.length;window.__mut=c;});window.__mut=0;window.__mo.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});});
  await page.waitForTimeout(sec*1000);const r=await page.evaluate(()=>{window.__R.on=false;window.__mo.disconnect();return {n:__R.n,ms:__R.ms,mut:window.__mut,f:window.__f,err:__R.err,by:Object.entries(__R.by).sort((a,b)=>b[1][2]-a[1][2]).slice(0,40).map(([k,v])=>`${k} ${v[0]}x ${v[2].toFixed(0)}`)};});const b=await m(),s=(Date.now()-t0)/1000;
  await say(`PERF ${label} s=${s.toFixed(1)} fps=${(r.f/s).toFixed(1)} commits/s=${(r.n/s).toFixed(1)} react ms/s=${(r.ms/s).toFixed(1)} dom changes/s=${(r.mut/s).toFixed(0)} style ms/s=${((b.RecalcStyleDuration-a.RecalcStyleDuration)*1000/s).toFixed(1)} layout ms/s=${((b.LayoutDuration-a.LayoutDuration)*1000/s).toFixed(1)} script ms/s=${((b.ScriptDuration-a.ScriptDuration)*1000/s).toFixed(0)} ${r.err??''}`);
  for(let i=0;i<r.by.length;i+=8)await say(`  ${label} `+r.by.slice(i,i+8).join(' | '));};
 await page.waitForFunction(()=>{window.__k=(window.__k||0)+1;return window.__k>40;},null,{polling:"raf",timeout:120000}).catch(()=>{});const speed=n=>page.evaluate(n=>window.__engine.setSpeed(n),n);
 await speed(1);await run('1x');await speed(16);await run('16x');
 await page.evaluate(()=>{const g=window.__engine.game,us=g.state.units.filter(u=>u.team===0).slice(0,20);for(const u of g.state.units)u.selected=false;for(const u of us)u.selected=true;window.__engine.pushHud();});await speed(1);await run('1x-selected');
 await page.evaluate(()=>{for(const u of window.__engine.game.state.units)u.selected=false;window.__engine.pushHud();window.__engine.setPaused(true);});await run('paused',8);await shot('perf');
};
