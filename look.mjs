export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.fieldOnly&&window.__engine.game.state.units.length>10,null,{timeout:280000});await page.waitForTimeout(6000);
 const sel=page.locator('select').filter({has:page.locator('option[value="sea"]')}).first();
 const open=async()=>{if(!await sel.count()){for(const n of [/field/i,/set ?up/i,/change/i]){const b=page.getByRole('button',{name:n}).first();if(await b.count()){await b.click().catch(()=>{});await page.waitForTimeout(800);if(await sel.count())return;}}}};
 await open();console.error('SAY select '+await sel.count());
 if(await sel.count())await sel.selectOption('sea');else await page.evaluate(async()=>{const O=await import('/src/game/battleOpen.ts'),F=await import('/src/game/battleField.ts');O.openField(window.__engine,{...F.plainField(),place:'sea',age:3});});
 await page.waitForTimeout(9000);await shot('sea-start');
 await page.keyboard.press('Escape');const box=await page.evaluate(()=>{const e=window.__engine,g=e.game;const p=(b)=>e.view.project(b.x,b.y+1,b.z);return g.state.boats.map(b=>({id:b.id,team:b.team,plan:b.planId,...(({x,y})=>({x,y}))(p(b))}));});console.error('SAY '+JSON.stringify(box));
 const foe=box.filter(b=>b.team!==0).sort((a,b)=>Math.abs(a.x-720)-Math.abs(b.x-720))[0];if(foe){await page.mouse.click(foe.x,foe.y,{button:'right'});await page.waitForTimeout(500);}
 console.error('SAY orders '+await page.evaluate(()=>JSON.stringify(window.__engine.game.state.boats.filter(b=>b.team===0).map(b=>b.war))));
 for(const [i,s] of [[1,8],[2,10],[3,14]]){await page.evaluate(s=>{const g=window.__engine.game,end=g.state.time+s;while(g.state.time<end){g.state.paused=false;g.step(.05);}g.state.paused=true;const b=g.state.boats.filter(b=>b.hp>0)[0];if(b){const l=g.state.boats.filter(b=>b.hp>0);window.__engine.view.look.x=l.reduce((n,b)=>n+b.x,0)/l.length;window.__engine.view.look.z=l.reduce((n,b)=>n+b.z,0)/l.length;window.__engine.view.dist=70;}},s);await page.waitForTimeout(3500);await shot('sea-'+i);}
};
