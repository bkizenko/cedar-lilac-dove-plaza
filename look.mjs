export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.buildings?.length,null,{timeout:240000});await page.waitForTimeout(4000);
 const cam=(d,p,x=0,z=0)=>page.evaluate(([d,p,x,z])=>{const v=window.__engine.view;v.dist=d;v.pitch=p;v.look.x=x;v.look.z=z;},[d,p,x,z]);
 const ready=async()=>{await page.waitForTimeout(3500);await page.waitForFunction(()=>window.__engine.view.warmth.pending===0,null,{timeout:120000,polling:1000}).catch(()=>console.log('still warming'));await page.waitForTimeout(2500);};
 const set=(fam,age,night,snow)=>page.evaluate(([fam,age,night,snow])=>{const e=window.__engine,g=e.game,s=g.state;s.buildings.length=0;s.age=g.tribe(0).age=age;g.isNight=()=>night;if(snow){const m=g.seasonMix.bind(g);g.seasonMix=(...a)=>({...m(...a),snow:.9});}
  const add=(t,x,z,fl)=>{let b;try{b=g.makeBld(t,x,z,0);}catch(err){console.error('no '+t+' '+err);return;}b.build=1;b.hp=b.maxHp;if(fl)b.storeys=fl;s.buildings.push(b);};
  for(let i=0;i<8;i++)add('house',(i-3.5)*8,26,2+i%3);add('dock',-34,27);add('dock',34,27);
  s.wonders=fam.map((f,i)=>({id:900+i,team:0,family:f,x:(i-(fam.length-1)/2)*38,z:-6,w:32,d:32,yaw:0,seed:77+i,progress:1,era:age,wealth:.7}));s.walkDirty=true;},[fam,age,night,snow]);
 const cost=l=>page.evaluate(l=>{const v=window.__engine.view;console.error(l+' '+JSON.stringify({wonders:v.wonderLayer?.stats?.(),buildings:v.carvedLayer?.stats?.()}));},l);
 for(const [n,fam,age,night,snow] of [['stone',['cathedral','greatBridge','guildHall'],5,false,false],['iron',['exhibitionHall','electricTower','greatDam'],7,false,false],['iron-night',['exhibitionHall','electricTower','greatDam'],7,true,false],['late-snow',['openArchive','longClock','starFort'],10,false,true]]){
  await set(fam,age,night,snow);await cam(88,.62,0,4);await ready();await cost(n);await shot(n);}
};
