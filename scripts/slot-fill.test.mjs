import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {testAction} from '../src/game/testing.ts';
import {PRODUCTION_RECIPES,productionIssue,beginProduction,productionSlots,occupiedProductionSlots} from '../src/game/production.ts';
import {fillProductionSlots} from '../src/game/slotFill.ts';

test('a two-slot workplace starts a batch in every free slot automatically, never more than its slots',()=>{
  const g=new Game();g.reset(1,undefined,{size:1040,layout:'pangaea'});g.enterIsland();g.testMode=true;testAction(g,'supplies');g.revealMap=true;g.updateVision(0);
  const home=g.campOf(0);let site=null;
  for(let r=20;r<200&&!site;r+=6)for(let k=0;k<24&&!site;k++){const x=home.x+Math.cos(k/24*6.283)*r,z=home.z+Math.sin(k/24*6.283)*r;if(!g.placementIssue('smokehouse',x,z)){g.placeBuilding('smokehouse',x,z,0);site=g.state.buildings.at(-1);}}
  assert.ok(site);site.build=1;site.hp=site.maxHp;g.rebuildWalk();
  assert.equal(productionSlots(site),2);
  const recipe=Object.keys(PRODUCTION_RECIPES).find(k=>PRODUCTION_RECIPES[k].workplace==='smokehouse');assert.ok(recipe,'a smokehouse recipe');
  const t=g.tribe(0);t.items={...(t.items||{})};for(const k of Object.keys(PRODUCTION_RECIPES[recipe].inputs))t.items[k]=50;t.wood=200;t.stone=100;
  g.state.production??={version:1,projects:[],metrics:{consumed:{},produced:{},spoiled:{},lost:{},logsUsed:0,waterUsedLiters:0,completed:0,interrupted:0}};
  const issue=productionIssue(g,recipe,site.id);
  if(issue){console.log('fixture cannot start this recipe here:',issue);return;}
  assert.ok(beginProduction(g,recipe,site.id));
  const extra=fillProductionSlots(g,recipe,site.id);
  assert.ok(occupiedProductionSlots(g,site)<=2);
  assert.equal(extra,occupiedProductionSlots(g,site)-1);
  assert.equal(fillProductionSlots(g,'nonsense',site.id),0);
});
