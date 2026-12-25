export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(3000);
 const ev=async(f,a)=>{try{const r=await page.evaluate(f,a);if(r!==undefined)await page.evaluate(x=>console.error('STATE '+x),String(r).slice(0,280));return r;}catch(e){await page.evaluate(x=>console.error('ERR '+x),String(e).slice(0,280)).catch(()=>{});}};
 await ev(async()=>{const S=await import('/src/ui/StartScreen.tsx'),O=await import('/src/game/startOptions.ts');const ok=await S.beginNewGame(window.__engine,'new',{...O.defaultStartOptions(),yearLength:1800},true);window.__engine.enterIsland();return 'begun '+ok;});await page.waitForTimeout(4000);
 await ev(async()=>{const e=window.__engine,g=e.game,s=g.state;const {applyEngineCommand:cmd}=await import('/src/game/engineDispatch.ts');s.wildlife=[];g.vision.fill(2);
  const c=g.campOf(0),put=(type,x,z)=>{const p=g.findOpenSpot(x,z,type,0)??{x,z};const b=g.makeBld(type,p.x,p.z,0);b.build=1;b.hp=b.maxHp;s.buildings.push(b);s.walkDirty=true;g.rebuildWalk();return b;};
  const cap=s.buildings.find(b=>b.type==='townhall'&&b.team===0)??put('townhall',c.x,c.z),far=[];for(let i=0;i<900&&far.length<2;i++){const a=i*2.4,r=190+i*.3,p=g.findOpenSpot(cap.x+Math.cos(a)*r,cap.z+Math.sin(a)*r,'townhall',0);if(p&&[cap,...far].every(o=>Math.hypot(p.x-o.x,p.z-o.z)>120)&&g.workBoard.connected(g,cap.x+4,cap.z+6,p.x,p.z))far.push(put('townhall',p.x,p.z));}
  s.settlements.capital=cap.id;for(const h of [cap,...far])for(let i=0;i<12;i++){const u=g.spawnUnit('worker',h.x-5+i%5*2,h.z+8+Math.floor(i/5)*2,0);u.homeHall=h.id;u.ageT=9000;u.order='idle';}
  Object.assign(g.tribe(0),{food:6000,foodLots:{provisions:6000},wood:300,stone:150});g.step(.1);const R=await import('/src/game/settlements/runtime.ts');R.adoptHalls(g,s.settlements);
  s.time+=30000;const [a,b]=far;const bond=(h,o)=>h.townBond={at:s.time,team:0,since:0,bread:0,out:0,gift:0,wrongs:0,sent:0,hp:h.hp,...o};
  bond(a,{out:260,wrongs:.22,wrong:'hunger'});if(b)bond(b,{bread:300});for(const h of s.settlements.halls){h.reviewedAt=undefined;for(let i=0;i<2;i++){s.time+=1;R.reviewHall(g,h);}}s.paused=true;e.pushHud();
  return JSON.stringify(s.settlements.halls.map(h=>[h.allegiance,h.stage,h.terms.map(t=>t.id+t.value).join(' ')]));});
 await page.evaluate(()=>{window.__engine.view.renderer.render=()=>{};});const click=async(sel,ms=1500)=>{try{await page.locator(sel).first().waitFor({state:'attached',timeout:60000});await page.locator(sel).first().evaluate(b=>b.click());await page.waitForTimeout(ms);return true;}catch{await page.evaluate(x=>console.error('MISS '+x),sel).catch(()=>{});return false;}};
 await click('[data-dock-entry=realm]',2500);await click('button[title^="Halls, taxes"]',4000);
 await page.addStyleTag({content:'.hw-dock-panel,.hw-dock-panelslot,.hw-hdock{max-height:820px!important}.hw-dock-panel>div{max-height:760px!important}'});await page.waitForTimeout(1200);await shot('halls');
 await ev(()=>{document.querySelectorAll('.hw-hl-head')[1]?.click();});await page.waitForTimeout(1500);await page.locator('.hw-hl-causes').first().scrollIntoViewIfNeeded({timeout:5000}).catch(()=>{});await shot('town');
 await ev(async()=>{const e=window.__engine,s=e.game.state,h=s.settlements.halls[0],b=s.buildings.find(x=>x.id===h.hall),R=await import('/src/game/settlements/runtime.ts');b.townBond.wrongs=1.3;b.townBond.out=900;for(let i=0;i<4;i++){s.time+=130;b.townBond.at=s.time;b.townBond.wrongs=1.3;R.reviewHall(e.game,h);}e.pushHud();return h.stage+' '+h.allegiance;});
 await page.waitForTimeout(4000);await shot('claim');
};
