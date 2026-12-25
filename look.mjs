export default async(page,shot)=>{
 await page.waitForFunction(()=>window.__engine?.game?.state?.units?.length>2,null,{timeout:280000});await page.waitForTimeout(6000);
 const say=t=>page.evaluate(t=>console.error(t),t),notes=[];const click=async(sel,ms=900)=>{try{await page.locator(sel).first().click({timeout:9000,force:true});await page.waitForTimeout(ms);return true;}catch(e){notes.push(sel+' '+String(e).slice(0,120));return false;}};
 const st=()=>page.evaluate(()=>{const e=window.__engine,s=e.game.selectedUnits();return JSON.stringify({sel:s.length,kinds:[...new Set(s.map(u=>u.type))],orders:[...new Set(s.map(u=>u.order))],run:e.runOrders,groups:e.soldierGroups().map(g=>g.ids.length),paused:e.game.state.paused,speed:+(s.reduce((n,u)=>n+Math.hypot(u.vx||0,u.vz||0),0)/Math.max(1,s.length)).toFixed(2)});});
 await shot('open');
 await page.evaluate(async()=>{const e=window.__engine,g=e.game;for(const c of [{kind:'world-action',action:'supplies'},{kind:'world-age',age:2}])await e.dispatch(c).catch(()=>{});const c=g.campOf(0);for(let i=0;i<30;i++){const u=g.spawnUnit(i%3?'spearman':'archer',c.x+(i%10)*2-9,c.z+Math.floor(i/10)*2+14,0);if(u)u.ageT=40000;}for(let i=0;i<8;i++){const u=g.spawnUnit('spearman',c.x-8+i*2,c.z-8,3);if(u)u.ageT=40000;}for(const t of g.state.tribes)if(t.id===3)t.hostile=true;for(let i=0;i<4;i++)g.step(.1);g.state.paused=true;e.pushHud();});await page.waitForTimeout(2500);await shot('army');
 const spot=await page.evaluate(()=>{const e=window.__engine,us=e.game.state.units.filter(u=>u.team===0&&u.hp>0);const p=us.map(u=>({t:u.type,...(({x,y})=>({x,y}))(e.view.project(u.x,u.y+.6,u.z))}));return{x0:Math.min(...p.map(q=>q.x)),x1:Math.max(...p.map(q=>q.x)),y0:Math.min(...p.map(q=>q.y)),y1:Math.max(...p.map(q=>q.y)),one:p.find(q=>q.x>420&&q.x<1100&&q.y>150&&q.y<620)};});await say('SPOT '+JSON.stringify(spot));
 const X=v=>Math.max(420,Math.min(1080,v)),Y=v=>Math.max(150,Math.min(690,v));
 await page.mouse.move(X(spot.x0-20),Y(spot.y0-20));await page.mouse.down();await page.mouse.move(X((spot.x0+spot.x1)/2),Y(spot.y0+60),{steps:5});await shot('box');await page.mouse.move(X((spot.x0+spot.x1)/2),Y(spot.y1+20),{steps:5});await page.mouse.up();await page.waitForTimeout(900);await page.evaluate(()=>{window.__engine.game.state.paused=false;});await say('BOX '+await st());await shot('boxed');
 await click('.sb-new');await say('GROUP '+await st());
 if(spot.one){await page.mouse.dblclick(spot.one.x,spot.one.y);await page.waitForTimeout(900);await say('DOUBLE '+await st());}
 await click('.sb button[aria-label^="All soldiers"]');await say('ALL '+await st());
 await click('.sb-kinds button',500);await say('ONEKIND '+await st());
 await page.mouse.click(760,300,{button:'right'});await page.waitForTimeout(3000);await say('RIGHT '+await st());
 await click('.hw-order:has-text("Run")',3500);await say('RUN '+await st());await shot('run');
 await click('.sb-group button');await say('PICK1 '+await st());await click('.hw-form >> nth=1',900);await click('.hw-order:has-text("Stop")');await say('STOP '+await st());
 const foe=await page.evaluate(()=>{const e=window.__engine;for(const u of e.game.state.units)if(u.team!==0&&u.hp>0&&e.game.isFoe(0,u.team)){const p=e.view.project(u.x,u.y+.8,u.z);if(!p.behind&&p.x>450&&p.x<1050&&p.y>120&&p.y<640)return{x:p.x,y:p.y};}return null;});await say('FOE '+JSON.stringify(foe));
 if(foe){await page.mouse.move(foe.x-3,foe.y);await page.waitForTimeout(500);await page.mouse.move(foe.x,foe.y);await page.waitForTimeout(600);await say('AIM '+await page.evaluate(()=>window.__engine.canvas.dataset.aim));}
 await click('.sb button[aria-label^="All soldiers"]');await click('.hw-order:has-text("Attack")',6000);await say('ATTACK '+await st());await shot('attack');
 await click('.hw-order:has-text("Retreat")',2500);await say('RETREAT '+await st());await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(1500);await shot('retreat-1280');
 await say('NOTES '+notes.join(' || '));
};
