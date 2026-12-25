export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>page.evaluate(t=>console.error(t),'EV '+String(e).slice(0,280)));
 const set=(mine,theirs,town)=>ev(async([mine,theirs,town])=>{const e=window.__engine,g=e.game,s=g.state;if(!window.__foe)await e.dispatch({kind:'world-civs',strength:'Strong',count:3}).catch(()=>{});const t=s.tribes.find(t=>t&&t.id>0&&t.id!==3&&t.alive);window.__foe=t.id;const A=await import('/src/game/campaign/account.ts');
  const c=g.campOf(t.id),put=(x,z)=>{const b=g.makeBld('townhall',Math.round(x),Math.round(z),t.id);b.build=1;b.hp=b.maxHp;s.buildings.push(b);return b;};if(s.buildings.filter(b=>b.team===t.id&&b.type==='townhall').length<2){put(c.x+8,c.z+8);put(c.x+120,c.z);}s.time+=1;
  g.makeHostile(t.id);const w=A.openAccount(g,0,t.id);w.beaten=[theirs,mine];w.fallen=[theirs*4,mine*4];w.taken=[town>0?[1]:[],town<0?[1]:[]];s.paused=true;e.openPeace(t.id);},[mine,theirs,town]);
 await set(2,0,1);await page.waitForTimeout(2500);await shot('winning');await set(0,2,-1);await page.waitForTimeout(2500);await shot('losing');await ev(()=>window.__engine.closePeace());await page.waitForTimeout(1500);await shot('war-notice');
};
