import {writeFileSync} from 'node:fs';
export default async(page,shot)=>{
 const t0=Date.now(),say=m=>console.log(Math.round((Date.now()-t0)/1000)+'s '+m),notes=[];
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});say('hud');
 await page.waitForTimeout(6000);
 const css=async()=>page.evaluate(()=>[...document.styleSheets].map(s=>{try{return [...s.cssRules].map(r=>r.cssText).join('\n');}catch{return '';}}).join('\n'));
 const dump=async(name)=>{try{const h=await page.evaluate(()=>{const e=document.documentElement;for(const s of document.querySelectorAll('select'))for(const o of s.options)o.toggleAttribute('selected',o.selected);for(const c of document.querySelectorAll('canvas')){c.setAttribute('data-w',c.getBoundingClientRect().width);}
   const c=document.body.cloneNode(true);c.querySelectorAll('script').forEach(x=>x.remove());return JSON.stringify({attrs:[...e.attributes].filter(a=>a.name!=='style').map(a=>[a.name,a.value]),style:e.getAttribute('style')||'',body:c.outerHTML});});
   writeFileSync('out/dom-'+name+'.jpg',h);say('dump '+name);}catch(e){notes.push(name+' '+String(e).slice(0,200));}};
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>notes.push(String(e).slice(0,300)));
 await ev(async()=>{const e=window.__engine;const r=[];
  const d=async c=>{try{const x=await e.dispatch(c);r.push(c.kind+':'+x.accepted+' '+x.reason);}catch(q){r.push(c.kind+' ! '+q.message);}};
  await d({kind:'world-civs',strength:'Average',count:3});await d({kind:'world-action',action:'supplies'});await d({kind:'world-age',age:3});await d({kind:'world-action',action:'weapons'});
  e.pushHud();console.error(r.join(' | '));});
 await page.waitForTimeout(8000);
 await ev(()=>{const g=window.__engine.game;for(let i=0;i<60;i++)g.step(.2);window.__engine.pushHud();});
 await page.waitForTimeout(6000);await shot('hud');
 await ev(()=>{const e=window.__engine,v=e.view,r=v.renderer||v.gl||v.three;console.error('view keys '+Object.keys(v).slice(0,60).join(','));if(r?.render)r.render=()=>{};});
 writeFileSync('out/css.jpg',await css());
 await page.addStyleTag({content:'.hw{visibility:hidden}'}).then(async s=>{await shot('land');await s.evaluate(n=>n.remove());});
 await dump('hud');
 const click=async(sel,ms=900)=>{const l=page.locator(sel).first();if(!await l.count()){notes.push('none '+sel);return false;}try{await l.click({timeout:15000,force:true});}catch(e){notes.push('click '+sel+' '+String(e).slice(0,100));return false;}await page.waitForTimeout(ms);return true;};
 const esc=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(500);};
 // selections
 for(const [n,f] of [['person',()=>{const e=window.__engine,s=e.game.state,u=s.units.find(u=>u.team===0&&u.age!==undefined?u.age>16:u.team===0);s.selected=[u.id];for(const x of s.units)x.selected=x===u;e.pushHud();return JSON.stringify(Object.keys(s).filter(k=>/sel/i.test(k)));}]]){const r=await ev(f);console.error(n+' '+r);await page.waitForTimeout(1500);await dump(n);}
 await ev(()=>{const e=window.__engine,s=e.game.state,h=s.buildings.find(b=>b.team===0&&b.type==='hall')||s.buildings.find(b=>b.team===0);s.selected=[];s.selBld=h;e.pushHud();});await page.waitForTimeout(1500);await dump('hall');
 await ev(()=>{const e=window.__engine;e.game.state.selBld=null;e.pushHud();});
 for(const t of ['Build']){if(await click('.hw-dock-btn[aria-label="Build"]',1500)){await dump('build');await click('.hw-tray [role=tab][aria-label="Defense"]');await dump('defense');await esc();}}
 for(const [label,name] of [['Village','village'],['Ages','ages'],['Council','council'],['Wonders','wonders']]){
  if(!await click(`.hw-dock-btn[aria-label="${label}"]`,1800))continue;await dump(name);if(name==='village'||name==='council')await shot(name);
  const n=await page.locator('.hw-screen-tabs [role=tab]').count();
  for(let i=0;i<n;i++){const l=page.locator('.hw-screen-tabs [role=tab]').nth(i),w=(await l.innerText()).trim().split('\n')[0].toLowerCase();await l.click({force:true,timeout:15000}).catch(()=>{});await page.waitForTimeout(1200);await dump(name+'-'+w);}
  if(name==='council'){await page.locator('.hw-screen-tabs [role=tab]',{hasText:'Neighbours'}).click({force:true,timeout:9000}).catch(()=>{});await page.waitForTimeout(900);if(await click('[data-meet]',2500)){await dump('leader');await shot('leader');await esc();}}
  await esc();}
 if(await click('[data-dock-entry=realm]',1200)){await dump('realm');const n=await page.locator('.hw-realm-menu .hw-dock-handle').count();for(let i=0;i<n;i++){const l=page.locator('.hw-realm-menu .hw-dock-handle').nth(i);if(!await l.count())break;const w=(await l.innerText().catch(()=>''+i)).trim().split('\n')[0].toLowerCase().replace(/\W+/g,'-');await l.click({force:true,timeout:9000}).catch(()=>{});await page.waitForTimeout(1200);await dump('realm-'+w);await click('[data-dock-entry=realm]',800);if(!await page.locator('.hw-realm-menu').isVisible().catch(()=>false))await click('[data-dock-entry=realm]',800);}await esc();}
 if(await click('.hw-speed button[aria-label="Menu"]',1500)){await dump('menu');await esc();}
 await page.locator('.hw-stability,[aria-label^="Stability"]').first().hover({timeout:5000,force:true}).catch(()=>notes.push('no stability'));await page.waitForTimeout(900);await dump('tip');
 for(const t of ['journeys','trader'])if(await click(`.hw-mapdock-tab[data-tab=${t}]`,1200))await dump(t);
 console.error('NOTES '+notes.join(' || '));
};
