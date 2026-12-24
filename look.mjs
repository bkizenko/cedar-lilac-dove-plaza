export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(4000);
 await page.evaluate(async()=>{const e=window.__engine;for(const c of [{kind:'world-civs',strength:'Strong',count:3},{kind:'world-action',action:'supplies'},{kind:'world-age',age:3},{kind:'world-action',action:'weapons'},{kind:'set-auto-work',enabled:true}])await e.dispatch(c).catch(()=>{});for(let i=0;i<300;i++)e.game.step(.2);e.pushHud();});
 await page.waitForTimeout(6000);
 const wear=id=>page.evaluate(async id=>{const {listSkins}=await import('/src/scene/civSkin.ts');const e=window.__engine,s=listSkins().find(x=>x.id===id);const {ensureSkins}=await import('/src/game/skinState.ts');ensureSkins(e.game.state);e.game.state.skins.slots['0']=s;e.pushHud();},id).catch(e=>console.log('wear',String(e).slice(0,200)));
 for(const [n,id] of [['dark','civ:rusvolt'],['pale','civ:nilemark']]){await wear(id);await page.waitForTimeout(3000);await shot(n);
  await page.locator('.hw-dock-btn[aria-label="Village"]').click({force:true});await page.waitForTimeout(2500);await shot(n+'-village');await page.keyboard.press('Escape');await page.waitForTimeout(1500);
  await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(2500);await page.evaluate(()=>{const s=window.__engine.game.state;const u=s.units.find(u=>u.team===0);u.selected=true;window.__engine.pushHud();});await page.waitForTimeout(2000);await shot(n+'-1280');await page.evaluate(()=>{for(const u of window.__engine.game.state.units)u.selected=false;window.__engine.pushHud();});await page.setViewportSize({width:1440,height:900});await page.waitForTimeout(1500);}
 await page.evaluate(async()=>{(await import('/src/ui/uiTheme.tsx')).setHearthPalette('warm');});await page.waitForTimeout(2500);await shot('indie');
};
