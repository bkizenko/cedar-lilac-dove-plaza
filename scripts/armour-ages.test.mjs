// Armour is made and fetched, by every people that leads itself, while it is worth its metal; what is worth it changes with the arms of the age.
import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {wearArmor,swapArmor,wornArmor} from '../src/game/armor.ts';import {armourFor,tickArmourers} from '../src/game/armourers.ts';import {beginFight,buildField,plainField,rosterOf} from '../src/game/battleField.ts';
test('what a soldier wants: heavier metal until everybody shoots, then none, then helmet, vest and shell; bowmen nothing heavy',()=>{
 const {g}=town(0,8),best=(type,age)=>{for(const t of g.state.tribes)if(t)t.age=age;g.state.time+=30;const u=g.spawnUnit(type,0,70,0);return armourFor(g,u)[0]??'-';};
 assert.deepEqual([0,1,2,4,5].map(a=>best('swordsman',a)),['sewPaddedArmor','lashScales','linkMail','forgePlate','forgePlate']);assert.equal(best('archer',4),'sewPaddedArmor');
 assert.deepEqual([6,7,8,10].map(a=>best('rifleman',a)),['-','stampHelmet','sewVest','castShell']);
});
test('the better piece is taken and the old one left in its place; nobody on the battle page is given any',()=>{
 const {g,hall}=town(0,4);const u=g.spawnUnit('swordsman',hall.x+9,hall.z+9,0);wearArmor(g,u,'mail');const o=g.spawnUnit('swordsman',hall.x+9,hall.z+9,0);wearArmor(g,o,'plate');const p=wornArmor(g,o);p.holder={kind:'ground',x:u.x,z:u.z};g.state.units=g.state.units.filter(x=>x!==o);g.canStep=()=>true;
 assert.ok(swapArmor(g,u.id,p.id));assert.equal(wornArmor(g,u).kind,'plate');assert.equal(g.state.armor.assets.find(a=>a.kind==='mail').holder.kind,'ground');
 const f=buildField({...plainField(),age:4});for(const x of rosterOf(f).mine)assert.equal(wornArmor(f,x),undefined);void beginFight;
});
test('a people with metal and bread arms its men by itself',{timeout:200000},()=>{
 const {g,hall}=town(0,2,30);g.started=true;g.banner=()=>{};const t=g.tribe(0);g.state.autoWorkEnabled=true;const site=type=>{if(g.state.buildings.some(b=>b.team===0&&b.type===type&&g.finished(b)))return;Object.assign(t,{wood:900,stone:900});const p=g.findOpenSpot(hall.x,hall.z,type,0);assert.ok(p&&g.placeBuilding(type,p.x,p.z,0));const b=g.state.buildings.at(-1);b.build=1;b.hp=b.maxHp;delete b.plannedCost;delete b.sitePreparation;};['forge','tailor','hearth'].forEach(site);
 t.items={...t.items,cloth:60,cordage:20,charcoal:60};t.iron=100;t.food=4000;for(let i=0;i<6;i++){const u=g.spawnUnit('spearman',hall.x+8+i%3,hall.z+8,0);u.militia=true;}
 let worn=0;for(let i=0;i<12000&&worn<2;i++){g.state.encounter=undefined;g.state.paused=false;g.step(.05);if(i%100===0)worn=g.state.units.filter(u=>u.team===0&&u.type==='spearman'&&wornArmor(g,u)).length;}assert.ok(worn>=2,'wear it: '+worn);assert.ok(t.iron<100);assert.deepEqual(g.simulationErrors,[]);
 g.state.autoWorkEnabled=false;g.state.time+=20;const n=g.state.production.projects.length;t.food=1e5;tickArmourers(g);assert.equal(g.state.production.projects.length,n,'the player who does everything himself orders it himself');
});
