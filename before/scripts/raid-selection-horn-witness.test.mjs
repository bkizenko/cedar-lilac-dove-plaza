import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {boxRaiderIds} from '../src/game/raiderSelection.ts';
import {applyEngineSelection,applyEngineCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
test('a group of visible hostile raiders is inspectable, never ordered as citizens; one repel call sends defenders to raid',()=>{
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.units=[];g.state.buildings=[g.makeBld('hut',0,40,0)];
 for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
 g.state.autoWorkEnabled=false;g.state.conflict='quiet';g.state.visitorTimer=900;g.state.weather='clear';g.state.weatherT=10000;Object.assign(g.tribe(0),{spears:2,bows:0,blades:0,food:1000});g.rebuildWalk();g.vision.fill(2);
 const adult=g.spawnUnit('spearman',8,30,0),child=g.spawnUnit('worker',5,30,0),a=g.spawnUnit('spearman',20,30,3),b=g.spawnUnit('spearman',23,30,3),prisoner=g.spawnUnit('spearman',24,30,3);
 for(const u of [adult,child,a,b,prisoner]){u.y=4;u.order='hold';}
 child.ageT=0;child.maturesAt=99999;prisoner.prisoner={originTeam:3,captorTeam:0,phase:'released',food:0,waterLiters:0,unguardedSeconds:0};
 const ids=boxRaiderIds(g,{minx:19,maxx:25,miny:28,maxy:32},(x,y,z)=>({x,y:z}));assert.deepEqual(ids,[a.id,b.id]);applyEngineSelection(g,{selectedUnitIds:ids});assert.deepEqual(g.selectedUnits(),[]);assert.ok(a.selected&&b.selected&&!prisoner.selected);
 const oldOrder=a.order;const forged=applyEngineCommand(g,{kind:'move',x:70,z:70,unitIds:ids},{selectedUnitIds:ids});assert.equal(forged.accepted,false);assert.equal(a.order,oldOrder);
 const sounds=[];g.onSfx=s=>sounds.push(s);
 const result=applyEngineCommand(g,{kind:'repel-raiders',targetIds:ids},{selectedUnitIds:ids});assert.equal(result.accepted,true,result.reason);assert.deepEqual(sounds,['horn']);assert.equal(adult.order,'attack');assert.ok(adult.target===a||adult.target===b);assert.ok(child.emergency&&!child.emergency.defending);
 const loaded=decodeGame(encodeGame(g));const defender=loaded.state.units.find(u=>u.id===adult.id);assert.ok(defender.emergency?.defending);assert.ok(ids.includes(defender.target?.id));assert.equal(loaded.state.units.find(u=>u.id===a.id).team,3);
});
