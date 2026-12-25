export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.units?.length>0&&window.__engine.view,null,{timeout:280000});await page.waitForTimeout(6000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>console.error('EV '+String(e).slice(0,400))),wait=ms=>page.waitForTimeout(ms);
 await ev(()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];for(let e=c;e&&e!==document.body;e=e.parentElement)for(const s of e.parentElement.children)if(s!==e&&!s.contains(c))s.style.visibility='hidden';
  const e=window.__engine,g=e.game,s=g.state,v=e.view,m=s.units.filter(u=>u.team===0),o=m[0],X=o.x+14,Z=o.z+16;s.paused=true;const put=(u,i,j)=>{u.x=X+i*2.4;u.z=Z+j*2.6;u.y=g.height(u.x,u.z);u.facing=.4;u.vx=u.vz=0;u.order='idle';u.garment={item:'lightClothes',condition:.95};delete u.maturesAt;};
  m.slice(0,6).forEach((u,i)=>{put(u,i,0);u.farmTool='stoneHoe';});for(let i=0;i<6;i++){const u=g.spawnUnit(i%3===2?'archer':i%3?'swordsman':'spearman',X,Z,0);put(u,i,1);}for(let i=0;i<2;i++){const u=g.spawnUnit('leader',X,Z,0);put(u,i*3+1,2);}for(let i=0;i<4;i++){const u=g.spawnUnit('worker',X,Z,0);put(u,i,3);u.order='move';u.carry=8;u.carryType=['wood','food','stone','food'][i];}for(let i=0;i<4;i++){const u=g.spawnUnit('worker',X,Z,1);put(u,i,4);}
  for(const [n,d] of [['c',X+6]])0;window.__cam=(d,p,f)=>{v.look.set(X+6,g.height(X,Z)+.8,Z+5);v.dist=d;v.pitch=p;v.yaw=.5;window.__fov??=v.camera.fov;v.camera.fov=f??window.__fov;v.camera.updateProjectionMatrix();v.updateCamera(0);};});
 for(const [n,d,p,f] of [['usual58',58,.55],['near28',28,.5],['usual58-magnified',58,.55,14],['far90-magnified',90,.6,12]]){await ev(([d,p,f])=>window.__cam(d,p,f),[d,p,f??undefined]);await wait(3500);await shot(n);}
};
