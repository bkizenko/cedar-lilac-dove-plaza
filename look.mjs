export default async(page,shot0)=>{
 // The software renderer is slow at eye level: stop the frame loop, draw one frame by hand, then take the picture.
 const shot=async n=>{await page.evaluate(()=>{const e=window.__engine;e.view.renderer.setAnimationLoop(null);e.frame(performance.now());e.pushHud();});await page.waitForTimeout(1500);await shot0(n);};
 const say=(...a)=>page.evaluate(t=>console.error(t),a.join(' ').slice(0,290));
 await page.waitForSelector('.hw-field-score',{timeout:240000});await page.waitForTimeout(4000);
 await page.locator('button',{hasText:'Fight'}).first().click();await page.waitForTimeout(400);
 await page.evaluate(()=>{window.__engine.setPaused(true);});
 await page.evaluate(()=>{const e=window.__engine;e.setQuality('low');e.view.renderer.setAnimationLoop(null);});await page.locator('button',{hasText:'Fight as one'}).click();await page.waitForTimeout(3000);await shot('eye');
 // Walk by the real frame loop: hold W by key, then let the game run in steps with frames between.
 const st=()=>page.evaluate(()=>{const e=window.__engine,v=e.fighterView;return JSON.stringify({v,b:e.firstPerson.body,t:e.game.state.time|0});});await say(await st());
 await page.evaluate(()=>window.__engine.setPaused(false));
 const go=async(s)=>{for(let i=0;i<s;i++){await page.evaluate(()=>{const e=window.__engine;for(let k=0;k<10;k++){e.game.step(.1);e.updateFirstPerson(.1);}});}await page.evaluate(()=>window.__engine.pushHud());await page.waitForTimeout(150);};
 await page.keyboard.press('Digit5');await go(3);await shot('line');await page.keyboard.press('Digit1');await page.keyboard.down('KeyW');await go(3);await page.keyboard.up('KeyW');await shot('walked');await say(await st());
 await page.keyboard.press('Digit3');await go(3);await shot('charge');
 const face=()=>page.evaluate(()=>{const e=window.__engine,u=e.band?.leader;if(!u)return'gone';let b=null,d=1e9;for(const f of e.game.state.units)if(f.team&&f.hp>0&&!f.rout){const q=Math.hypot(f.x-u.x,f.z-u.z);if(q<d){d=q;b=f;}}if(b)e.firstPerson={...e.firstPerson,body:{...e.firstPerson.body,yaw:Math.atan2(-(b.x-u.x),-(b.z-u.z))}};return d.toFixed(1);});
 for(let i=0;i<14;i++){const d=await face();if(d==='gone'||+d<3)break;await page.keyboard.down('KeyW');await go(1);await page.keyboard.up('KeyW');}
 await face();await shot('meet');await page.keyboard.down('KeyF');for(let i=0;i<4;i++){await face();await go(1);}await shot('strike');await say(await st());await page.keyboard.up('KeyF');
 await page.keyboard.down('KeyC');await face();await go(1);await shot('block');await page.keyboard.up('KeyC');
 await go(12);await shot('later');await say(await st());await page.keyboard.press('KeyY');await page.waitForTimeout(2500);await shot('above');
};
