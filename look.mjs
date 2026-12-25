import {execSync,spawn} from 'node:child_process';
export default async(page,shot)=>{
 const o=execSync('npx vite build --minify false 2>&1 | tail -3; ls; ls dist .output 2>/dev/null | head -20',{encoding:'utf8',maxBuffer:1e8});spawn('npx',['vite','preview','--port','8099'],{stdio:'ignore'});await new Promise(r=>setTimeout(r,6000));
 await page.addInitScript(()=>{
  const R=window.__R={on:false,n:0,ms:0,by:{}};
  const name=f=>{const t=f.type;return typeof t==='function'?(t.displayName||t.name):t&&t.render?(t.render.displayName||t.render.name||'fwd'):t&&t.type?(t.type.displayName||t.type.name||'memo'):null;};
  const walk=(f)=>{let kids=0;for(let c=f.child;c;c=c.sibling)if(!f.alternate||f.child!==f.alternate.child)kids+=c.actualDuration||0;const n=name(f);if(n&&(f.flags&1)){const b=R.by[n]??=[0,0,0];b[0]++;b[1]+=f.actualDuration;b[2]+=Math.max(0,f.actualDuration-kids);}
   if(!f.alternate||f.child!==f.alternate.child)for(let c=f.child;c;c=c.sibling)walk(c);};
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,renderers:new Map(),inject(){return 1;},onScheduleFiberRoot(){},onCommitFiberUnmount(){},onPostCommitFiberRoot(){},onCommitFiberRoot(id,root){if(!R.on)return;R.n++;R.ms+=root.current.actualDuration||0;try{walk(root.current);}catch(e){R.err=String(e);}}};
 });
 await page.goto('http://localhost:8099/?quick=1',{waitUntil:'domcontentloaded'});await page.evaluate(t=>console.error('BUILD '+t.slice(-280)),o);
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
 const say=(t)=>page.evaluate(t=>console.error(t),t);
 await page.evaluate(async()=>{const e=window.__engine,g=()=>e.game;for(const c of [{kind:'world-civs',strength:'Strong',count:3},{kind:'world-action',action:'supplies'},{kind:'world-age',age:3},{kind:'set-auto-work',enabled:true}])await e.dispatch(c).catch(()=>{});const c=g().campOf(0);for(let i=0;i<110;i++){const u=g().spawnUnit('worker',c.x+(i%12)*1.5-9,c.z+Math.floor(i/12)*1.5+3,0);if(u)u.ageT=40000;}const t=g().tribe(0);t.food=5000;t.foodLots={provisions:5000};t.wood=500;t.stone=400;for(let i=0;i<20;i++)g().step(.2);e.pushHud();});
 await page.waitForTimeout(2000);
 const m=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
 const run=async(label,sec=12)=>{const a=await m(),t0=Date.now();await page.evaluate(()=>{Object.assign(window.__R,{on:true,n:0,ms:0,by:{}});window.__f=0;const f=()=>{window.__f++;if(window.__R.on)requestAnimationFrame(f);};requestAnimationFrame(f);let c=0;window.__mo=new MutationObserver(l=>{c+=l.length;window.__mut=c;});window.__mut=0;window.__mo.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});});
  await page.waitForTimeout(sec*1000);const r=await page.evaluate(()=>{window.__R.on=false;window.__mo.disconnect();return {n:__R.n,ms:__R.ms,mut:window.__mut,f:window.__f,err:__R.err,by:Object.entries(__R.by).sort((a,b)=>b[1][2]-a[1][2]).slice(0,40).map(([k,v])=>`${k} ${v[0]}x ${v[2].toFixed(0)}`)};});const b=await m(),s=(Date.now()-t0)/1000;
  await say(`PERF ${label} s=${s.toFixed(1)} fps=${(r.f/s).toFixed(1)} commits/s=${(r.n/s).toFixed(1)} react ms/s=${(r.ms/s).toFixed(1)} dom changes/s=${(r.mut/s).toFixed(0)} style ms/s=${((b.RecalcStyleDuration-a.RecalcStyleDuration)*1000/s).toFixed(1)} layout ms/s=${((b.LayoutDuration-a.LayoutDuration)*1000/s).toFixed(1)} script ms/s=${((b.ScriptDuration-a.ScriptDuration)*1000/s).toFixed(0)} ${r.err??''}`);
  for(let i=0;i<r.by.length;i+=8)await say(`  ${label} `+r.by.slice(i,i+8).join(' | '));};
 await page.waitForFunction(()=>{window.__k=(window.__k||0)+1;return window.__k>40;},null,{polling:"raf",timeout:120000}).catch(()=>{});const speed=n=>page.evaluate(n=>window.__engine.setSpeed(n),n);
 await speed(16);await page.waitForTimeout(4000);await run('16x');
 await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');await page.waitForTimeout(12000);const {profile:p}=await cdp.send('Profiler.stop');
 const m2=new Map(p.nodes.map(n=>[n.id,n])),par=new Map();for(const n of p.nodes)for(const c of n.children??[])par.set(c,n.id);const tot={},whole={};let inside=0;
 p.samples.forEach((id,k)=>{const dt=(p.timeDeltas[k]||0)/1000;const st=[];for(let x=id;x!==undefined;x=par.get(x)){const f=m2.get(x).callFrame;st.push([f.functionName||'anon',f.url.split('/').pop().split('?')[0],f.lineNumber]);}
  {const seen=new Set();for(const f of st){const n=f[0]+':'+f[2];if(!seen.has(n)){seen.add(n);whole[n]=(whole[n]||0)+dt;}}}const at=st.findIndex(f=>/^performWorkOnRoot|^flushSyncWork|^flushPassiveEffects/.test(f[0]));if(at<0)return;inside+=dt;const seen=new Set();for(const f of st.slice(0,at)){const n=f[0]+' '+f[1]+':'+f[2];if(!seen.has(n)&&true){seen.add(n);tot[n]=(tot[n]||0)+dt;}}});
 {const l=Object.entries(whole).sort((a,b)=>b[1]-a[1]).slice(0,72);for(let i=0;i<l.length;i+=6)await say('  ALL '+l.slice(i,i+6).map(([n,v])=>(v/12).toFixed(0)+' '+n).join(' | '));}await say('PROF react '+(inside/12).toFixed(1)+' ms/s');const l=Object.entries(tot).sort((a,b)=>b[1]-a[1]).slice(0,60);for(let i=0;i<l.length;i+=4)await say('  PROF '+l.slice(i,i+4).map(([n,v])=>(v/12).toFixed(1)+' '+n).join(' | '));
 await shot('perf');
};
