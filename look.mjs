export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(4000);await page.evaluate(()=>{window.__engine.view.renderer.render=()=>{};});await shot('quiet');
 const t=async(s,ms=1200)=>{await page.locator(s).first().click({timeout:20000,force:true}).catch(e=>page.evaluate(x=>console.error(x),s+String(e).slice(0,100)));await page.waitForTimeout(ms);};
 await t('.hw-rail .hw-quiet-more');await t('.hw-speed .hw-quiet-more');await shot('opened');await t('.hw-dock-btn[aria-label="Village"]',2000);await shot('village');await t('.hw-screen-tabs [aria-label=More]');await shot('village-all');await page.keyboard.press('Escape');
 await page.goto('http://localhost:8080/?quick=1');await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(4000);await shot('now');
};
