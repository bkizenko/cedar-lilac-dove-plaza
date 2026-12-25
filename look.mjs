/* The page as shipped, driven only by the mouse and the keyboard. The game is read, never told. */
export default async(page,shot)=>{
 const say=t=>page.evaluate(x=>console.error(x),String(t).slice(0,290)),fail=[];
 const read=f=>page.evaluate(f),W=ms=>page.waitForTimeout(ms);
 const check=async(name,ok,more='')=>{await say((ok?'OK   ':'FAIL ')+name+' '+more);if(!ok)fail.push(name);};
 const cam=()=>read(()=>{const v=window.__engine.view;return{x:v.look.x,z:v.look.z,yaw:v.yaw,pitch:v.pitch,dist:v.dist};});
 const at=(team,type,n=0)=>page.evaluate(([team,type,n])=>{const e=window.__engine,all=e.game.state.units.filter(u=>u.team===team&&u.type===type&&u.hp>0),l=all.filter(u=>{const p=e.view.project(u.x,u.y+.9,u.z);return document.elementFromPoint(p.x,p.y)===e.canvas;}),u=l[n]??l[0]??all[0];const p=e.view.project(u.x,u.y+.9,u.z);return{x:p.x,y:p.y,id:u.id};},[team,type,n]);
 const sel=()=>read(()=>{const l=window.__engine.game.selectedUnits();return{n:l.length,ids:l.map(u=>u.id),kinds:[...new Set(l.map(u=>u.type))]};});
 const orders=()=>read(()=>{const o={};for(const u of window.__engine.game.state.units){const k=u.team+(u.rout?'rout':u.withdraw?'back':u.order);o[k]=(o[k]||0)+1;}return JSON.stringify(o);});
 await page.waitForSelector('.hw-sel',{timeout:300000});await read(()=>window.__engine.setQuality('low'));await W(5000);await shot('open');
 await check('opens on a live field, his army picked',(await sel()).n===48&&!(await read(()=>window.__engine.game.state.paused)),JSON.stringify(await sel()).slice(0,60));
 const held=async(key,done,ms=30000)=>{await page.keyboard.down(key);const t=Date.now();while(Date.now()-t<ms){await W(500);if(done(await cam()))break;}await page.keyboard.up(key);await W(600);};
 const mid={x:760,y:330};let a=await cam();
 await page.mouse.move(mid.x,mid.y);await page.mouse.wheel(0,-400);await W(2500);let b=await cam();await check('wheel zooms',b.dist<a.dist-2,a.dist.toFixed(0)+' to '+b.dist.toFixed(0));
 await page.mouse.wheel(0,500);await W(2500);a=await cam();
 await held('KeyD',c=>Math.hypot(c.x-a.x,c.z-a.z)>2);b=await cam();await check('D moves the view',Math.hypot(b.x-a.x,b.z-a.z)>2,Math.hypot(b.x-a.x,b.z-a.z).toFixed(1)+' m');
 await held('KeyA',c=>Math.hypot(c.x-b.x,c.z-b.z)>2);a=await cam();
 await held('KeyE',c=>Math.abs(c.yaw-a.yaw)>.05);b=await cam();await check('E turns the view',Math.abs(b.yaw-a.yaw)>.05,(b.yaw-a.yaw).toFixed(2));
 a=await cam();await page.mouse.move(mid.x,mid.y);await page.mouse.down({button:'right'});for(let i=1;i<=6;i++){await page.mouse.move(mid.x+i*30,mid.y+i*8);await W(120);}await page.mouse.up({button:'right'});await W(1200);b=await cam();await check('right drag orbits',Math.abs(b.yaw-a.yaw)>.05,(b.yaw-a.yaw).toFixed(2)+' '+(b.pitch-a.pitch).toFixed(2));await shot('orbited');
 const map=await page.locator('.world-minimap canvas').first().boundingBox();a=await cam();await page.mouse.click(map.x+map.width*.6,map.y+map.height*.4);await W(1500);b=await cam();await check('small map moves the view',Math.hypot(b.x-a.x,b.z-a.z)>8);
 await page.locator('.hw-battle-open').click();await W(800);await shot('setup');await page.locator('button',{hasText:'Start again'}).click();await W(4000);await page.locator('.hw-battle-open').click();await W(800);
 let u=await at(0,'spearman',3);await page.mouse.click(u.x,u.y);await W(900);let s=await sel();await check('click picks one',s.n===1,JSON.stringify([u,s]).slice(0,110));
 u=await at(0,'archer',4);await page.mouse.click(u.x,u.y);await W(60);await page.mouse.click(u.x,u.y);await W(900);s=await sel();await check('double click picks the kind',s.kinds.join()==='archer'&&s.n>4,JSON.stringify(s).slice(0,40));
 await read(()=>getSelection()?.removeAllRanges());const box=await read(()=>{const e=window.__engine,p=e.game.state.units.filter(u=>u.team===0).map(u=>e.view.project(u.x,u.y+.6,u.z));return{x0:Math.max(572,Math.min(...p.map(q=>q.x))-14),x1:Math.max(...p.map(q=>q.x))+14,y0:Math.min(...p.map(q=>q.y))-14,y1:Math.max(...p.map(q=>q.y))+14};});
 await page.mouse.move(box.x0,box.y0);await page.mouse.down();for(let i=1;i<=6;i++){await page.mouse.move(box.x0+(box.x1-box.x0)*i/6,box.y0+(box.y1-box.y0)*i/6);await W(100);}await shot('box');await page.mouse.up();await W(900);s=await sel();await check('a drag box picks them all',s.n===48,String(s.n)+' '+JSON.stringify(box).slice(0,90));
 await page.locator('.hw-form',{hasText:'Wedge'}).click();await W(1500);await check('formation button changes the ranks',(await read(()=>window.__engine.game.state.formations.filter(f=>f.team===0).map(f=>f.kind).join())).includes('wedge'));
 const ground={x:640,y:330},spot=await page.evaluate(p=>{const e=window.__engine,g=e.view.groundAt(p.x,p.y);return{x:g.x,z:g.z};},ground);
 await page.mouse.click(ground.x,ground.y,{button:'right'});await W(1200);const aim=await read(()=>{const l=window.__engine.game.state.units.filter(u=>u.team===0);return{x:l.reduce((n,u)=>n+u.tx,0)/l.length,z:l.reduce((n,u)=>n+u.tz,0)/l.length};});await check('right click on the ground sends them there',Math.hypot(aim.x-spot.x,aim.z-spot.z)<16,JSON.stringify([aim,spot]).slice(0,120));
 const until=async(f,ms=90000)=>{const t=Date.now();while(Date.now()-t<ms){if(await read(f))return true;await W(700);}return false;};
 await check('his move wakes the enemy',await until(()=>window.__engine.game.state.units.some(u=>u.team===1&&u.order==='attackmove')),await orders());await shot('moving');
 const runs=()=>read(()=>{const l=window.__engine.game.state.units.filter(u=>u.team===0&&u.hp>0),v=l.map(u=>Math.hypot(u.vx,u.vz)).sort((a,b)=>a-b);return v[v.length>>1];});
 await W(4000);const walk=await runs();await page.mouse.click(ground.x,ground.y,{button:'right'});await W(500);await page.mouse.click(ground.x,ground.y,{button:'right'});await W(4000);const fast=await runs();await check('told twice they run',fast>walk*1.25,walk.toFixed(1)+' to '+fast.toFixed(1)+' m/s '+await orders());await shot('running');
 const e=await at(1,'spearman',5);if(e.x>430&&e.x<1100&&e.y>170&&e.y<800){await page.mouse.click(e.x,e.y,{button:'right'});await W(1200);}else{await page.locator('.hw-order.is-attack').click();await W(1000);}
 await check('attack sends them at the enemy',await read(()=>window.__engine.game.state.units.filter(u=>u.team===0&&(u.assault||u.order==='attack')).length>30),await orders());
 await check('they meet',await until(()=>window.__engine.game.state.units.some(u=>u.hp<u.maxHp*.8),240000),await orders());await shot('fight');
 await page.locator('.hw-order',{hasText:/Fall back|Retreat/}).click();await W(1200);await check('fall back turns them round',await read(()=>window.__engine.game.state.units.filter(u=>u.team===0&&u.withdraw).length>15),await orders());await shot('back');
 await page.locator('.hw-battle-open').click();await W(800);await page.locator('button',{hasText:'Start again'}).click();await W(4000);await page.locator('.hw-battle-open').click();await W(800);
 await page.keyboard.press('KeyY');await W(4000);await check('Y goes to eye level',await read(()=>!!window.__engine.fighterView));await shot('eye');
 const p0=await read(()=>({...window.__engine.firstPerson.body}));await page.keyboard.down('KeyW');for(let i=0;i<50;i++){await W(700);const q=await read(()=>({...window.__engine.firstPerson.body}));if(Math.hypot(q.x-p0.x,q.z-p0.z)>.6)break;}await page.keyboard.up('KeyW');const p1=await read(()=>({...window.__engine.firstPerson.body}));await check('W walks him',Math.hypot(p1.x-p0.x,p1.z-p0.z)>.5,Math.hypot(p1.x-p0.x,p1.z-p0.z).toFixed(1)+' m');
 await page.keyboard.press('Digit3');await W(1500);await check('3 sends the company in',await read(()=>window.__engine.fighterView?.order==='charge'));
 await page.keyboard.down('KeyF');const struck=await until(()=>(window.__engine.fighterView?.swing??99)<8,25000);await page.keyboard.up('KeyF');await check('F strikes',struck);await shot('strike');
 await page.keyboard.press('KeyY');await W(3000);await check('Y comes back above',await read(()=>!window.__engine.firstPerson.active));await shot('above');
 await page.locator('.hw-order.is-attack').click();await W(800);await page.locator('button[aria-label="Eight times speed"]').click();await shot('last');
 for(let k=0;k<40;k++){if(await read(()=>/The field is|Nobody is left/.test(window.__engine.game.state.banner||'')))break;await W(8000);if(k%3===2){const l=await sel();if(l.n)await page.locator('.hw-order.is-attack').click({timeout:4000}).catch(()=>{});}}
 const words=await read(()=>window.__engine.game.state.banner||'');await check('it ends when one side is dead or gone',/The field is/.test(words),words+' '+await orders());await shot('end');
 const box2=page.locator('.hw-battle-open');await box2.click();await W(800);await page.locator('label',{hasText:'Enemy'}).locator('select').selectOption('still');await page.locator('button',{hasText:'Start again'}).click();await W(5000);await check('start again: both armies whole',await read(()=>window.__engine.game.state.units.length===96));await shot('again');
 await say(fail.length?'RESULT FAILED: '+fail.join(' | '):'RESULT ALL OK');
};
