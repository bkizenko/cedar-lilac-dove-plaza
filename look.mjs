export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.fieldOnly&&document.querySelector('.bs-start'),null,{timeout:280000});await page.waitForTimeout(3000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>page.evaluate(t=>console.error(t),'EV '+String(e).slice(0,250)));
 const tap=async sel=>{const b=await page.locator(sel).first().boundingBox().catch(()=>null);if(!b)return;await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(500);};
 const on=sec=>ev(sec=>{const g=window.__engine.game;for(let i=0;i<sec*20;i++)g.step(.05);},sec);
 const at=async(d,pitch,yaw,back=0)=>{await ev(([d,p,w,b])=>{const e=window.__engine,v=e.view,q=e.game.state.guns.list.find(q=>q.team===0);v.look.set(q.x+Math.sin(q.facing)*b,e.game.height(q.x,q.z)+1,q.z+Math.cos(q.facing)*b);v.dist=d;v.pitch=p;v.yaw=w;},[d,pitch,yaw,back]);await page.waitForTimeout(3500);};
 await tap('.bs-seg button:nth-child(3)');await tap('.bs-grounds button:nth-child(1)');await tap('.bs-start');await page.waitForTimeout(3000);await on(1);
 await at(11,.42,.7);await shot('cannon');await at(24,.5,2.2,-9);await shot('cannon-team');
 await ev(()=>{const g=window.__engine.game,q=g.state.guns.list.find(q=>q.team===0);q.want={x:q.x-22,z:q.z-6,facing:q.facing};});await on(4);await at(20,.45,1.2,3);await shot('cannon-road');
 await on(26);await ev(()=>{const e=window.__engine,b=e.game.state.units.filter(u=>u.team!==0&&u.hp>0),x=b.reduce((s,u)=>s+u.x,0)/b.length,z=b.reduce((s,u)=>s+u.z,0)/b.length,v=e.view;v.look.set(x,e.game.height(x,z),z);v.dist=36;v.pitch=.7;});await page.waitForTimeout(3000);await shot('struck');
};
