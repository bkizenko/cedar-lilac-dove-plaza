export default async(page,shot)=>{
 const say=t=>page.evaluate(t=>console.error(t),String(t).slice(0,290));
 const on=()=>page.evaluate(()=>{window.__on?.();}),off=()=>page.evaluate(()=>{window.__off?.();});
 const wrap=()=>page.evaluate(()=>{const v=window.__engine.view.renderer;window.__r=v.render.bind(v);window.__off=()=>{v.render=()=>{};};window.__on=()=>{v.render=window.__r;};window.__off();});
 const play=async(max,tag)=>{let last='',seen=new Set(),still=0;const t0=Date.now();
  while(Date.now()-t0<max){
   const f=await page.evaluate(()=>{const c=document.querySelector('.ls1'),p=document.querySelector('.ls1-point');if(!c)return null;const r=p&&p.style.visibility!=='hidden'?p.getBoundingClientRect():null;const g=window.__engine.game;return{say:c.querySelector('p').textContent,pad:!!c.querySelector('.ls1-pad'),go:!!c.querySelector('.ls1-go'),r:r&&{x:r.x+r.width/2,y:r.y+r.height/2},t:Math.round(g.state.time),lesson:document.documentElement.dataset.lesson,wood:g.tribe(0).wood,food:Math.round(g.tribe(0).food)};});
   if(!f){await say(tag+' CARD GONE');break;}
   if(f.say!==last){last=f.say;still=0;await say(`${tag} [${f.lesson}] t=${f.t} "${f.say}" at ${f.r?Math.round(f.r.x)+','+Math.round(f.r.y):'-'} wood ${f.wood} food ${f.food}`);if(!seen.has(f.say)&&seen.size<22){seen.add(f.say);await on();await page.waitForTimeout(1800);await shot(tag+'-'+String(f.lesson));await off();}}
   if(f.pad)await page.locator('.ls1-pad button').nth(f.lesson.includes('look')?1:0).click({timeout:9000}).catch(()=>{});
   else if(f.go&&!(f.lesson==='winter'&&still<4)){await page.locator('.ls1-go').click({timeout:9000}).catch(()=>{});}
   else if(f.r&&!/Watch|Wait/.test(f.say)){await page.mouse.move(f.r.x,f.r.y);await page.waitForTimeout(150);await page.mouse.click(f.r.x,f.r.y);}
   still++;if(still===40)await say(tag+' STUCK '+f.say);if(still>60){await say('SKIPPED');await page.locator('.ls1 footer button').first().click().catch(()=>{});still=0;}
   await page.waitForTimeout(/Watch|Wait/.test(f.say)?2500:900);}
 };
 await page.goto('http://localhost:8080/?sandbox=battle');await page.waitForFunction(()=>window.__engine?.game?.state?.units?.length>20&&document.querySelector('.hw-battle-how'),null,{timeout:280000});await page.waitForTimeout(5000);await shot('battle-page');await wrap();
 await page.locator('.hw-battle-how').click({timeout:60000}).catch(e=>say('HOW '+e));await page.waitForTimeout(1500);await play(150000,'field');await on();await page.waitForTimeout(2500);await shot('field-after');
 await page.goto('http://localhost:8080/?start=1');await page.waitForFunction(()=>window.__engine?.game?.started&&!window.__engine.sceneBuilding&&document.querySelector('[data-start=tutorial]'),null,{timeout:280000});await page.waitForTimeout(4000);await shot('start');
 await page.locator('[data-start=tutorial]').evaluate(e=>e.click());
 await page.waitForFunction(()=>!document.querySelector('.hw-start')&&document.querySelector('.ls1'),null,{timeout:280000}).catch(e=>say('NOLESSON '+e));await page.waitForTimeout(3000);await wrap();await play(520000,'village');await on();await page.waitForTimeout(2500);await shot('village-after');
};
