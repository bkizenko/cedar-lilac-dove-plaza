import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {tickAutoDefence} from '../src/game/autoDefence.ts';
import {crisisAlerts} from '../src/ui/hearth/criticalNoticeModel.ts';
import {VALLEYS,selectValley,inValley,editValley} from '../src/game/startingValleys.ts';
import {DEFAULT_START_OPTIONS,SIZE_CHOICES,newWorldArgs,coreStartOptions} from '../src/game/startOptions.ts';

test('every region preserves all five map sizes in either selection order',()=>{
 for(const v of VALLEYS)for(const {size} of SIZE_CHOICES){
  const first=selectValley(DEFAULT_START_OPTIONS,v);
  for(const o of [selectValley({...DEFAULT_START_OPTIONS,size},v),editValley(first,{...first,size})]){
   assert.ok(inValley(o,v));const args=newWorldArgs(coreStartOptions(o));
   assert.equal(args.seed,v.seed);assert.equal(args.request.size,size);
   assert.equal(editValley(o,{...o,preset:'island'}).seed,undefined);
  }
 }
});
test('scouts, small raids and routine warnings stay on the rail',()=>{
 const messages=[['raiders',2],['starving',1],['raiders',24],['freezing',30]].map(([kind,count])=>({kind,count,severity:'critical'}));
 assert.deepEqual(crisisAlerts(messages,60,false),messages.slice(2));
 assert.deepEqual(crisisAlerts(messages,60,true),[]);
 assert.deepEqual(crisisAlerts(messages,200,false),[]);
});
test('an empty hall cannot keep a dead village alive, even with a leader',()=>{
 const g=new Game();g.reset(42,10);g.enterIsland();
 g.state.buildings=[g.makeBld('townhall',0,30,0)];g.state.units=[];
 g.spawnUnit('leader',0,36,0);const last=g.spawnUnit('worker',1,36,0);
 g.checkVictory();assert.equal(g.state.ended,null);
 last.hp=0;g.checkVictory();assert.equal(g.state.ended,'lose');
 const time=g.state.time;g.step(.1);assert.equal(g.state.time,time);
});
test('empty pantry releases available militia without waiting ten minutes or recalling a posted guard',()=>{
 const g=new Game();g.reset(42,10);g.enterIsland();g.state.units=[];
 g.state.autoWorkEnabled=true;g.state.conflict='quiet';g.state.time=950;
 Object.assign(g.tribe(0),{food:0,foodLots:{},alive:true});
 const people=[0,1,2].map(x=>{const u=g.spawnUnit('spearman',x,30,0);u.militia=true;u.order='hold';return u;});
 people[2].standingGuard=true;
 tickAutoDefence(g);
 assert.ok(people[0].demobilizing&&people[1].demobilizing);
 assert.ok(!people[2].demobilizing);
});
