/** Bread before parades: a starving people sends its idle soldiers to work, and calls them back when an enemy comes. */
import test from 'node:test';import assert from 'node:assert/strict';
import {field} from './combat-arena.mjs';
import {tickHungryArmy,HUNGRY_ARMY} from '../src/game/soldierLife.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {QUIVER_RULES,validQuiver} from '../src/game/arms/quiver.ts';
test('hungry: most idle soldiers go to work with the arms kept; a foe near the hall brings them back; the full keep an army',()=>{
 const g=field();g.fieldOnly=false;const t=g.tribe(1);t.alive=true;const c=g.campOf(1);g.state.units=g.state.units.filter(u=>u.team!==1&&u.team!==3);
 const men=Array.from({length:12},(_,i)=>{const u=g.spawnUnit('spearman',c.x+i%4*2+3,c.z+3+Math.floor(i/4)*2,1);delete u.maturesAt;u.militia=true;u.order='idle';return u;});
 const beat=()=>{g.state.time+=HUNGRY_ARMY.every+1;tickHungryArmy(g);},armed=()=>men.filter(u=>u.type!=='worker').length;
 t.food=0;t.foodLots=undefined;assert.ok(reserveSeconds(g,1)<HUNGRY_ARMY.hungry);for(let i=0;i<4;i++)beat();
 assert.equal(armed(),3);assert.ok(men.filter(u=>u.type==='worker').every(u=>u.reserve&&!u.militia));
 const foe=g.spawnUnit('spearman',c.x+40,c.z,3);foe.militia=true;beat();assert.equal(armed(),12,'back under arms');foe.hp=0;
});
test('a repeater half through its magazine can be saved',()=>{assert.ok(validQuiver({firearm:'repeater',arrows:QUIVER_RULES.full,gunLoadSpent:2}));});
test('a road guard who was given a gun since is kept in a save',async()=>{
 const {Game}=await import('../src/game/sim.ts'),{encodeGame,decodeGame}=await import('../src/game/persistence.ts');const g=new Game();g.reset(345,2);g.enterIsland();
 const u=g.spawnUnit('rifleman',g.campOf(0).x+4,g.campOf(0).z+4,0);u.caravanArmed=true;u.militia=true;const h=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));const v=(h.game??h).state.units.find(o=>o.id===u.id);assert.ok(v,'he is still there');assert.equal(v.caravanArmed,undefined);
});
