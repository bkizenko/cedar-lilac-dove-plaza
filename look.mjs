export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>console.error('EV '+String(e).slice(0,400))),wait=ms=>page.waitForTimeout(ms),say=s=>page.evaluate(s=>console.error('SAY '+s),s);
 await ev(()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];for(let e=c;e&&e!==document.body;e=e.parentElement)for(const s of e.parentElement.children)if(s!==e&&!s.contains(c))s.style.visibility='hidden';});
 await ev(()=>{const e=window.__engine,g=e.game,s=g.state;s.encounter=undefined;s.raidT=1e9;s.weather='clear';s.weatherT=1e5;g.vision.fill(2);
  const h=s.units.find(u=>u.team===0);let b=null;for(let r=6;r<90&&!b;r+=4)for(let k=0;k<16&&!b;k++){const x=h.x+Math.cos(k*.39)*r,z=h.z+Math.sin(k*.39)*r;let ok=true;for(let i=-10;i<=10&&ok;i+=5)for(let j=-6;j<=6&&ok;j+=4)if(g.height(x+i,z+j)<g.waterAt(x+i,z+j)+.4||Math.abs(g.height(x+i,z+j)-g.height(x,z))>1.4||s.trees.some(t=>t.hp>0&&Math.hypot(t.x-x-i,t.z-z-j)<3))ok=false;if(ok)b={x,z};}
  const W=window.__p=b??{x:h.x,z:h.z};window.__men=[];
  const add=(t,x,z,o={})=>{const i=window.__men.length,u=g.spawnUnit(t,x,z,0);delete u.maturesAt;u.order='idle';u.y=g.height(u.x,u.z);u.facing=0;const k=['lightClothes','leatherClothes','woolCoat','lightClothes','skinClothes'][i%5];u.garment={item:k,condition:.9};Object.assign(u,o);window.__men.push(u);return u;};window.__add=add;
  for(let i=0;i<15;i++)add(i<12?'worker':['spearman','archer','leader'][i-12],W.x-5+(i%5)*2.4,W.z-2+(i/5|0)*2.4);
  s.paused=true;const v=e.view;window.__cam=(x,z,d,p,y,fov)=>{v.look.set(x,g.height(x,z)+.9,z);v.dist=d;v.pitch=p;v.yaw=y;window.__fov??=v.camera.fov;v.camera.fov=fov??window.__fov;v.camera.updateProjectionMatrix();v.updateCamera(0);};
  // half past ten in the morning of the game's own day
  const dl=g.dayLength??g.state.dayLength??0;console.error('SAY clock '+dl+' '+s.time);while(g.isNight())s.time+=2;s.time+=14;});
 const p=await page.evaluate(()=>window.__p);
 await ev(([p])=>window.__cam(p.x,p.z,14,.2,0,20),[p]);await wait(5000);await shot('close');
 await ev(([p])=>window.__cam(p.x-3,p.z,14,.12,.35,8),[p]);await wait(3500);await shot('face');
 await ev(([p])=>window.__cam(p.x,p.z,58,.55,.3),[p]);await wait(3500);await shot('normal58');
 // work: real orders on a real tree and rock, a building site, a loaded walk
 await ev(()=>{const g=window.__engine.game,s=g.state,W=window.__p,m=window.__men;const near=(L,f)=>L.filter(f).sort((a,b)=>Math.hypot(a.x-W.x,a.z-W.z)-Math.hypot(b.x-W.x,b.z-W.z))[0];
  const t=near(s.trees,t=>t.hp>0),n=near(s.nodes??[],n=>n.kind==='stone'&&!(n.amount<=0));window.__t=t;window.__n=n;
  m[0].order='gather';m[0].node=t;m[1].order='gather';m[1].node=t;if(n){m[2].order='gather';m[2].node=n;}
  for(const [i,o] of [[0,t],[1,t],[2,n]])if(o){m[i].x=o.x+(i-1)*1.2+.6;m[i].z=o.z+1.6;m[i].y=g.height(m[i].x,m[i].z);}
  for(let i=3;i<9;i++){m[i].order='move';m[i].tx=W.x+30;m[i].tz=W.z+i;m[i].carry=8;m[i].carryType=['wood','food','stone'][i%3];}
  s.paused=false;for(let i=0;i<50;i++)g.step(1/30);s.paused=true;});
 for(const [who,name] of [[0,'chop'],[2,'quarry'],[4,'carry']])for(let k=0;k<4;k++){await ev(([w])=>{const g=window.__engine.game,u=window.__men[w];g.state.paused=false;for(let j=0;j<8;j++)g.step(1/30);g.state.paused=true;window.__cam(u.x,u.z,14,.25,u.facing+1.3,16);if(w<3)console.error('SAY '+u.order+' '+Math.hypot(u.vx,u.vz).toFixed(2)+' '+(u.node?Math.hypot(u.node.x-u.x,u.node.z-u.z).toFixed(2):'')+' '+u.workReason);},[who]);await wait(1300);await shot(name+k);}
 // a crowd: what it costs
 for(const n of [100,300]){const c=await ev(async([n])=>{const e=window.__engine,g=e.game,s=g.state,W=window.__p,v=e.view;s.paused=true;while(s.units.filter(u=>u.hp>0).length<n){const i=s.units.length,a=i*2.4,r=1.2*Math.sqrt(i);window.__add(i%6?'worker':'spearman',W.x+Math.cos(a)*r,W.z+Math.sin(a)*r,{facing:a,order:'move',vx:3,...(i%5?{}:{carry:8,carryType:'food'})});}
   window.__cam(W.x,W.z,58,.55,.3);await new Promise(r=>setTimeout(r,5000));const f=v.syncUnits.bind(v),ts=[];for(let i=0;i<40;i++){s.time+=1/60;for(const u of s.units)u.x+=u.vx/60;const t=performance.now();f(g);ts.push(performance.now()-t);}ts.sort((a,b)=>a-b);const L=v.people?.layer;return JSON.stringify({n,set:v.people?.set,syncMs:+ts[20].toFixed(2),info:{calls:v.renderer.info.render.calls,tris:v.renderer.info.render.triangles},layer:L?.stats??'gave up: old shapes'});},[n]);await say(c);await wait(3000);await shot('crowd'+n);}
};
