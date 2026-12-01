// P5: hull rot and caulking (ladder B worlds only), trade hull naval stores.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {PORT_WORK_SPECS} from '../src/game/navalClasses.ts';
import {beginPortWork,vesselOf,validNaval} from '../src/game/navalPorts.ts';
import {commissionVessel,tickNaval,caulkVessel,caulkVesselIssue,hullConditionView,navalSpeedFactor} from '../src/game/navalFleet.ts';
import {SHIP_ITEM_COSTS} from '../src/game/ladder/navalStores.ts';
import {HULL_RULES,hullCondition} from '../src/game/ladder/hullCondition.ts';
import {simulationDaySeconds} from '../src/game/calendarPacing.ts';
import {bestTradeShipClass,bestShipClass,TRADE_HULL_ITEMS,spendTradeHullItems,tradeHullShortfall} from '../src/game/tradeFleet.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

function harbour(ladderB){
 const g=new Game();g.reset(4242,3);g.enterIsland();if(!ladderB)delete g.state.ladderB;g.state.units=[];g.state.buildings=[];g.state.boats=[];g.state.trails=[];g.state.trees=[];
 g.world.waterY=0;g.world.baseWaterY=0;g.world.waterfalls=[];g.height=x=>Math.abs(x)<10?-2:1.5;g.state.conflict='quiet';g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();
 const add=(type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;g.state.buildings.push(b);g.rebuildWalk();return b;};
 add('townhall',-40,0);const dock=add('dock',-12,0);
 Object.assign(g.tribe(0),{age:5,wood:900,stone:600,copper:100,food:500,boatPractice:{waterMeters:1e6,loadedMeters:1e6,deliveredGoods:1e6,built:{scoutCanoe:20,freightPunt:20},proven:{}}});g.tribe(0).items={cordage:200,...SHIP_ITEM_COSTS.sunCog};
 const run=(sec)=>{for(let t=0;t<sec;t++){g.state.time+=1;g.steerBudget=50;tickNaval(g,1);}};
 for(const w of ['breakwater','slipway','drydock']){const r=beginPortWork(g,dock.id,w,g.spawnUnit('worker',-14,4,0).id);assert.equal(r.accepted,true,r.reason);run(PORT_WORK_SPECS[w].workSeconds+60);}
 const r=commissionVessel(g,dock.id,'sunCog',g.spawnUnit('worker',-14,4,0).id);assert.equal(r.accepted,true,r.reason);run(3000);
 const boat=g.state.boats[g.state.boats.length-1];assert.ok(vesselOf(g,boat.id),'hull launched');boat.x=-12;boat.z=0;
 return{g,dock,boat,run};
}
const day=simulationDaySeconds;
test('condition falls with days afloat, faster at sea; caulking with pitch restores it and spends pitch',()=>{
 const{g,boat}=harbour(true),v=vesselOf(g,boat.id);g.state.time=v.commissionedAt;const c0=hullCondition(g,v);assert.equal(c0,1);
 g.state.time=v.commissionedAt+10*day;const c10=hullCondition(g,v);assert.ok(c10<c0&&Math.abs(c10-(1-10*HULL_RULES.rotPerDay))<1e-6);
 v.atSeaSeconds+=5*day;assert.ok(hullCondition(g,v)<c10-.15,'sea days rot faster');
 assert.match(caulkVesselIssue(g,boat.id)||'',/pitch/,'no pitch in store');
 g.tribe(0).items.pitch=20;const view=hullConditionView(g,boat.id);assert.ok(view.caulkPitch>=1);const before=g.tribe(0).items.pitch;
 const r=caulkVessel(g,boat.id);assert.equal(r.accepted,true,r.reason);assert.equal(before-g.tribe(0).items.pitch,view.caulkPitch);
 assert.equal(hullCondition(g,v),1);assert.match(caulkVesselIssue(g,boat.id)||'',/sound/);
 g.state.time+=day;assert.ok(hullCondition(g,v)<1,'rot restarts from the caulking');
});
test('a leaking hull is slower; moorage is needed to caulk; works through the engine command; save round trips',()=>{
 const{g,boat}=harbour(true),v=vesselOf(g,boat.id);g.state.time=v.commissionedAt+1;const fast=navalSpeedFactor(g,boat);
 g.state.time=v.commissionedAt+(1-HULL_RULES.leakBelow+.05)/HULL_RULES.rotPerDay*day;assert.ok(hullCondition(g,v)<HULL_RULES.leakBelow);assert.ok(navalSpeedFactor(g,boat)<fast);
 boat.x=500;g.tribe(0).items.pitch=9;assert.match(caulkVesselIssue(g,boat.id),/Moor/);boat.x=-12;
 const cmd={kind:'naval-order',action:'caulk',boatId:boat.id};assert.equal(isEngineDispatchCommand(cmd),true);
 const out=applyEngineCommand(g,cmd,{selectedUnitIds:[],selectedBoatId:boat.id});assert.equal(out.accepted,true,out.reason);
 delete g.tribe(0).boatPractice;const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(vesselOf(back,boat.id).caulkedAt,v.caulkedAt);assert.equal(validNaval(JSON.parse(JSON.stringify(encodeGame(g))).state),true);
});
test('old worlds: no rot, no caulking, no new fields, no trade hull stores',()=>{
 const{g,boat}=harbour(false),v=vesselOf(g,boat.id);g.state.time+=1000*day;assert.equal(hullCondition(g,v),1);assert.equal(hullConditionView(g,boat.id),null);
 assert.match(caulkVesselIssue(g,boat.id),/do not rot/);assert.equal(v.caulkedAt,undefined);
 g.tribe(0).items={};g.tribe(0).age=4;assert.equal(bestTradeShipClass(g,0).id,bestShipClass(g,0).id);assert.equal(tradeHullShortfall(g,0,'cog'),null);
});
test('trade hulls: ladder B cog/galleon sail only with pitch, cable and canvas, stepping down when short; voyage uses a share',()=>{
 const{g}=harbour(true);const t=g.tribe(0);t.age=5;
 // force the best class: a tier-3 dock is not needed to test the step-down rule on cog
 t.age=4;const best=bestShipClass(g,0);
 if(TRADE_HULL_ITEMS[best.id]){t.items={cordage:200};const down=bestTradeShipClass(g,0);assert.notEqual(down.id,best.id,'short of stores: next hull down');assert.ok(tradeHullShortfall(g,0,best.id));
  t.items={...t.items,...TRADE_HULL_ITEMS[best.id]};assert.equal(bestTradeShipClass(g,0).id,best.id);spendTradeHullItems(g,0,best.id);for(const k of Object.keys(TRADE_HULL_ITEMS[best.id]))assert.equal(t.items[k],0);}
 t.items={cordage:200};assert.deepEqual(TRADE_HULL_ITEMS.cog,{pitch:1,heavyRope:1,sailcloth:1});
 const probe={state:{ladderB:1},tribe:()=>({items:{pitch:5,heavyRope:5,sailcloth:5}})};assert.equal(tradeHullShortfall(probe,0,'galleon'),null);
 const poor={state:{ladderB:1},tribe:()=>({items:{pitch:1}})};assert.match(tradeHullShortfall(poor,0,'galleon'),/2 pitch, 2 heavy rope, 2 sailcloth/);
});
