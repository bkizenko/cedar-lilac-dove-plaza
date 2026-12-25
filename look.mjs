export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.buildings&&window.__engine.game.started,null,{timeout:240000});await page.waitForTimeout(3000);
 await page.evaluate(async()=>{const o=await import('/src/game/startOptions.ts'),e=window.__engine;const a=o.newWorldArgs(o.coreStartOptions({...o.defaultStartOptions(),yearLength:1800}),false);await e.configureNewWorld(a.request,a.previewRiverbanks,a.wildCraft,2007);window.P=await import('/src/game/foragers/plots.ts');});
 await page.waitForTimeout(12000);await page.keyboard.press('Escape');
 // nothing is staged here: the game simply runs until somebody notices the shoots
 const r=await page.evaluate(()=>{const e=window.__engine,g=e.game;g.state.paused=false;let n=0;while(n<9000&&!Object.values(g.state.foragers.crops?.[0]??{}).some(l=>l.idea)){g.step(.1);n++;if(g.state.encounter)g.state.encounter=null;}g.state.paused=true;const h=g.state.foragers.plots.find(p=>p.team===0&&p.spill);e.focusMinimap(h.x,h.z);e.view.dist=13;e.view.pitch=.75;e.pushHud();return JSON.stringify({t:g.state.time,l:g.state.foragers.crops[0]});});console.error('noticed '+r.slice(0,250));
 await page.waitForTimeout(6000);await shot('noticed-by-itself');
 await page.evaluate(()=>{const e=window.__engine,g=e.game,h=g.state.foragers.plots.find(p=>p.team===0&&p.spill);g.clearSelect();g.selectedPlotId=h.id;e.pushHud();});await page.waitForTimeout(1500);
 await page.locator('.dc-plant .hw-primary').first().click();
 let spot=null;for(const [x,y] of [[760,330],[840,400],[900,330],[700,260],[820,560],[620,330],[940,470]]){await page.mouse.move(x,y);await page.waitForTimeout(700);const ok=await page.evaluate(()=>{const l=window.__engine.sowLook;return !!l&&!l.issue;});if(ok){spot=[x,y];break;}}
 console.error('spot '+spot);await shot('choosing-good-ground');if(spot){await page.mouse.click(...spot);await page.waitForTimeout(2500);}
 console.error('patch '+await page.evaluate(()=>JSON.stringify(window.__engine.game.state.foragers.plots.map(p=>[p.team,p.spill??0,p.kind,p.dug,p.by??'']))));await shot('clicked');
 await page.evaluate(()=>{const e=window.__engine,g=e.game;for(let i=0;i<120;i++)g.step(.1);g.state.paused=true;e.pushHud();});await page.waitForTimeout(3000);await shot('digging-real');
};
