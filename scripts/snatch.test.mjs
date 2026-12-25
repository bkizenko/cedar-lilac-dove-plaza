import test from 'node:test';import assert from 'node:assert/strict';
import {field} from './combat-arena.mjs';import {emergencyResponse} from '../src/game/defense.ts';import {toolArm,BARE_HANDS} from '../src/game/toolWeapons.ts';import {snatchUp} from '../src/game/snatch.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
function called(team,at,o={}){
 const g=field(),s=g.state,t=g.tribe(team);t.spears=t.bows=t.blades=0;t.items={};s.time=500;const u=g.spawnUnit('worker',0,0,team);delete u.maturesAt;u.workTools=undefined;u.farmTool=undefined;u.profession=undefined;
 if(o.tree!==false)s.trees=[{id:g.id(),kind:'tree',x:4,z:3,y:4,amount:20,maxAmt:20,regenT:0,scale:1,rich:1}];
 const e=g.spawnUnit('spearman',at,0,3);u.emergency={until:s.time+20,job:null,jobLock:false,autoArmed:false,defending:true,rush:true};u.target=e;return{g,s,u,e,t};
}
const go=(g,u,n)=>{for(let i=0;i<n;i++){g.state.time+=.1;g.navBudget=9;emergencyResponse(g,u,.1);}};
test('with an enemy still some way off, empty hands find a stick; the player and others alike',()=>{
 for(const team of [0,1]){const {g,u}=called(team,26);assert.equal(toolArm(u).kind,'hands');go(g,u,35);assert.equal(toolArm(u).kind,'stick',u.workReason);assert.ok(toolArm(u).damage>BARE_HANDS.damage&&toolArm(u).reach>0);
  assert.equal(decodeGame(encodeGame(g)).state.units.find(v=>v.id===u.id).emergency.grab,'stick');delete u.emergency;assert.equal(toolArm(u).kind,'hands','dropped when it is over');}
});
test('nobody bends down with an enemy upon them, and where nothing lies about they use their fists',()=>{
 {const {g,u,e}=called(0,3);assert.equal(snatchUp(g,u,[e],.1),false);}
 {const {g,u,e}=called(0,26,{tree:false});g.state.buildings=[];g.state.stones=[];assert.equal(snatchUp(g,u,[e],.1),false);}
});
test('a weapon in the store comes first when there is time for it',()=>{
 const {g,s,u,t}=called(0,60);const store=g.makeBld('warehouse',-8,0,0);store.build=1;store.hp=store.maxHp;s.buildings.push(store);s.walkDirty=true;g.rebuildWalk();t.spears=2;g.vision.fill(2);
 go(g,u,60);assert.equal(u.type,'spearman',u.workReason+' '+u.order);assert.equal(t.spears,1);
});
