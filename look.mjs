export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.buildings?.length,null,{timeout:240000});await page.waitForTimeout(5000);
 const set=(age,civics,floors)=>page.evaluate(([age,civics,floors])=>{const e=window.__engine,g=e.game,s=g.state;s.buildings.length=0;let n=0;s.age=g.tribe(0).age=age;
  const add=(t,x,z,fl)=>{let b;try{b=g.makeBld(t,x,z,0);}catch(err){console.error('no '+t+' '+err);return;}b.build=1;b.hp=b.maxHp;if(fl){b.storeys=fl;if(fl>3)b.faced=true;}s.buildings.push(b);};
  add('townhall',0,0);civics.forEach((t,i)=>{const a=i/civics.length*Math.PI*2+.3;add(t,Math.round(Math.cos(a)*18),Math.round(Math.sin(a)*17));});
  for(let r=0;r<12;r++)for(let c=0;c<14;c++){const x=(c-6.5)*7,z=(r-5.5)*8.2;if(Math.hypot(x,z)<27||Math.hypot(x,z)>58)continue;add('house',x,z,floors[(r*5+c*3)%floors.length]);n++;}
  g.state.age=g.tribe(0).age=age;s.walkDirty=true;return n;},[age,civics,floors]);
 const sel=async(l,v)=>{await page.locator(`select[aria-label="${l}"]`).selectOption(v).catch(()=>{});};
 const cam=(d,p,x=0,z=0)=>page.evaluate(([d,p,x,z])=>{const v=window.__engine.view;v.dist=d;v.pitch=p;v.look.x=x;v.look.z=z;},[d,p,x,z]);
 const cost=async l=>page.evaluate(l=>{const v=window.__engine.view,i=v.renderer?.info,s=v.carvedLayer?.stats?.();console.error(l+' '+JSON.stringify({scene:i?.render,mem:i?.memory,buildings:s}));},l);
 const towns=[['nilemark',4,['temple','market','guildHall','inn','warehouse','smithy','bellTower','monastery'],[1,2,2,3]],['brythen',4,['temple','market','guildHall','inn','titheBarn','smithy','bellTower','stables'],[1,2,2,3]],['aureline',5,['temple','market','guildHall','inn','warehouse','smithy','bellTower','monastery'],[1,2,3,2]],['skoldar',6,['cottonMill','ironworks','steelworks','colliery','machineShop','brickworks','workersHall','temple'],[2,3,3,4]],['nilemark',7,['powerStation','waterworks','refinery','radioStation','hospital','library','airfield','market'],[3,5,4,6]],['hanrei',10,['reactor','windFarm','solarField','dome','chipWorks','spaceport','growHouse','market'],[4,6,5,8]]];
 for(const [p,age,civ,fl] of towns){
  await sel('Age',String(Math.min(age,3)));await sel('People',p);await page.waitForTimeout(500);await set(age,civ,fl);await page.waitForTimeout(500);
  await page.evaluate(()=>{const e=window.__engine;e.game.isNight=()=>false;e.view.rebuild(e.game);});await cam(80,.8);await page.waitForTimeout(6000);await cost(p+age);await shot(p+age);
  await cam(30,.55,10,6);await page.waitForTimeout(4000);await shot(p+age+'-near');
  if(age===6||age===10){await page.evaluate(()=>{window.__engine.game.isNight=()=>true;});await cam(60,.7);await page.waitForTimeout(9000);await shot(p+age+'-night');}
 }
};
