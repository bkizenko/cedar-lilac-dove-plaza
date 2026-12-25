export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.buildings?.length,null,{timeout:240000});await page.waitForTimeout(4000);
 const cam=(d,p,x=0,z=0,yaw)=>page.evaluate(([d,p,x,z,yaw])=>{const v=window.__engine.view;v.dist=d;v.pitch=p;v.look.x=x;v.look.z=z;if(yaw!==undefined)v.yaw=yaw;},[d,p,x,z,yaw]);
 const ready=async()=>{await page.waitForTimeout(3500);await page.waitForFunction(()=>window.__engine.view.warmth.pending===0,null,{timeout:120000,polling:1000}).catch(()=>console.log('still warming'));await page.waitForTimeout(2500);};
 const cost=l=>page.evaluate(l=>{const v=window.__engine.view;console.error(l+' '+JSON.stringify({ways:v.ways?.stats,buildings:v.carvedLayer?.stats?.()}));},l);
 const town=(age,civics,night)=>page.evaluate(([age,civics,night])=>{const e=window.__engine,g=e.game,s=g.state;s.buildings.length=0;s.age=g.tribe(0).age=age;g.isNight=()=>night;s.ladderE=1;s.ladderF=1;s.ladderG=age>7?1:s.ladderG;s.forces??={version:1};
  const add=(t,x,z,fl)=>{let b;try{b=g.makeBld(t,x,z,0);}catch(err){console.error('no '+t+' '+err);return null;}b.build=1;b.hp=b.maxHp;if(fl){b.storeys=fl;if(fl>3)b.faced=true;}s.buildings.push(b);return b;};
  for(const x of [-27,-20,-13,-6,6,13,20,27])for(const z of [-8,8])add('house',x,z,2+Math.abs(x+z)%3);
  civics.forEach(([t,x,z])=>add(t,x,z));
  g.tribe(0).items={...(g.tribe(0).items||{}),dynamo:3,steamEngine:3,coal:50,copperWire:20,arcLamp:4,telegraphSet:2};
  const line=(ax,az,bx,bz)=>{const p=[];for(let i=0;i<=10;i++)p.push(ax+(bx-ax)*i/10,az+(bz-az)*i/10);return p;};
  s.routeWear={version:1,enabled:true,nextId:9,corridors:[[-45,0,45,0,false],[-45,19,45,24,true]].map(([a,b,c,d,rail],i)=>({id:i+1,ax:a,az:b,bx:c,bz:d,pts:line(a,b,c,d),len:Math.hypot(c-a,d-b),trips:60,count:20,last:s.time,byTeam:{0:60},surface:{team:0,progress:10,need:10,...(rail?{rail:{team:0,progress:85,need:100}}:{})}}))};
  for(const [kind,z,piers] of [['truss',38,[14]],['suspension',48,[]],['arch',58,[10,19]]]){const b=add('bridge',0,z);if(b)b.bridge={ax:-15,az:z,bx:15,bz:z,kind,piers};}
  s.walkDirty=true;},[age,civics,night]);
 const C6=[['machineShop',-38,10],['workersHall',38,10],['cottonMill',0,-24]],C7=[['powerStation',-40,-20],['machineShop',36,12],['telegraphOffice',0,-20],['townhall',-18,-24],['market',22,-22]];
 for(const [p,age,civ] of [['aureline',6,C6],['brythen',7,C7]]){
  await page.locator('select[aria-label="People"]').selectOption(p,{timeout:60000}).catch(()=>console.log('no people'));await page.waitForTimeout(4000);await town(age,civ,false);await cam(62,.7,0,4);await ready();await cost(p);await shot(p+'-ways');
  await cam(24,.55,8,18);await ready();await shot(p+'-rail-near');if(age===7){await cam(40,.5,0,48);await ready();await shot('bridges');await cam(40,.6,-20,-10);await ready();await shot('wires');}
  await town(age,civ,true);await cam(40,.6,0,2);await ready();await page.waitForTimeout(5000);await shot(p+'-night');}
};
