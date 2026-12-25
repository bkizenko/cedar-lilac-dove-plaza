export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.buildings?.length,null,{timeout:240000});await page.waitForTimeout(6000);
 const cam=(d,p,y)=>page.evaluate(([d,p,y])=>{const v=window.__engine.view,g=window.__engine.game,h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall')||g.state.buildings.find(b=>b.team===0);v.dist=d;v.pitch=p;v.look.x=h.x;v.look.z=h.z;v.yaw=y;},[d,p,y]);
 const town=(age)=>page.evaluate(age=>{const e=window.__engine,g=e.game,s=g.state,h=s.buildings.find(b=>b.team===0&&b.type==='townhall')||s.buildings.find(b=>b.team===0);g.tribe(0).age=s.age=age;
  const T=['hut','house','house','hut','house','warehouse','workshop','potter','kiln','forge','hearth','well','oven','house','hut','market','temple','house','house','hut','stables','house','hut','house','dryrack','house'];let n=0;
  for(let r=11;r<46&&n<T.length;r+=5.5)for(let i=0;i<Math.round(r*.62)&&n<T.length;i++){const a=i/Math.round(r*.62)*6.283+r,x=Math.round((h.x+Math.cos(a)*r)/2)*2,z=Math.round((h.z+Math.sin(a)*r)/2)*2;let ok=false;try{ok=g.placementIssue(T[n],x,z,0)===null||!s.buildings.some(b=>Math.hypot(b.x-x,b.z-z)<7.5)&&g.height(x,z)>g.waterAt(x,z)+.4;}catch{}if(!ok)continue;const b=g.makeBld(T[n],x,z,0);b.build=1;b.hp=b.maxHp;s.buildings.push(b);n++;}
  s.walkDirty=true;e.view.rebuild(g);},age);
 await cam(60,.75,.4);await page.waitForTimeout(3000);await shot('start');
 await town(1);await cam(60,.75,.4);await page.waitForTimeout(12000);await shot('town');await cam(26,.5,.4);await page.waitForTimeout(6000);await shot('near');await cam(130,.85,.4);await page.waitForTimeout(6000);await shot('far');
 console.error(await page.evaluate(()=>{const r=window.__engine.view.renderer.info.render;return 'draws '+r.calls+' tris '+r.triangles;}));
 const season=(n)=>page.evaluate(n=>{const g=window.__engine.game;const Y=g.state.yearLength||null;window.__sn=n;try{Object.defineProperty(g,'season',{get:()=>n,configurable:true});}catch(e){return String(e);}return JSON.stringify([Y,typeof g.season]);},n);
 void season;
 for(const [n,t] of [['summer',.375],['autumn',.625],['winter',.92]]){await page.evaluate(t=>{const g=window.__engine.game,s=g.state;const L=s.yearLength??1800;s.time=Math.floor(s.time/L)*L+L*t+L;},t);await cam(60,.75,.4);await page.waitForTimeout(9000);await shot(n);}
};
