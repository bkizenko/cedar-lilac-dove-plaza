export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(4000);
 const notes=[],ev=(f,a)=>page.evaluate(f,a).catch(e=>{notes.push(String(e).slice(0,250));});
 await shot('first');
 await ev(()=>{window.__r=window.__engine.view.renderer.render.bind(window.__engine.view.renderer);window.__engine.view.renderer.render=()=>{};});
 const click=async(sel,ms=1500)=>{try{await page.locator(sel).first().click({timeout:12000,force:true});await page.waitForTimeout(ms);return true;}catch(e){notes.push(sel+' '+String(e).slice(0,80));return false;}},esc=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(700);};
 const dock=await page.locator('.hw-dock-btn').evaluateAll(l=>l.map(x=>x.getAttribute('aria-label')));notes.push('dock '+dock.join(','));
 for(const d of dock){if(await click(`.hw-dock-btn[aria-label="${d}"]`,2000))await shot('dock-'+String(d).toLowerCase().replace(/\W+/g,''));await esc();await esc();}
 // a house and a hut by the hall
 const house=await page.evaluate(async()=>{const e=window.__engine,g=e.game;for(const c of [{kind:'world-action',action:'supplies'},{kind:'world-age',age:2}])await e.dispatch(c).catch(()=>{});const c=g.campOf(0),t=g.tribe(0);t.wood=900;t.stone=900;const mk=(type,dx,dz)=>{for(let r=0;r<40;r++){const x=c.x+dx+Math.cos(r)*r*2,z=c.z+dz+Math.sin(r)*r*2;if(!g.canPlace||g.canPlace(type,x,z,0)){const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b.id;}}};const ids=[mk('house',26,10),mk('hut',-26,10),mk('watchtower',10,34)];g.rebuildWalk();for(let i=0;i<20;i++)g.step(.2);e.pushHud();return ids;}).catch(e=>{notes.push(String(e).slice(0,250));return [];});
 const sel=id=>ev(id=>{const s=window.__engine.game.state;for(const u of s.units)u.selected=false;s.selBld=s.buildings.find(b=>b.id===id)??null;window.__engine.pushHud();},id);
 for(const [i,n] of ['house','hut','tower'].entries()){await sel(house[i]);await page.waitForTimeout(1800);await shot('card-'+n);}
 await sel(house[0]);await page.waitForTimeout(1200);await click('[data-grow=taller]',2500);await shot('taller-pressed');
 await ev(id=>{const b=window.__engine.game.state.buildings.find(b=>b.id===id);console.error('GROW '+JSON.stringify({wish:b.growWish,ren:b.renovation,frame:b.frameJob}).slice(0,300));for(let i=0;i<500;i++)window.__engine.game.step(.2);window.__engine.pushHud();},house[0]);await page.waitForTimeout(1500);await shot('taller-later');
 await ev(id=>{const b=window.__engine.game.state.buildings.find(b=>b.id===id);console.error('GROWN '+JSON.stringify({ren:b.renovation,storeys:b.storeys,v:b.variant}).slice(0,300));},house[0]);
 await esc();
 // a food warning, and raiders at the edge of sight
 await ev(()=>{const g=window.__engine.game,s=g.state,t=g.tribe(0),c=g.campOf(0);t.food=20;t.foodLots={provisions:20};(s.realm.reports??=[]).push({id:990001,at:s.time,severity:'alarm',cause:'food:outlook',text:'Food crisis: ready meals are nearly gone; people are eating raw scraps. Recent: 40 made, 90 eaten.',jump:{x:c.x,z:c.z}});window.__engine.pushHud();});
 await page.waitForTimeout(3500);await shot('food-card');
 await click('.hw-moment .hw-moment-now ~ *',10).catch(()=>{});
 await click('[data-dock-entry=realm]',1500);await shot('realm-menu');
 if(await click('.hw-realm-menu .hw-dock-handle:has-text("Ages")',2500))await shot('ages');await esc();await esc();
 await page.setViewportSize({width:1280,height:720});await sel(house[1]);await page.waitForTimeout(2000);await shot('hut-1280');
 console.error('NOTES '+notes.join(' || '));
};
