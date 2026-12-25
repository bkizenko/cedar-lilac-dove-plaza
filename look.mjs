export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.buildings?.length,null,{timeout:240000});await page.waitForTimeout(4000);
 const set=(age)=>page.evaluate(age=>{const e=window.__engine,g=e.game,s=g.state;s.buildings.length=0;let i=0;
  const add=(t,x,z)=>{const b=g.makeBld(t,x,z,0);b.build=1;b.hp=b.maxHp;s.buildings.push(b);i++;return b;};
  [['townhall',0,0],['hut',-14,4],['hut',-13,-8],['house',-22,-2],['house',13,4],['house',14,-7],['hut',22,0],['house',-4,-15],['warehouse',6,-15],['workshop',0,15],['potter',-9,14],['kiln',-15,14],['forge',10,14],['hearth',5,9],['well',-7,8],['oven',19,12],['dryrack',-22,10],['tanner',-23,-12],['market',24,-14],['temple',-13,-22],['watchtower',28,14],['smokehouse',28,4],['hut',4,-25],['house',14,-24],['hut',-4,24],['house',6,24],['stables',-30,18],['barracks',-32,2],['hut',-30,-16],['house',32,-6],['hut',36,6],['house',22,22],['hut',14,30],['house',-16,24]].forEach(a=>add(...a));
  if(age===1){const w=[.08,.35,.55,.7,.9];w.forEach((p,k)=>{const b=add(k%2?'house':'hut',-24+k*8,36);b.build=(p-.22)/.78;if(p<.1){b.build=0;b.plannedCost={wood:1};}});}
  g.state.age=g.tribe(0).age=age;s.walkDirty=true;},age);
 const sel=async(l,v)=>{await page.locator(`select[aria-label="${l}"]`).selectOption(v);};
 const cam=(d,p,x=0,z=0,y)=>page.evaluate(([d,p,x,z,y])=>{const v=window.__engine.view;v.dist=d;v.pitch=p;v.look.x=x;v.look.z=z;if(y!==null)v.yaw=y;},[d,p,x,z,y??null]);
 const info=async(k)=>console.error(k+' '+await page.evaluate(()=>{const v=window.__engine.view,r=v.renderer.info.render;return JSON.stringify({calls:r.calls,tris:r.triangles,b:v.carvedLayer?.stats()});}));
 for(const [p,age] of [['skoldar',0],['rusvolt',1],['tigrane',1],['nilemark',2],['mekhari',2],['aureline',3],['hanrei',3]]){
  await sel('Age',String(age));await sel('People',p);await page.waitForTimeout(400);await set(age);await page.waitForTimeout(400);
  await page.evaluate(()=>{const e=window.__engine;e.view.rebuild(e.game);});await cam(70,.75);await page.waitForTimeout(3500);await shot(p+age);await info(p+age);
  await cam(24,.45,-12,2);await page.waitForTimeout(3000);await shot(p+age+'-near');
  if(age===1){await cam(30,.6,-8,34);await page.waitForTimeout(3000);await shot(p+age+'-work');}
 }
 await page.evaluate(()=>{const g=window.__engine.game;g.isNight=()=>true;});await cam(40,.55);await page.waitForTimeout(3500);await shot('night');
 await cam(130,.8);await page.waitForTimeout(3000);await shot('far');
};
