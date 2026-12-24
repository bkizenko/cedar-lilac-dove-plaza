export default async(page,shot)=>{
 await page.waitForSelector('.hw-bottom');await page.waitForTimeout(9000);await shot('glass');
 for(const l of ['Build','Village','Council']){const b=page.locator('.hw-dock button',{hasText:l}).first();if(await b.count()){await b.click({timeout:60000}).catch(()=>{});await page.waitForTimeout(3500);await shot(l);await page.keyboard.press('Escape');await page.waitForTimeout(1200);}}
 await page.evaluate(()=>localStorage.setItem('hearthwild.ui.palette','warm'));
};
