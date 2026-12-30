// The wireless tells who lives where; the works of the engine ages are not held back by the rule for a stone-age larder.
import test from 'node:test';import assert from 'node:assert/strict';import {Game} from '../src/game/sim.ts';
import {radioOn,wireless} from '../src/game/eras/electric/index.ts';import {registerCurrent} from '../src/game/ages/serving.ts';import {knownSettlementSite} from '../src/game/barter.ts';import {beyondMeans,MEANS} from '../src/game/means.ts';import {reserveSeconds} from '../src/game/settlement.ts';
function world(){const g=new Game();g.reset(4204,3);g.enterIsland();g.state.ladderG=1;g.state.autoWorkEnabled=true;for(const t of g.state.tribes)if(t.id<3)t.age=8;return g;}
const put=(g,type,x,z,team)=>{const b=g.makeBld(type,x,z,team);b.build=1;g.state.buildings.push(b);return b;};
test('no station on the air: nobody learns anything; with one, whoever has current learns where its town is',()=>{
 registerCurrent(()=>true);const g=world(),a=g.campOf(0),b=g.campOf(1);assert.ok(a&&b);put(g,'townhall',a.x+9,a.z,0);put(g,'townhall',b.x+9,b.z,1);
 g.state.observedSettlements=[];const mast=put(g,'radioStation',a.x+20,a.z,0);wireless(g);assert.equal(radioOn(g,0),false);assert.equal(knownSettlementSite(g,0,1),undefined,'silent');
 mast.service={id:'broadcast',until:g.state.time+500};g.state.time+=60;assert.ok(radioOn(g,0));wireless(g);assert.equal(knownSettlementSite(g,0,1),undefined,'no current, no set to hear it with');
 put(g,'powerStation',b.x+20,b.z,1);g.state.time+=60;wireless(g);assert.ok(knownSettlementSite(g,0,1),'now they know');assert.equal(knownSettlementSite(g,1,0),undefined,'who only speaks hears nothing');
});
test('works of the engine ages need food for a while, not for a season',()=>{
 const g=world(),t=g.tribe(1);(g.state.worldOptions??={}).flowFieldVersion=1;let lean;for(let n=20;n<20000;n*=1.15){t.food=n;if(t.foodLots)for(const k of Object.keys(t.foodLots))t.foodLots[k]=0;if(t.foodLots)t.foodLots.grain=n;const r=reserveSeconds(g,1);if(r>MEANS.works+20&&r<MEANS.larder-40){lean=r;break;}}
 assert.ok(lean,'a larder between the two');assert.equal(beyondMeans(g,1,'machineShop'),false);assert.equal(beyondMeans(g,1,'barracks'),true);t.age=3;assert.equal(beyondMeans(g,1,'machineShop'),true);
});
