/* The real village must be the same before and after a visit to the field. */
export default async(page,shot)=>{
 const say=(...a)=>page.evaluate(t=>console.error(t),a.join(' ').slice(0,290));
 const origin=new URL(page.url()).origin;
 await page.goto(origin+'/?quick=1');await page.waitForSelector('.hw-bottom',{timeout:240000});await page.waitForTimeout(3000);
 await page.evaluate(()=>{const e=window.__engine;e.game.step(.1);localStorage.setItem('mine','kept');});
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await page.waitForTimeout(4000);
 const read=()=>page.evaluate(async()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k);}const dbs=(await indexedDB.databases()).map(d=>d.name);const s=JSON.stringify(o);let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return {keys:Object.keys(o).sort(),chars:s.length,h,dbs};});
 // A page of the same origin that runs none of the game: reads the stores as they lie there.
 const bare=async()=>{await page.goto(origin+'/favicon.svg');return read();};
 const before=await bare();await say('BEFORE',JSON.stringify(before));
 await page.goto(origin+'/?sandbox=battle');await page.waitForSelector('.hw-field-score',{timeout:240000});await page.waitForTimeout(3000);
 await say('ON FIELD',JSON.stringify(await page.evaluate(()=>({keys:Object.keys(localStorage),mine:localStorage.getItem('mine'),idb:typeof indexedDB,save:Array.from({length:localStorage.length},(_,i)=>localStorage.key(i))}))));
 await page.locator('button',{hasText:'Fight'}).first().click();await page.evaluate(()=>{const g=window.__engine.game;for(let i=0;i<250;i++)g.step(.1);});
 await page.evaluate(()=>{window.__engine.setPaused(true);window.dispatchEvent(new Event('pagehide'));localStorage.setItem('mine','spoiled');localStorage.clear();});await page.waitForTimeout(3000);await shot('field');
 const after=await bare();await say('AFTER',JSON.stringify(after),after.h===before.h&&after.chars===before.chars?'SAME':'CHANGED');
};
