import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {tickWallWatch,WATCH} from '../src/game/walls/watch.ts';
import {burnTime} from '../src/game/forces/fire.ts';
import {noteDeed,honourOf,HONOUR} from '../src/game/honour.ts';
import {setDownLoad,droppedParcels} from '../src/game/stolenCargo.ts';
const world=team=>{const g=new Game();g.reset(1234,20);g.enterIsland();const own=g.state.units.filter(u=>u.team===team&&u.type==='worker');
 // the walls stand round the people themselves
 const at=own[0]??g.campOf(team),y=g.height(at.x,at.z);for(let i=0;i<8;i++)g.state.buildings.push({kind:'building',id:g.state.nextId++,type:'palisade',team,x:Math.round(at.x/4)*4-16+i*4,z:Math.round(at.z/4)*4+16,y,w:4,d:4,build:1,hp:420,maxHp:420,selected:false,queue:[],rally:null,cd:0,reclaimed:false});return{g,own,at};};
for(const team of [0,1])test(`archers of people ${team} go up on the wall by themselves and come down again`,()=>{
 const {g,own,at}=world(team);assert.ok(own.length>=3);const bows=own.slice(0,3);for(const u of bows){u.type='archer';u.range=22;u.militia=true;u.order='idle';u.selected=false;u.pillage=-1;}
 tickWallWatch(g);assert.ok(!bows.some(u=>u.wallStand),'no enemy, nobody goes');
 const foe=g.state.units.find(u=>u.team!==team&&u.hp>0);foe.team=3;foe.militia=true;foe.x=at.x;foe.z=at.z+50;g.state.time+=2;tickWallWatch(g);
 const up=bows.filter(u=>u.wallStand?.auto);assert.ok(up.length>=2,`${up.length} went up`);
 foe.hp=0;g.state.time+=2;tickWallWatch(g);assert.ok(up.every(u=>u.wallStand),'they wait a while');
 g.state.time+=WATCH.calm+2;tickWallWatch(g);assert.ok(up.every(u=>!u.wallStand||u.order==='idle'),'and come down');});
test('an archer the player has sent somewhere stays there',()=>{const {g,own,at}=world(0),u=own[0];u.type='archer';u.range=22;u.militia=true;u.order='hold';u.playerTactical=true;
 const foe=g.state.units.find(o=>o.team!==0);foe.team=3;foe.militia=true;foe.x=at.x;foe.z=at.z+50;g.state.time+=2;tickWallWatch(g);assert.ok(!u.wallStand);});
test('stone burns longer than wattle, a big or tall house longer than a small one',()=>{const b=(type,w,d,storeys)=>({type,w,d,storeys});
 assert.ok(burnTime(b('hut',12,12))>burnTime(b('hut',6,6))*1.5);assert.ok(burnTime(b('hut',4,4))<burnTime(b('hut',6,6)));assert.ok(burnTime(b('warehouse',8,8,3))>burnTime(b('warehouse',8,8,1)));});
test('deeds raise and lower the honour of any people',()=>{const g=new Game();g.reset(1234,20);for(const t of [0,1]){const was=honourOf(g,t);noteDeed(g,t,'raid');assert.ok(honourOf(g,t)>was);noteDeed(g,t,'sacked');noteDeed(g,t,'sacked');noteDeed(g,t,'sacked');assert.ok(honourOf(g,t)<was);}assert.ok(HONOUR.raid>0);});
test('a load set down before a fight lies on the ground, none of it lost',()=>{const g=new Game();g.reset(1234,20);const u=g.state.units.find(u=>u.team===0&&u.type==='worker');u.carry=7;u.carryType='wood';setDownLoad(g,u);assert.equal(u.carry,0);assert.equal(droppedParcels(g).reduce((n,p)=>n+(p.kind==='wood'?p.amount:0),0),7);});
