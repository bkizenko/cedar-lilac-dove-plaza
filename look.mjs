export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.fieldOnly&&document.querySelector('.bs-start'),null,{timeout:280000});await page.waitForTimeout(3000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>'EV '+String(e).slice(0,300));
 const tap=async(sel,what)=>{const b=await page.locator(sel).first().boundingBox().catch(()=>null);if(!b){console.log('missing',what);return;}await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(500);};
 const say=t=>page.evaluate(t=>console.error(t),String(t).slice(0,290));
 const state=async n=>say(n+' '+await ev(()=>{const g=window.__engine.game,s=g.state,c={};for(const u of s.units){const k=u.team+' '+(u.rout?'RUN ':'')+u.order+' '+(u.workReason??'').slice(0,24);c[k]=(c[k]??0)+1;}return JSON.stringify({t:s.time|0,paused:s.paused,sel:g.selectedUnits().length,up:s.units.filter(u=>u.wallStand?.top).length,ladders:s.ladders?.list.length,climb:s.units.filter(u=>u.wallStand?.climb!==undefined).length,c,banner:s.banner});}));
 const wall=async team=>ev(team=>{const e=window.__engine,s=e.game.state,W=innerWidth,H=innerHeight;for(const b of s.buildings.filter(b=>b.team===team&&['palisade','stonewall'].includes(b.type)).sort((a,b)=>Math.abs(a.x-108)+Math.abs(a.z+4)*3-Math.abs(b.x-108)-Math.abs(b.z+4)*3)){const p=e.view.project(b.x,b.y+1,b.z);if(p&&p.x>80&&p.x<W-260&&p.y>90&&p.y<H-220&&document.elementFromPoint(p.x,p.y)===e.canvas)return{x:p.x,y:p.y,id:b.id,hit:e.view.pickEntity(p.x,p.y,e.game)?.type};}return null;},team);
 const on=sec=>ev(sec=>{const g=window.__engine.game;for(let i=0;i<sec*20;i++)g.step(.05);},sec);
 const zoom=async(x,z,d)=>{await ev(([x,z,d])=>{const v=window.__engine.view;v.look.x=x;v.look.z=z;v.dist=d;},[x,z,d]);await page.waitForTimeout(2500);};
 // STORM with real clicks: everybody, then their wall
 await tap('.bs-grounds button:nth-child(4)','storm');await tap('.bs-start','fight');await page.waitForTimeout(2500);await tap('.fb-troop:nth-child(1)','everyone');const f=await wall(1);await say('their wall '+JSON.stringify(f));if(f)await page.mouse.click(f.x,f.y);await page.waitForTimeout(2500);await state('storm-clicked');
 await on(16);await zoom(106,2,38);await shot('storm-ladders');await state('storm-ladders');await on(8);await page.waitForTimeout(2500);await shot('storm-climb');await state('storm-climb');
 // DEFEND
 await tap('.bs-bar button:nth-child(1)','choose');await tap('.bs-grounds button:nth-child(5)','defend');await tap('.bs-start','fight');await page.waitForTimeout(2500);await shot('defend-open');await on(10);await page.waitForTimeout(2000);await shot('defend-10s');await state('defend-10s');
 // RAID
 await tap('.bs-bar button:nth-child(1)','choose');await tap('.bs-grounds button:nth-child(6)','raid');await tap('.bs-start','fight');await page.waitForTimeout(2500);await shot('raid-open');await state('raid-open');await on(25);await page.waitForTimeout(2000);await shot('raid-25s');await state('raid-25s');
};
