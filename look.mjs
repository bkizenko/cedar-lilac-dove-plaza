export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.fieldOnly&&document.querySelector('.hw-battle-quick'),null,{timeout:280000});await page.waitForTimeout(4000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>page.evaluate(t=>console.error(t),'EV '+String(e).slice(0,280)));
 const say=n=>ev(n=>{const e=window.__engine,g=e.game,s=g.state,c=(l)=>{const m={};for(const u of l){const k=(u.rout?'RUN ':u.withdraw?'BACK ':'')+u.order+' '+(u.workReason??'').slice(0,30);m[k]=(m[k]??0)+1;}return m;};console.error(n+' t'+s.time.toFixed(0)+' OURS '+JSON.stringify(c(s.units.filter(u=>u.team===0)))+' THEIRS '+JSON.stringify(c(s.units.filter(u=>u.team!==0)))+' banner '+s.banner+' bld '+s.buildings.filter(b=>b.hp>0).length+' burn '+(s.fires?.burning?.length??0)+' sel '+g.selectedUnits().length+' '+[...document.querySelectorAll('[role=alertdialog],.hw-townwar')].map(d=>d.textContent.slice(0,160)).join('|'));},n);
 const button=async t=>{await page.locator('.hw-battle-quick button',{hasText:t}).click({timeout:20000}).catch(e=>console.log(t,String(e).slice(0,100)));await page.waitForTimeout(3500);};
 // RAID ON US: watch, then press Attack once
 await button('Raid on us');await shot('raid-start');await say('raid-start');await page.waitForTimeout(12000);await shot('raid-12s');await say('raid-12s');await page.waitForTimeout(16000);await shot('raid-28s');await say('raid-28s');await page.waitForTimeout(25000);await shot('raid-53s');await say('raid-53s');
 // STORM: click the hall
 await button('Storm a town');await shot('storm-start');await say('storm-start');
 const at=await page.evaluate(()=>{const e=window.__engine,h=e.game.state.buildings.find(b=>b.type==='townhall');const p=e.view.project(h.x,h.y+3,h.z);return{x:p.x,y:p.y};});await say('hall at '+JSON.stringify(at));
 await page.mouse.click(at.x,at.y,{button:'right'});await page.waitForTimeout(1500);await shot('storm-clicked-hall');await say('storm-clicked');
 const pick=page.locator('.hw-townwar-choices button').first();if(await pick.count()){await pick.click();await page.waitForTimeout(800);}
 for(const n of [12,14,20,25]){await page.waitForTimeout(n*1000);await shot('storm-'+n);await say('storm+'+n);}
};
