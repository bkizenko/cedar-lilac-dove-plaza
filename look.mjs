export default async(page,shot)=>{
 await page.waitForSelector('.hw-bottom');await page.waitForTimeout(8000);
 const go=async l=>{const b=page.locator('.hw-dock button',{hasText:l}).first();if(await b.count())await b.click({timeout:60000}).catch(()=>{});await page.waitForTimeout(3000);};
 await go('Village');await shot('village');
 for(const t of ['Camp','Work','Food','Clothing']){const b=page.locator('.hw-tabs button, .hw-village-tabs button',{hasText:t}).first();if(await b.count()){await b.click({timeout:30000}).catch(()=>{});await page.waitForTimeout(1800);await shot('village-'+t);}}
 await page.keyboard.press('Escape');await page.waitForTimeout(1000);
 const f=page.locator('.hw-speed button',{hasText:'32'}).first();if(await f.count())await f.click().catch(()=>{});await page.waitForTimeout(90000);await shot('later');
};
