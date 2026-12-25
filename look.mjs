export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.units?.length>0&&window.__engine.view,null,{timeout:280000});await page.waitForTimeout(6000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>console.error('EV '+String(e).slice(0,400))),wait=ms=>page.waitForTimeout(ms),say=s=>page.evaluate(s=>console.error('SAY '+s),s);
 await ev(()=>{const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];for(let e=c;e&&e!==document.body;e=e.parentElement)for(const s of e.parentElement.children)if(s!==e&&!s.contains(c))s.style.visibility='hidden';
  const e=window.__engine,g=e.game,s=g.state,v=e.view,m=s.units.filter(u=>u.team===0),o=m[0],X=window.__X=o.x+16,Z=window.__Z=o.z+16;s.paused=true;const L=window.__L=[];
  const put=(t,i,j,q={})=>{const u=g.spawnUnit(t,X,Z,0);delete u.maturesAt;u.x=X+i*4.2;u.z=Z+j*8;u.y=g.height(u.x,u.z);u.facing=1.2;u.garment={item:'lightClothes',condition:.95};u.order='move';u.vx=1.2*Math.sin(1.2);u.vz=1.2*Math.cos(1.2);Object.assign(u,q);L.push(u);return u;};
  const an=(species,id)=>({id,species,hp:40,maxHp:40,scale:species==='goat'?.95:species==='cattle'?1.27:1.18,adultScale:species==='goat'?.95:species==='cattle'?1.27:1.18});
  put('worker',0,0,{haulage:'cart',carry:30,carryType:'wood'});put('worker',2,0,{haulage:'sled',carry:20,carryType:'stone'});put('worker',4,0,{haulage:'pack',packAnimal:an('horse',910001),carry:20,carryType:'food'});put('worker',6,0,{haulage:'pack',packAnimal:an('cattle',910002),carry:12,carryType:'wood'});
  put('worker',0,1,{haulage:'pack',packAnimal:an('cattle',910003),draftCart:{version:1,id:7,identifiedAt:0,originalHolderId:1,originalTeam:0},carry:40,carryType:'food'});put('worker',3,1,{haulage:'pack',packAnimal:an('goat',910004),carry:6,carryType:'copper'});
  for(let i=0;i<4;i++)put('cavalry',i*1.1+4.5,1,{});
  window.__go=(n)=>{for(let k=0;k<n;k++){s.time+=1/30;for(const u of L){const d=(u.type==='cavalry'?6:1.3)/30;u.vx=Math.sin(u.facing)*d*30;u.vz=Math.cos(u.facing)*d*30;if(u.type!=='cavalry'||window.__ride){u.x+=Math.sin(u.facing)*d;u.z+=Math.cos(u.facing)*d;}u.y=g.height(u.x,u.z);}}};
  window.__cam=(x,z,d,p,y,f)=>{v.look.set(x,g.height(x,z)+.9,z);v.dist=d;v.pitch=p;v.yaw=y;window.__fov??=v.camera.fov;v.camera.fov=f??window.__fov;v.camera.updateProjectionMatrix();v.updateCamera(0);};});
 const go=async(x,z,d,p,y,f,n)=>{await ev(([x,z,d,p,y,f])=>window.__cam(window.__X+x,window.__Z+z,d,p,y,f??undefined),[x,z,d,p,y,f]);await wait(2500);for(let i=0;i<6;i++){await ev(()=>window.__go(4));await wait(250);}await shot(n);};
 await go(10,4,44,.5,.4,null,'all');await go(3,0,16,.25,.2,28,'carts');await go(19,0,16,.25,.2,28,'packs');await go(0,8,18,.25,.2,28,'oxcart');await go(24,8,15,.2,.2,28,'riders');await go(10,4,58,.55,.4,null,'usual58');
 await say(await ev(()=>{const v=window.__engine.view;return JSON.stringify({haul:v.haul?.crowd.stats,people:v.people?.layer?.stats,set:v.people?.set,calls:v.renderer.info.render.calls,tris:v.renderer.info.render.triangles});}));
};
