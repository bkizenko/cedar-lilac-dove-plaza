export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.fieldOnly&&document.querySelector('.hw-battle-open'),null,{timeout:280000});await page.waitForTimeout(4000);
 const ev=(f,a)=>page.evaluate(f,a).catch(e=>page.evaluate(t=>console.error(t),'EV '+String(e).slice(0,280)));
 await page.click('.hw-battle-open');await page.waitForTimeout(500);await page.selectOption('.hw-battle-set label:has-text("Age") select','5');await page.waitForTimeout(2500);
 const more=async(side,name,n)=>{for(let i=0;i<n;i++){await page.click(`.hw-battle-set fieldset.${side} button[aria-label="More ${name}"]`);await page.waitForTimeout(900);}};
 await more('own','Field cannon',3);await more('own','Mortar',1);await more('foe','Field cannon',2);await page.waitForTimeout(1500);await shot('setup');
 await page.click('.hw-battle-open');await page.waitForTimeout(800);await shot('drawn-up');
 const look=(x,z,d,p,y)=>ev(([x,z,d,p,y])=>{const v=window.__engine.view,g=window.__engine.game;v.look.set(x,g.height(x,z)+.5,z);v.dist=d;v.pitch=p;if(y!==null)v.yaw=y;},[x,z,d,p,y??null]);
 const guns=()=>ev(()=>{const l=window.__engine.game.state.guns?.list??[];console.error(JSON.stringify(l.map(q=>[q.team,q.kind,q.crew.length,q.fired,q.phase,q.why,+q.load.toFixed(2),Math.round(q.x),Math.round(q.z)])));});
 const at=await page.evaluate(()=>{const q=window.__engine.game.state.guns.list.find(q=>q.team===0);return{x:q.x,z:q.z};});await guns();
 await look(at.x,at.z,17,.55);await page.waitForTimeout(1200);{const p=await page.evaluate(()=>{const e=window.__engine,q=e.game.state.guns.list.find(q=>q.team===0);const p=e.view.project(q.x,e.game.height(q.x,q.z)+.8,q.z);return{x:p.x,y:p.y};});await page.mouse.click(p.x,p.y);await page.waitForTimeout(900);await ev(()=>console.error('one click: '+window.__engine.game.selectedUnits().map(u=>u.type)));}await shot('crew-close');
 await ev(()=>{const e=window.__engine,g=e.game;for(const u of g.state.units)if(u.team===0&&u.gunId!==undefined)g.selectEntity(u,true);g.issueAssault();g.state.speed=1;});
 // stop the clock just after a shot, so that smoke and ball are in the picture
 const until=(n)=>page.waitForFunction(n=>{const g=window.__engine.game,l=g.state.guns.list,hit=l.some(q=>q.team===0&&q.kind==='cannon'&&q.fired>=n&&g.state.time-q.firedAt<.5);if(hit)g.state.paused=true;return hit;},n,{timeout:90000,polling:30}).catch(()=>{});
 await until(1);await page.waitForTimeout(300);await shot('fire');await look(at.x,at.z-34,58,.62);await page.waitForTimeout(700);await shot('ball-in-the-air');await guns();
 await ev(()=>{window.__engine.game.state.paused=false;});await until(3);await page.waitForTimeout(300);await shot('later');await guns();
};
