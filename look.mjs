export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(6000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>console.log('EV '+String(e).slice(0,400)));
 await page.addStyleTag({content:'#root>*:not(canvas):not(:has(canvas)){}.hw-ctx,.hw-dock,[class*=hw-panel],.hw-context{visibility:hidden}'});
 const cam=(x,z,dist,pitch=.5,yaw=.3)=>ev(([x,z,d,p,y])=>{const e=window.__engine,v=e.view,g=e.game;g.vision.fill(2);v.look.set(x,g.height(x,z)+.8,z);v.dist=d;v.pitch=p;v.yaw=y;v.updateCamera(0);},[x,z,dist,pitch,yaw]);
 await ev(()=>{const e=window.__engine,g=e.game,s=g.state;s.encounter=undefined;s.raidT=1e9;s.weather='clear';s.weatherT=1e5;g.vision.fill(2);while(g.isNight())s.time+=3;
  const h=s.units.find(u=>u.team===0);let b=null;for(let r=6;r<70&&!b;r+=4)for(let k=0;k<16&&!b;k++){const x=h.x+Math.cos(k*.39)*r,z=h.z+Math.sin(k*.39)*r;let ok=true;for(let i=-10;i<=10&&ok;i+=5)for(let j=-6;j<=6&&ok;j+=4)if(g.height(x+i,z+j)<g.waterAt(x+i,z+j)+.4||Math.abs(g.height(x+i,z+j)-g.height(x,z))>1.4||s.trees.some(t=>t.hp>0&&Math.hypot(t.x-x-i,t.z-z-j)<3))ok=false;if(ok)b={x,z};}
  window.__p=b??{x:h.x,z:h.z};console.error('place '+JSON.stringify(window.__p)+' found '+!!b);
  const W=window.__p,kinds=['lightClothes','skinClothes','leatherClothes','hideCoat','woolCoat',null];window.__men=[];
  for(let i=0;i<24;i++){const t=i<18?'worker':['spearman','archer','swordsman','leader','spearman','archer'][i-18],u=g.spawnUnit(t,W.x-8+(i%8)*2.2,W.z-3+(i/8|0)*2.6,0);delete u.maturesAt;u.order='idle';u.y=g.height(u.x,u.z);u.facing=0;const k=kinds[i%6];if(k)u.garment={item:k,condition:.9};window.__men.push(u);}
  s.paused=true;});
 const p=await page.evaluate(()=>window.__p);const wait=ms=>page.waitForTimeout(ms);
 await cam(p.x,p.z,9,.25,0);await wait(5000);await shot('close');
 await cam(p.x,p.z,24,.5,.3);await wait(4000);await shot('near');
 await cam(p.x,p.z,58,.55,.3);await wait(4000);await shot('normal');
 // walking and at work: real orders
 await ev(()=>{const g=window.__engine.game,W=window.__p;window.__men.forEach((u,i)=>{u.order='move';u.tx=W.x+(i%2?14:-14);u.tz=W.z+(i%5)*2;u.vx=(i%2?4.5:-4.5);u.facing=i%2?1.57:-1.57;u.x=W.x+(i%2?-1:1)*(3-(i%6));if(i%3===0){u.carry=8;u.carryType=['food','wood','stone'][i%9/3|0];}});g.state.paused=false;});
 for(let i=0;i<4;i++){await cam(p.x,p.z,14,.3,.2);await wait(900);await shot('walk'+i);}
 // crowd cost
 const cost=await page.evaluate(async()=>{const e=window.__engine,g=e.game,s=g.state,W=window.__p,out=[];s.paused=true;const v=e.view;
  const add=n=>{while(s.units.filter(u=>u.hp>0).length<n){const i=s.units.length,a=i*2.4,r=1.1*Math.sqrt(i),u=g.spawnUnit(i%7===0?'spearman':'worker',W.x+Math.cos(a)*r,W.z+Math.sin(a)*r,i%3===2?1:0);delete u.maturesAt;u.y=g.height(u.x,u.z);u.order='move';u.vx=4;u.garment={item:['lightClothes','skinClothes','leatherClothes','hideCoat','woolCoat'][i%5],condition:.9};if(i%4===0){u.carry=8;u.carryType=['food','wood','stone'][i%3];}}};
  for(const n of [100,1000]){add(n);v.look.set(W.x,g.height(W.x,W.z),W.z);v.dist=58;v.pitch=.55;v.yaw=.3;v.updateCamera(0);await new Promise(r=>setTimeout(r,6000));
   const L=v.people.layer,f=v.syncUnits.bind(v);f(g);let t=performance.now();for(let i=0;i<30;i++){s.time+=1/60;for(const u of s.units)u.x+=u.vx/60;f(g);}t=(performance.now()-t)/30;out.push({n,syncMs:+t.toFixed(2),people:L.stats,mem:performance.memory?.usedJSHeapSize>>20});}
  return JSON.stringify(out);});
 await page.evaluate(s=>console.error('COST '+s),cost);await wait(5000);await shot('crowd');
};
