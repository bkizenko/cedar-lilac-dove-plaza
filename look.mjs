import {writeFileSync} from 'node:fs';
export default async(page,shot)=>{
 const t0=Date.now(),notes=[],say=m=>console.log(Math.round((Date.now()-t0)/1000)+'s '+m);
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 const dump=async(name)=>{try{const h=await page.evaluate(()=>{const e=document.documentElement;for(const s of document.querySelectorAll('select'))for(const o of s.options)o.toggleAttribute('selected',o.selected);
   const c=document.body.cloneNode(true);c.querySelectorAll('script').forEach(x=>x.remove());return JSON.stringify({attrs:[...e.attributes].filter(a=>a.name!=='style').map(a=>[a.name,a.value]),style:'',body:c.outerHTML});});
   writeFileSync('out/dom-'+name+'.jpg',h);say(name);}catch(e){notes.push(name+' '+String(e).slice(0,200));}};
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>notes.push(String(e).slice(0,300)));
 await ev(async()=>{const e=window.__engine;const r=[];const d=async c=>{try{const x=await e.dispatch(c);r.push(c.kind+':'+x.accepted+' '+x.reason);}catch(q){r.push(c.kind+' ! '+q.message);}};
  await d({kind:'world-civs',strength:'Strong',count:3});await d({kind:'world-action',action:'supplies'});await d({kind:'world-age',age:3});await d({kind:'world-action',action:'weapons'});await d({kind:'set-auto-work',enabled:true});
  const g=e.game,s=g.state;s.observedSettlements??=[];
  for(const b of s.buildings)if(b.type==='townhall'&&b.team>0&&b.team!==3)s.observedSettlements.push({version:1,observer:0,owner:b.team,siteId:b.id,x:b.x,z:b.z,observedAt:s.time,witnessId:0,active:true});
  console.error(r.join(' | ')+' halls '+s.buildings.filter(b=>b.type==='townhall').map(b=>b.team).join()+' tribes '+s.tribes.map(t=>t.name).join());
  for(let i=0;i<150;i++)g.step(.2);e.pushHud();});
 await page.waitForTimeout(3000);await shot('hud');await ev(()=>{window.__engine.view.renderer.render=()=>{};});await dump('hud');
 writeFileSync('out/css.jpg',await page.evaluate(()=>[...document.styleSheets].map(s=>{try{const t=[...s.cssRules].map(r=>r.cssText).join('\n');return t.includes('data-hw-glass')||t.includes('.glass-medal')?'':t;}catch{return '';}}).join('\n')));
 const click=async(sel,ms=1200)=>{const l=page.locator(sel).first();if(!await l.count()){notes.push('none '+sel);return false;}try{await l.click({timeout:12000,force:true});}catch(e){notes.push('click '+sel);return false;}await page.waitForTimeout(ms);return true;};
 const esc=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(600);};
 await ev(()=>{const e=window.__engine,s=e.game.state;s.units.forEach(u=>u.selected=false);const us=s.units.filter(u=>u.team===0&&u.type==='worker').slice(0,3);us.forEach(u=>u.selected=true);console.error('arm '+us.map(u=>u.militia+':'+(u.weapon||'')).join());e.pushHud();});await page.waitForTimeout(1200);await dump('people');
 for(const t of await page.locator('.hw-ctx-tab').all()){await t.click({force:true}).catch(()=>{});await page.waitForTimeout(900);await dump('people-tab'+(await t.innerText().catch(()=>'x')).trim());}
 await ev(()=>{const e=window.__engine;e.game.state.units.forEach(u=>u.selected=false);e.game.state.selBld=e.game.state.buildings.find(b=>b.team===0)||null;e.pushHud();});await page.waitForTimeout(1000);await dump('building');
 await ev(()=>{const e=window.__engine;e.game.state.selBld=null;e.setPlacing('palisade');e.pushHud();});await page.waitForTimeout(1200);await dump('placing');await ev(()=>{window.__engine.setPlacing(null);window.__engine.pushHud();});
 if(await click('.hw-dock-btn[aria-label="Council"]')){await click('.hw-screen-tabs [role=tab]:has-text("Neighbours")');await dump('neighbours');await shot('neighbours');if(await click('[data-meet]',5000)){await dump('leader');await shot('leader');await esc();}await esc();await esc();}
 if(await click('.hw-dock-btn[aria-label="Village"]')){await click('.hw-screen-tabs [role=tab]:has-text("Trade")');await dump('trade');await click('.bt-directory button',1500);await dump('trade2');await click('.hw-screen-tabs [role=tab]:has-text("Work")');await dump('work');await esc();await esc();}
 await click('.hw-res-more');await dump('morestores');await click('[data-resource=wood] button');await dump('funnel');await esc();
 if(await click('[data-dock-entry=realm]')){await dump('realm');for(let i=0;i<9;i++){const l=page.locator('.hw-realm-menu .hw-dock-handle').nth(i);if(!await l.count())break;const w=(await l.innerText().catch(()=>''+i)).trim().split('\n')[0].toLowerCase().replace(/\W+/g,'-');await l.click({force:true}).catch(()=>{});await page.waitForTimeout(1000);await dump('r-'+w);if(!await page.locator('.hw-realm-menu .hw-dock-handle').count())await click('[data-dock-entry=realm]',700);}await esc();}
 await ev(()=>{const e=window.__engine,g=e.game,t=g.state.tribes[1];t.hostile=true;t.peaceOffer=undefined;g.banner&&g.banner('Raiders took 40 food and one person was killed',9);e.pushHud();});await page.waitForTimeout(3500);await dump('war');await shot('war');await esc();
 await ev(()=>{const g=window.__engine.game;for(const u of g.state.units)if(u.team===0){u.hunger=1;u.thirst=1;u.food=0;u.water=0;}window.__engine.pushHud();});await page.waitForTimeout(3000);await dump('need');await esc();
 await click('.hw-speed button[aria-label="Menu"]');await click('.hw-screen-tabs [role=tab]:has-text("Tools")');await dump('tools');await click('.hw-screen-tabs [role=tab]:has-text("Help")');await dump('help');await esc();
 console.error('NOTES '+notes.join(' || '));
};
