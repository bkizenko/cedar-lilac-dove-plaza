export default async(page,shot)=>{
 const say=t=>page.evaluate(t=>console.error(t),String(t).slice(0,290)),click=async(sel,ms=1200)=>{const l=page.locator(sel).first();try{await l.waitFor({state:'visible',timeout:200000});await l.evaluate(e=>e.click());await page.waitForTimeout(ms);return true;}catch(e){await say('MISS '+sel);return false;}};
 await page.goto('http://localhost:8080/?start=1');await page.waitForSelector('.hw-start-choices',{timeout:280000});await page.waitForFunction(()=>window.__engine?.game?.started&&!window.__engine.sceneBuilding,null,{timeout:280000}).catch(()=>{});await page.waitForTimeout(6000);await shot('landing');
 await click('[data-start=new]',2000);await shot('options');await click('.hw-start-go',3000);
 await page.waitForFunction(()=>!document.querySelector('.hw-start')&&window.__engine?.game?.started&&!window.__engine.sceneBuilding&&document.querySelector('.hw'),null,{timeout:280000});await page.waitForTimeout(9000);await shot('arrive');
 await page.evaluate(()=>{const v=window.__engine.view.renderer;window.__r=v.render.bind(v);window.__off=()=>{v.render=()=>{};};window.__on=()=>{v.render=window.__r;};window.__off();});
 const pic=async n=>{await page.evaluate(()=>window.__on());await page.waitForTimeout(2500);await shot(n);await page.evaluate(()=>window.__off());};
 const st=async l=>say(l+' '+await page.evaluate(()=>{const g=window.__engine.game,s=g.state,us=s.units.filter(u=>u.team===0&&u.hp>0),t=g.tribe(0),o={};for(const u of us)o[u.order]=(o[u.order]||0)+1;return JSON.stringify({t:Math.round(s.time),people:us.length,orders:o,food:Math.round(t.food),wood:t.wood,stone:t.stone,auto:s.autoWorkEnabled,b:s.buildings.filter(b=>b.team===0&&b.hp>0).map(b=>b.type+(b.build>=1?'':'?')).join(),steps:[...document.querySelectorAll('.hw-goals li,.hw-goals button')].map(e=>e.textContent).slice(0,6),placing:s.placing});}));
 const run=async sec=>{const t0=await page.evaluate(()=>window.__engine.game.state.time);await page.evaluate(()=>window.__engine.setSpeed(8));await page.waitForFunction(x=>window.__engine.game.state.time>=x||window.__engine.game.state.paused,t0+sec,{timeout:2000000}).catch(()=>say('SLOW'));await page.evaluate(()=>window.__engine.setSpeed(1));};
 await st('START');
 // a newcomer presses the first steps, one after the other
 const step=async(word,n)=>{const ok=await page.evaluate(w=>{const b=[...document.querySelectorAll('.hw-goals button')].find(b=>new RegExp(w,'i').test(b.textContent));b?.click();return b?.textContent??null;},word);await page.waitForTimeout(1500);await say('STEP '+word+' -> '+ok);await pic(n);};
 await step('Gather','gather');await page.keyboard.press('Escape');await page.waitForTimeout(600);await st('GATHER');
 await step('shelter','shelter');
 const tile=await page.evaluate(()=>{const e=document.activeElement;return e?.className+' '+e?.textContent;});await say('FOCUS '+tile);
 await click('.hw-tile[aria-label*="Hut"], .hw-tile.is-on',1500);await pic('placing');await st('PLACE');
 const p=await page.evaluate(()=>{const e=window.__engine,g=e.game,c=g.campOf(0);for(let r=6;r<40;r+=3)for(let a=0;a<6.3;a+=.5){const x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(!g.placementIssue(g.state.placing||'hut',x,z,0)){const q=e.view.project(x,g.height(x,z),z);if(!q.behind&&q.x>420&&q.x<1040&&q.y>200&&q.y<680)return{x:q.x,y:q.y};}}return null;});await say('SPOT '+JSON.stringify(p));
 if(p){await page.mouse.move(p.x,p.y);await page.waitForTimeout(800);await pic('ghost');await page.mouse.click(p.x,p.y);await page.waitForTimeout(1200);}await st('PLACED');
 await step('hearth','hearth');const h=await page.evaluate(()=>window.__engine.game.state.placing);await say('AFTER HUT placing '+h);await page.keyboard.press('Escape');await page.waitForTimeout(500);await page.keyboard.press('Escape');
 await run(60);await pic('one-minute');await st('60');
 await run(90);await pic('two-and-half');await st('150');
 await click('.hw-dock-btn[aria-label="Ages"]',2500);await pic('ages');await page.keyboard.press('Escape');
 await run(150);await pic('five');await st('300');
 await page.evaluate(()=>{const e=window.__engine,u=e.game.state.units.find(u=>u.team===0&&u.hp>0);e.game.clearSelect();u.selected=true;e.pushHud();});await page.waitForTimeout(1500);await pic('person');await page.keyboard.press('Escape');
 await run(300);await pic('ten');await st('600');
};
