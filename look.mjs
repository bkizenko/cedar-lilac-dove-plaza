export default async(page,shot)=>{
 await page.waitForSelector('.bs-start',{timeout:280000});await page.waitForTimeout(2500);
 const fight=(age,a,b,secs,dist,near)=>page.evaluate(async([age,a,b,secs,dist,near])=>{const o=await import('/src/game/battleOpen.ts'),f=await import('/src/game/battleField.ts'),e=window.__engine;const G=l=>{const r=[];for(let i=0;i<l.length;i+=2)r.push({type:l[i],count:l[i+1]});return r;};
  const s=f.plainField();s.age=age;s.armies[0].groups=G(a);s.armies[1].groups=G(b);for(const x of s.armies)x.skill=1;o.openField(e,s);const g=e.game,r=f.rosterOf(g);f.beginFight(g,s);for(let k=0;k<secs*10;k++){g.state.paused=false;g.step(.1);}g.state.paused=true;g.clearSelect();e.view.rebuild(g);
  const m=r.mine.filter(u=>u.hp>0&&(!near||u.range>7)),u=m[Math.floor(m.length*.5)],v=e.view;v.look.set(u.x,u.y+.8,u.z);v.dist=dist;v.pitch=.3;v.yaw=2.4;v.updateCamera(0);e.pushHud();console.error('up',m.length,'out',r.theirs.filter(u=>u.rout||u.hp<=u.maxHp*.2).length);},[age,a,b,secs,dist,near]).catch(e=>console.error('EV '+String(e).slice(0,300)));
 await page.locator('.bs-start').click();await page.waitForTimeout(3000);
 await fight(5,['matchlock',24],['pikeman',24],1,7);await page.waitForTimeout(5000);await shot('ready');
 await fight(5,['matchlock',24],['pikeman',24],7.4,7,1);await page.waitForTimeout(5000);await shot('fire');
 await page.evaluate(()=>{const e=window.__engine,p=e.game.state.piles?.find(p=>p.team===0),v=e.view;if(p){v.look.set(p.x,e.game.height(p.x,p.z)+1,p.z);v.dist=9;v.pitch=.35;v.updateCamera(0);}});await page.waitForTimeout(3000);await shot('cart');
 await fight(3,['spearman',16,'archer',16],['spearman',16],8,8);await page.waitForTimeout(5000);await shot('worn');
};
