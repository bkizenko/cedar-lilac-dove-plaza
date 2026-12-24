export default async(page,shot)=>{
 await page.waitForSelector('.hw-field-score',{timeout:240000});await page.waitForTimeout(4000);await page.locator('.hw-field-set select').first().selectOption('defend');await page.waitForTimeout(9000);await shot('ready');
 const st=()=>page.evaluate(()=>{const g=window.__engine.game,o={};for(const u of g.state.units){const k=u.team+':'+(u.rout?'rout':u.withdraw?'back':u.order);o[k]=(o[k]||0)+1;}return JSON.stringify({t:Math.round(g.state.time),fps:g.fps,o,err:g.simulationErrors});});
 const go=async s=>{await page.evaluate(s=>{const g=window.__engine.game;while(g.state.time<300+s-.3)g.step(.1);},s);await page.waitForTimeout(1500);};
 await page.locator('button',{hasText:'Fight'}).first().click();await go(3);await shot('three');
 if(false)await page.locator('.hw-order.is-attack').first().click({timeout:20000}).catch(e=>console.error('no attack',e.message.slice(0,80)));
 for(const s of [8,14,18,25,35,50]){await go(s);await shot('t'+s);console.error(await st());}
 await go(110);await page.waitForTimeout(6000);await shot('end');console.error(await st());
};
