export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.started,{timeout:240000});await page.waitForTimeout(9000);
 const c=await page.locator('canvas').first().boundingBox();await page.mouse.click(c.x+c.width/2,c.y+c.height/2);await page.waitForTimeout(300);
 await page.keyboard.press('KeyY');await page.waitForTimeout(3000);await shot('enter');
 const st=()=>page.evaluate(()=>{const e=window.__engine,b=e.firstPerson.body;return JSON.stringify({lock:!!document.pointerLockElement,active:e.firstPerson.active,x:b.x,z:b.z,yaw:b.yaw,pitch:b.pitch,fps:e.fps,view:e.fighterView})});
 console.log(await st());
 await page.mouse.move(c.x+c.width/2+100,c.y+c.height/2,{steps:5});await page.waitForTimeout(500);const a=await st();
 await page.keyboard.down('KeyW');await page.waitForTimeout(3000);await page.keyboard.up('KeyW');await shot('walked');
 await page.evaluate(s=>console.error('STATE '+s),a+' || '+await st());
};
