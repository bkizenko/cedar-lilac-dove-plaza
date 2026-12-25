// MAN5 (BT15-4/5/6): a manual (Auto off) shared-routes village must not leave a paid seed trial without an experimenter after an interrupt
// (a meeting card pulls the experimenter away via interruptMission), a 'Unknown' crop must not offer 'Found the first hall', and no second hearth at pop 5-6.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {trialSamples} from '../src/game/cultivation.ts';
import {runKnowledgeAction,knowledgeReport} from '../src/game/knowledge.ts';
import {planPlayerCookingHearth} from '../src/game/cerealProcessing.ts';
import {plotsOf} from '../src/game/foragers/plots.ts';
import {farmingProgress} from '../src/game/farmingProgress.ts';
const fresh=()=>{const g=new Game();g.reset(-1533393147,21,{preset:'random',size:1560,difficulty:'normal',yearLength:600,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,...FULL_HEARTHWILD_FLAGS});g.enterIsland();return g;};
const mine=g=>g.state.units.filter(u=>u.team===0&&u.hp>0);
test('BT15-4: manual trial re-seats an idle experimenter after an encounter-style interrupt; progress resumes',{timeout:600000},()=>{
 const g=fresh();assert.equal(g.state.worldOptions?.flowFieldVersion,1);assert.equal(g.state.autoWorkEnabled,false);
 const t=g.tribe(0);t.cropSamples={...(t.cropSamples||{}),tubers:trialSamples(g,0)+1};
 const r=runKnowledgeAction(g,'trial:tubers');assert.ok(r.accepted,r.reason);
 for(let i=0;i<4;i++)g.step(.34);
 const plot=plotsOf(g,0).find(p=>!p.spill&&p.kind==='tubers'),exp=mine(g).find(u=>u.studyCrop==='tubers');assert.ok(plot,'a patch is marked');assert.ok(exp,'experimenter seated');assert.equal(plot.who,exp.id);
 const p0=plot.dug;assert.ok(p0<1);
 // what encounters.ts does to a speaker: interruptMission (clears studyCrop) then an unrelated order
 g.interruptMission(exp);exp.order='idle';exp.node=null;exp.target=null;
 assert.ok(!mine(g).some(u=>u.studyCrop),'trial orphaned');
 assert.match(farmingProgress(g).detail,/in the ground/);
 let reseated=false;for(let i=0;i<300&&!reseated;i++){g.step(.34);reseated=mine(g).some(u=>u.studyCrop==='tubers');}
 assert.ok(reseated,'an adult was re-seated without the player pressing Resume');
 for(let i=0;i<300&&plot.dug<1;i++)g.step(.34);
 assert.equal(plot.dug,1,'the seed is in the ground (digging was at '+p0+')');
 assert.deepEqual(g.simulationErrors,[]);
});
test('BT15-5: an unknown crop with no samples, patches or trial does not offer to found a hall',()=>{
 const g=fresh();const topics=knowledgeReport(g).topics.filter(x=>x.id.startsWith('crop:'));
 for(const tp of topics){const unknown=tp.stage==='need';if(unknown)assert.ok(!tp.actions.some(a=>a.id==='place:townhall'),tp.id+' offers a hall while unknown');}
 assert.ok(topics.some(tp=>tp.actions.some(a=>a.id==='samples')),'sampling is offered');
});
test('BT15-6: planPlayerCookingHearth places no second hearth at pop 5-6 (cap 1+pop/10) in a manual shared-routes village',()=>{
 const g=fresh();const camp=g.campOf(0);
 let hs=()=>g.state.buildings.filter(b=>b.team===0&&b.type==='hearth'&&b.hp>0);
 if(!hs().length){const sp=g.findOpenSpot(camp.x,camp.z,'hearth',0);assert.ok(g.placeBuilding('hearth',sp.x,sp.z,0));}
 for(const b of hs()){b.build=1;b.plannedCost=undefined;}
 assert.ok(g.finished(hs()[0]));
 g.tribe(0).items={...(g.tribe(0).items||{}),rawFish:900,rawMeat:300};
 assert.ok(mine(g).length<10);
 g.state.time+=100;assert.equal(planPlayerCookingHearth(g),false,'no second hearth at pop '+mine(g).length);assert.equal(hs().length,1);
});
