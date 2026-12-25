export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.units?.length>0&&window.__engine.view,null,{timeout:280000});await page.waitForTimeout(6000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>console.error('EV '+String(e).slice(0,400))),wait=ms=>page.waitForTimeout(ms),say=s=>page.evaluate(s=>console.error('SAY '+s),s);await shot('page');
 await ev(()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];for(let e=c;e&&e!==document.body;e=e.parentElement)for(const s of e.parentElement.children)if(s!==e&&!s.contains(c))s.style.visibility='hidden';
  const e=window.__engine,g=e.game,v=e.view,s=g.state;s.paused=true;window.__cam=(x,z,d,p,y,fov)=>{v.look.set(x,g.height(x,z)+.9,z);v.dist=d;v.pitch=p;v.yaw=y;window.__fov??=v.camera.fov;v.camera.fov=fov??window.__fov;v.camera.updateProjectionMatrix();v.updateCamera(0);};});
 const battle=await ev(()=>location.search.includes('battle'));
 if(battle){
  const mid=()=>ev(()=>{const u=window.__engine.game.state.units.filter(u=>u.hp>0);const A=u.filter(q=>q.team===0),B=u.filter(q=>q.team!==0),m=L=>[L.reduce((n,p)=>n+p.x,0)/L.length,L.reduce((n,p)=>n+p.z,0)/L.length];return {a:m(A),b:m(B),n:u.length};});
  let m=await mid();await say(JSON.stringify(m));await ev(([m])=>window.__cam((m.a[0]+m.b[0])/2,(m.a[1]+m.b[1])/2,75,.55,.3),[m]);await wait(4000);await shot('field');
  await ev(([m])=>window.__cam(m.a[0],m.a[1],16,.22,.4,22),[m]);await wait(4000);await shot('line');
  await ev(()=>{const g=window.__engine.game,u=g.state.units,A=u.filter(q=>q.team===0),B=u.filter(q=>q.team!==0);for(const x of u){const t=(x.team===0?B:A).sort((p,q)=>Math.hypot(p.x-x.x,p.z-x.z)-Math.hypot(q.x-x.x,q.z-x.z))[0];x.order='attackmove';x.tx=t.x;x.tz=t.z;x.attackDestination={x:t.x,z:t.z};}});
  for(let k=0;k<9;k++){await ev(([k])=>{const g=window.__engine.game,s=g.state;s.paused=false;for(let i=0;i<(k<3?30:k===3?150:9);i++)g.step(1/30);s.paused=true;const near=s.units.filter(u=>u.hp>0&&u.target),u=near[0]??s.units[0];window.__f??=null;const f=k>=3?(window.__f??=[u.x,u.z]):[u.x,u.z];window.__cam(f[0],f[1],k<3?20:13,.28,.6,k<3?30:24);},[k]);await wait(2200);await shot('fight'+k);}
 }else{
  const c=await ev(()=>{const u=window.__engine.game.state.units.filter(u=>u.team===0);u.forEach((p,i)=>{p.x=u[0].x+(i%6)*1.9;p.z=u[0].z+(i/6|0)*2.2;p.facing=0;p.order='idle';p.vx=p.vz=0;p.garment??={item:['lightClothes','woolCoat','leatherClothes'][i%3],condition:.9};});return [u[0].x+4.7,u[0].z+1];});
  await ev(([c])=>window.__cam(c[0],c[1],14,.2,.1,20),[c]);await wait(4000);await shot('people');await ev(([c])=>window.__cam(c[0]-3,c[1],14,.08,.3,7),[c]);await wait(3000);await shot('faces');await ev(([c])=>window.__cam(c[0],c[1],58,.55,.3),[c]);await wait(3000);await shot('normal');
 }
 await say(await ev(()=>{const v=window.__engine.view;return JSON.stringify({set:v.people?.set,layer:v.people?.layer?.stats,calls:v.renderer.info.render.calls,tris:v.renderer.info.render.triangles});}));
};
