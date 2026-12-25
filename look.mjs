export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(3000);
 const notes=[],ev=(f,a)=>page.evaluate(f,a).catch(e=>{notes.push(String(e).slice(0,300));});
 await ev(async()=>{const e=window.__engine,g=e.game,s=()=>e.game.state;for(const c of [{kind:'world-civs',strength:'Strong',count:3},{kind:'world-action',action:'supplies'},{kind:'world-age',age:3}])await e.dispatch(c).catch(()=>{});
  s().observedSettlements??=[];const home=s().buildings.find(b=>b.team===0)??g.campOf(0),c=g.campOf(0);
  for(const b of s().buildings)if(b.type==='townhall'&&b.team>0&&b.team!==3)s().observedSettlements.push({version:1,observer:0,owner:b.team,siteId:b.id,x:b.x,z:b.z,observedAt:s().time,witnessId:0,active:true});
  for(let i=0;i<18;i++){const u=g.spawnUnit('worker',c.x+(i%6)*1.5-4,c.z+Math.floor(i/6)*1.5+3,0);u.ageT=40000;}
  const us=g.tribe(0);us.wood=900;us.stone=0;us.copper=0;us.iron=0;us.food=3000;us.foodLots={provisions:3000};
  for(const t of s().tribes)if(t.id>3){t.hostile=false;t.trust=.8;t.stone=900;t.copper=600;t.iron=400;t.wood=4;t.food=60;t.foodLots={provisions:60};}
  for(let i=0;i<50;i++)g.step(.2);e.pushHud();
  const {bestOffers}=await import('/src/game/commerce/offers.ts');console.error('OFFERS '+JSON.stringify(bestOffers(e.game,0,3).map(o=>[o.partnerName,o.carrier,o.give,o.get,o.carriers])).slice(0,280));});
 await ev(()=>{window.__engine.view.renderer.render=()=>{};});
 const click=async(sel,ms=1500)=>{try{await page.locator(sel).first().click({timeout:15000,force:true});await page.waitForTimeout(ms);return true;}catch(e){notes.push(sel+' '+String(e).slice(0,200));return false;}},esc=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(700);};
 await click('.hw-dock-btn[aria-label="Village"]');await ev(()=>{const l=[...document.querySelectorAll('[role=tab]')];console.error('TABS '+l.map(x=>x.textContent+'|'+x.closest('[class*=tabs]')?.className).join(';').slice(0,250));const t0=performance.now();l.find(x=>/Trade/.test(x.textContent))?.click();console.error('CLICKMS '+(performance.now()-t0));});await page.waitForTimeout(6000);await click('.hw-screen-tabs [role=tab]:has-text("Trade")',3000);await shot('deals');await click('.qd-deal',3500);await shot('taken');
 await ev(()=>{const o=window.__engine.game.state.tradeNeeds?.offers??[];console.error('AFTER '+JSON.stringify(o.map(x=>[x.from,x.to,x.phase,x.give.kind,x.give.amount,x.get.kind,x.get.amount,x.carriers?.length,x.reason])).slice(0,280));});
 await esc();await esc();

 await esc();await esc();
 await ev(()=>{const g=window.__engine.game,c=g.campOf(0);for(let i=0;i<8;i++){const u=g.spawnUnit('spearman',c.x+30+i*1.5,c.z+22,3);if(u)u.ageT=40000;}g.state.tribes.find(t=>t.id===3)&&(g.state.tribes.find(t=>t.id===3).hostile=true);for(let i=0;i<5;i++)g.step(.2);window.__engine.pushHud();console.error('PINS '+document.querySelectorAll('.hw-pin').length+' raiders '+g.state.units.filter(u=>u.team===3).length);});
 await page.waitForTimeout(3000);await shot('raid');
 await ev(async()=>{(await import('/src/ui/uiTheme.tsx')).setHearthPalette('warm');});await page.waitForTimeout(2500);await shot('indie');await click('.hw-dock-btn[aria-label="Ages"]',2500);await shot('indie-ages');
 await page.evaluate(n=>console.error('NOTES '+n),notes.join(' || '));
};
