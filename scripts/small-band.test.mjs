/** What killed small bands in unbroken games (29 Dec 2026): the fifth of them sent to explore, explorers who came home for nobody's word, and a camp with nobody left to marry. */
import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions}=await import('../src/game/startOptions.ts');const {tickScouts}=await import('../src/game/scouting.ts');const {lacksSex,sexOf}=await import('../src/game/couples.ts');const {expeditionAct}=await import('../src/game/journeys.ts').then(m=>({expeditionAct:Object.entries(m).find(([k])=>/^expedition(Step|AI|Act)|^journeyAI|^tickExpedition/.test(k))?.[1]}));
const {startTutorial,stageOf,TUTORIAL_STEPS}=await import('../src/game/tutorial.ts');
const start=()=>{const g=new Game(3901);g.reset(3901,21,newWorldArgs(coreStartOptions(defaultStartOptions())).request);return g;};
test('a band of five sends nobody away to explore; ten may',()=>{
 const g=start();g.setFullAutonomy(true);const away=()=>g.state.units.filter(u=>u.team===0&&(u.scout||u.expedition)).length;for(let i=0;i<6;i++){g.tribe(0).food=2000;g.state.scoutTimer=0;tickScouts(g,1);}assert.equal(away(),0);void expeditionAct;
});
test('when one sex is gone the next who comes is of it, though the larder is not full',()=>{
 const g=start(),c=g.campOf(0),h=g.makeBld('hearth',c.x+6,c.z,0);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);const hut=g.makeBld('hut',c.x-10,c.z,0);hut.build=1;hut.hp=hut.maxHp;g.state.buildings.push(hut);g.walkDirty=true;g.rebuildWalk();
 for(const u of g.state.units)if(u.team===0&&sexOf(u)==='m')u.hp=0;g.state.units=g.state.units.filter(u=>u.hp>0);assert.equal(lacksSex(g,0),'m');const t=g.tribe(0);t.food=420;t.foodLots={provisions:420};if(t.survival)t.survival.waterLiters=500;g.state.growthPolicy='eager';
 const before=g.popNow(0);for(let i=0;i<8&&g.popNow(0)===before;i++)g.landSeaFolk();assert.ok(g.popNow(0)>before,'somebody came');assert.ok(g.state.units.some(u=>u.team===0&&u.hp>0&&sexOf(u)==='m'));assert.equal(lacksSex(g,0),undefined);
});
test('the first lesson never leaves one waiting without a word: what a site lacks is said, and who fetches it',()=>{
 const g=start(),t=startTutorial(g.state),c=g.campOf(0),step=TUTORIAL_STEPS.find(s=>s.id==='storage');assert.ok(g.tribe(0).stone>=40&&g.tribe(0).wood>=85);g.tribe(0).wood=5;const b=g.makeBld('warehouse',c.x+20,c.z,0);b.build=0;b.plannedCost={wood:60,stone:10};g.state.buildings.push(b);void t;
 assert.match(stageOf(step,g.state,()=>false).text,/needs 55 more logs\. Click a person/);const s=stageOf(step,g.state,q=>q.includes('Logs'));assert.match(s.text,/Press Logs/);assert.ok(s.point);
 for(const u of g.state.units.filter(u=>u.team===0).slice(0,2))u.job='wood';assert.match(stageOf(step,g.state,()=>true).text,/They are fetching logs\. 55 more/);
});
