export default async(page,shot)=>{
 const say=t=>page.evaluate(t=>console.error(t),String(t).slice(0,290));
 await page.setViewportSize({width:1100,height:680});
 await page.waitForFunction(()=>window.__engine?.game?.state&&document.querySelector('.hw-dock'),null,{timeout:280000});await page.waitForTimeout(5000);
 await say(await page.evaluate(()=>{const g=window.__engine.game;return JSON.stringify({o:g.world.options?.outerIslesVersion,p:g.world.options?.preset,s:g.world.size,isles:(g.world.mapgen?.isles??[]).map(i=>[Math.round(i.x),Math.round(i.z),Math.round(i.radius),i.prize])});}));
 const ok=await page.evaluate(()=>{const e=window.__engine,g=e.game,i=(g.world.mapgen?.isles??[]).find(i=>i.settle)??g.world.mapgen?.isles?.[0];if(!i)return 'none';
  const n=Math.round(Math.sqrt(g.vision.length)),S=g.world.size,c=S/n;for(let z=0;z<n;z++)for(let x=0;x<n;x++){const px=(x+.5)*c-S/2,pz=(z+.5)*c-S/2;if(Math.hypot(px-i.x,pz-i.z)<i.radius*2.2)g.vision[z*n+x]=2;}
  e.lookAt(i.x,i.z);return JSON.stringify(i);});await say(ok);await page.waitForTimeout(7000);await shot('isle');
 await page.mouse.move(550,340);for(let i=0;i<8;i++){await page.mouse.wheel(0,300);await page.waitForTimeout(300);}await page.waitForTimeout(6000);await shot('isle-far');
};
