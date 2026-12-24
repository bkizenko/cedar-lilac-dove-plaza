export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>page.evaluate(t=>console.error(t),'EV '+String(e).slice(0,280)));
 await ev(async()=>{const e=window.__engine,g=e.game,s=g.state,S=await import('/src/game/siege/index.ts');s.paused=true;g.revealMap=true;g.vision?.fill(2);g.tribe(0).age=7;
  const c=g.campOf(0);let best=null;for(let r=30;r<170;r+=8)for(let a=0;a<6.28;a+=.35){const x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;let lo=1e9,hi=-1e9,ok=true;for(let i=-24;i<=24&&ok;i+=6)for(let j=-14;j<=14;j+=7){if(!g.walkable(x+i,z+j)){ok=false;break;}const h=g.height(x+i,z+j);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(ok&&(!best||hi-lo<best.q))best={x,z,q:hi-lo};}
  best??={x:c.x,z:c.z,q:-1};s.trees=s.trees.filter(t=>Math.hypot(t.x-best.x,t.z-best.z)>34);console.error('spot '+JSON.stringify(best));
  const K=S.DEVICE_KINDS;K.forEach((k,i)=>{const x=best.x-22+(i%8)*6.2,z=best.z-9+Math.floor(i/8)*13,id=S.placeEngine(g,0,k,{x,z});const d=s.siege.devices.find(d=>d.id===id);d.approach={x,z:z+20};});
  for(let i=0;i<8;i++){const b=g.makeBld('stonewall',Math.round((best.x-14+i*4)/4)*4,Math.round((best.z+20)/4)*4,0);b.build=1;b.hp=b.maxHp;if(i<3)b.banked=1;if(i===5)b.crossing='ramp';s.buildings.push(b);}s.walkDirty=true;g.rebuildWalk();
  for(const u of s.units.filter(u=>u.team===0).slice(0,6)){u.x=best.x+(u.id%5)*3-6;u.z=best.z-1;u.y=g.height(u.x,u.z);}
  e.focusMinimap(best.x,best.z);e.pushHud();window.__spot=best;});
 await page.waitForTimeout(5000);await shot('far');
 for(let i=0;i<4;i++){await page.mouse.move(700,430);await page.mouse.wheel(0,-500);await page.waitForTimeout(700);}await page.waitForTimeout(2500);await shot('near');
 await ev(()=>window.__engine.focusMinimap(window.__spot.x-14,window.__spot.z));await page.waitForTimeout(2500);await shot('left');await ev(()=>window.__engine.focusMinimap(window.__spot.x+16,window.__spot.z));await page.waitForTimeout(2500);await shot('right');
 await page.locator('[aria-label="Show riders and siege devices"]').first().click({force:true}).catch(()=>{});await page.waitForTimeout(1500);await shot('card');
};
