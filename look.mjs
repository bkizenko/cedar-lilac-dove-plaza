export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.units?.length>0&&window.__engine.view?.biomeScene,null,{timeout:280000});await page.waitForTimeout(6000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>console.error('EV '+String(e).slice(0,400))),wait=ms=>page.waitForTimeout(ms),say=s=>page.evaluate(s=>console.error('SAY '+s),s);
 await ev(()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];for(let e=c;e&&e!==document.body;e=e.parentElement)for(const s of e.parentElement.children)if(s!==e&&!s.contains(c))s.style.visibility='hidden';
  const e=window.__engine,g=e.game,v=e.view,s=g.state;s.encounter=undefined;s.raidT=1e9;s.weather='clear';s.weatherT=1e5;g.vision.fill(2);while(g.isNight())s.time+=3;s.time+=12;s.paused=true;
  const u=s.units.find(u=>u.team===0),dens=(x,z,r)=>s.trees.filter(t=>t.amount>0&&Math.hypot(t.x-x,t.z-z)<r).length;let w={x:u.x,z:u.z,n:0};for(const t of s.trees)if(Math.hypot(t.x-u.x,t.z-u.z)<160){const n=dens(t.x,t.z,30);if(n>w.n)w={x:t.x,z:t.z,n};}window.__p=[{x:u.x,z:u.z},w];
  window.__cam=(i,d,p)=>{const o=window.__p[i];v.look.set(o.x,g.height(o.x,o.z)+.8,o.z);v.dist=d;v.pitch=p;v.yaw=.4;v.updateCamera(0);};
  window.__trees=(set)=>{const old=v.biomeScene,C=old.constructor;old.dispose();v.biomeScene=new C(v.scene,g,g.world.ecology,'painterly',set);v.biomeScene.sync(g,v.vegetationFocus(),v.quality,1,v.treeView(true));};});
 for(const [name,i,d,p] of [['village58',0,58,.55],['wood58',1,58,.55],['wood22',1,22,.3]]){const R={botanical:[],facet:[]};let info={};
  for(const set of ['botanical','facet','botanical','facet']){await ev(([set,i,d,p])=>{window.__cam(i,d,p);window.__trees(set);},[set,i,d,p]);await wait(5000);if(R[set].length<1)await shot(name+'-'+set);
   const r=await ev(()=>{const v=window.__engine.view,R=v.renderer,gl=R.getContext(),px=new Uint8Array(4),ts=[],ar=R.info.autoReset;for(let i=0;i<4;i++){const t=performance.now();R.render(v.scene,v.camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);ts.push(performance.now()-t);}R.info.autoReset=false;R.info.reset();R.render(v.scene,v.camera);const o={ms:ts.slice(1).map(Math.round),calls:R.info.render.calls,tris:R.info.render.triangles};R.info.autoReset=ar;return o;});if(r){R[set].push(...r.ms);info[set]=[r.calls,r.tris];}}
  const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];await say(name+' botanical '+med(R.botanical)+'ms '+info.botanical+' ['+R.botanical+'] facet '+med(R.facet)+'ms '+info.facet+' ['+R.facet+']');}
};
