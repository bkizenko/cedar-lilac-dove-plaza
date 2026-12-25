export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(4000);
 const notes=[],ev=(f,a)=>page.evaluate(f,a).catch(e=>{notes.push(String(e).slice(0,250));});
 await ev(()=>{window.__engine.view.renderer.render=()=>{};});
 const click=async(sel,ms=1500)=>{try{await page.locator(sel).first().click({timeout:12000,force:true});await page.waitForTimeout(ms);return true;}catch(e){notes.push(sel+' '+String(e).slice(0,80));return false;}},esc=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(700);};
 await click('.hw-dock-btn[aria-label="Village"]',2000);await shot('stores');await esc();await click('.hw-dock-btn[aria-label="Ages"]',2000);await shot('ages');await esc();
 const ids=await page.evaluate(async()=>{const e=window.__engine,g=e.game;for(const c of [{kind:'world-civs',strength:'Strong',count:3},{kind:'world-action',action:'supplies'},{kind:'world-age',age:3}])await e.dispatch(c).catch(()=>{});const c=g.campOf(0),t=g.tribe(0);t.wood=900;t.stone=900;const mk=(type,dx,dz)=>{for(let r=0;r<40;r++){const x=c.x+dx+Math.cos(r)*r*2,z=c.z+dz+Math.sin(r)*r*2;if(g.canPlace(type,x,z,0)){const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b.id;}}};const ids=[mk('house',26,10)];g.rebuildWalk();for(let i=0;i<20;i++)g.step(.2);e.pushHud();return ids;}).catch(e=>{notes.push(String(e).slice(0,250));return [];});
 const sel=id=>ev(id=>{const s=window.__engine.game.state;for(const u of s.units)u.selected=false;s.selBld=s.buildings.find(b=>b.id===id)??null;window.__engine.pushHud();},id);
 const wear=id=>ev(async id=>{const {listSkins}=await import('/src/scene/civSkin.ts');const e=window.__engine,s=listSkins().find(x=>x.id===id);const {ensureSkins}=await import('/src/game/skinState.ts');ensureSkins(e.game.state);e.game.state.skins.slots['0']=s;e.pushHud();},id);
 await sel(ids[0]);await wear('civ:nilemark');await page.waitForTimeout(2500);await click('[data-grow=taller]',2500);await shot('pale-growing');await sel(-1);
 // food warning
 await ev(()=>{const g=window.__engine.game,s=g.state,t=g.tribe(0),c=g.campOf(0);t.food=8;t.foodLots={provisions:8};(s.realm.reports??=[]).push({id:990001,at:s.time,severity:'alarm',cause:'food:outlook',text:'Food crisis: ready meals are nearly gone; people are eating raw scraps. Recent: 40 made, 90 eaten.',jump:{x:c.x,z:c.z}});window.__engine.pushHud();});
 for(let i=0;i<4;i++){await page.waitForTimeout(1200);await ev(async()=>{const g=window.__engine.game,m=await import('/src/ui/hearth/momentFeed.ts'),st=await import('/src/game/settlement.ts');console.error('FEED '+JSON.stringify([m.readMoments(g,false).map(x=>[x.id,x.kind]),st.reserveSeconds(g,0),g.state.time,(g.state.realm.reports||[]).slice(-3).map(r=>[r.id,r.at,r.severity,r.cause]),!!document.querySelector('.hw-moment'),!!document.querySelector('[class*=critical]')]).slice(0,500));});}
 await shot('pale-food');await wear('civ:rusvolt');await page.waitForTimeout(2000);await shot('dark-food');
 // raiders at the edge
 await ev(()=>{const g=window.__engine.game,c=g.campOf(0);for(let i=0;i<8;i++){const u=g.spawnUnit('raider',c.x+42+i,c.z+30,99);if(u)u.ageT=40000;}for(let i=0;i<10;i++)g.step(.2);window.__engine.pushHud();});await page.waitForTimeout(2500);await shot('dark-raid');
 await click('.hw-dock-btn[aria-label="Ages"]',2500);await shot('dark-ages');await page.evaluate(()=>{const e=document.querySelector('.hw-card.is-later');e?.scrollIntoView({block:'center'});});await page.waitForTimeout(800);await shot('dark-ages-later');await esc();
 console.error('NOTES '+notes.join(' || '));
};
