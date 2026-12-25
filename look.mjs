export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.buildings?.length,null,{timeout:240000});await page.waitForTimeout(4000);
 const cam=(d,p,x=0,z=0)=>page.evaluate(([d,p,x,z])=>{const v=window.__engine.view;v.dist=d;v.pitch=p;v.look.x=x;v.look.z=z;},[d,p,x,z]);
 const ready=async()=>{await page.waitForTimeout(3000);await page.waitForFunction(()=>window.__engine.view.warmth.pending===0,null,{timeout:120000,polling:1000}).catch(()=>console.log('still warming'));await page.waitForTimeout(2500);};
 const cost=l=>page.evaluate(l=>{const v=window.__engine.view,s=v.carvedLayer?.stats?.();console.error(l+' '+JSON.stringify({buildings:s,cues:v.workCues?.stats}));},l);
 const town=(age,civics,floors,night)=>page.evaluate(([age,civics,floors,night])=>{const e=window.__engine,g=e.game,s=g.state;s.buildings.length=0;s.age=g.tribe(0).age=age;g.isNight=()=>night;
  const add=(t,x,z,fl)=>{let b;try{b=g.makeBld(t,x,z,0);}catch(err){console.error('no '+t+' '+err);return null;}b.build=1;b.hp=b.maxHp;if(fl){b.storeys=fl;if(fl>3)b.faced=true;}s.buildings.push(b);return b;};
  // front row: one house at every stage; second row: sound, shabby, half in ruins
  [.0,.06,.25,.45,.7,.9,1].forEach((p,i)=>{const b=add('house',(i-3)*8,10,floors[0]);if(b)b.build=p;});
  [1,1,.55,.55,.2,.2,.2].forEach((p,i)=>{const b=add('house',(i-3)*8,1,floors[1]);if(b)b.hp=b.maxHp*p;});
  civics.forEach((t,i)=>{const b=add(t,(i-(civics.length-1)/2)*14,-13);if(b)b.service={until:1e9};});
  const homes=[];for(let i=0;i<9;i++){const b=add('house',(i-4)*8,-27,floors[i%floors.length]);if(b)homes.push(b);}
  s.units.forEach((u,i)=>{u.shelterId=homes[i%homes.length].id;});s.walkDirty=true;},[age,civics,floors,night]);
 for(const [p,age,civ,fl] of [['brythen',6,['ironworks','cottonMill','steelworks','brickworks','colliery'],[3,3,2]],['hanrei',10,['reactor','powerStation','windFarm','refinery'],[4,3,5]]]){
  await page.locator('select[aria-label="People"]').selectOption(p,{timeout:60000}).catch(()=>console.log('no people'));await page.waitForTimeout(4000);await town(age,civ,fl,false);await cam(46,.75,0,2);await ready();await cost(p);await shot(p+'-work');
  await cam(26,.6,-8,9);await ready();await shot(p+'-stages-near');await cam(40,.6,0,-14);await ready();await shot(p+'-works');
  await town(age,civ,fl,true);await cam(48,.65,0,-14);await ready();await page.waitForTimeout(6000);await cost(p+' night');await shot(p+'-night');
 }
};
