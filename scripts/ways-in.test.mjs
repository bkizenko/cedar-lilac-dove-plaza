import test from 'node:test';import assert from 'node:assert/strict';
import {arenaField} from '../src/game/combatArena.ts';import {UNITS} from '../src/game/constants.ts';
import {breachSeconds,waysTo,wallBite} from '../src/game/approach.ts';import {launchFrontierRaid,raidingClan} from '../src/game/frontierRaids.ts';
import {SIEGE_RAM_RULES} from '../src/game/siegeRam.ts';import {tickGates} from '../src/game/fortifications.ts';import {step} from './combat-orders.mjs';
const soldier=(type,o={})=>({kind:'unit',type,range:UNITS[type].range,dmg:UNITS[type].dmg,rof:UNITS[type].rof,militia:true,...o});
const many=(n,u)=>Array.from({length:n},()=>u),axeman={...soldier('worker'),militia:false,range:UNITS.worker.range,dmg:9,workTools:{axe:{id:'stoneAxe',left:900}}};
test('each weapon does to a wall what it really does',()=>{
 const g=arenaField(),stone=g.makeBld('stonewall',0,0,2),wood=g.makeBld('palisade',0,0,2),spears=many(6,soldier('spearman'));
 const ram=stone.hp/(SIEGE_RAM_RULES.damage/SIEGE_RAM_RULES.chargeSeconds);
 console.log('stone: spears',breachSeconds(spears,stone)|0,'ram',ram|0,'| wood: spears',breachSeconds(spears,wood)|0,'axes',breachSeconds(many(6,axeman),wood)|0);
 assert.ok(breachSeconds(spears,stone)>1200&&breachSeconds(spears,stone)>5*ram,'spears on stone are hopeless beside a ram');
 assert.ok(breachSeconds(many(6,axeman),wood)<breachSeconds(spears,wood)/2,'axes are for wood');assert.ok(wallBite(soldier('fieldGun'),stone)>.5);assert.equal(wallBite(soldier('archer'),stone),0);
});
/** A town ring round the hall at (0,0); `gap` leaves one stretch out on the far side, `harbour` lets the sea in through it. */
function town({gap=false,harbour=false}={}){
 const g=arenaField({played:true}),s=g.state;s.buildings=s.buildings.filter(b=>b.team!==0);const hall=g.makeBld('townhall',0,0,0);hall.build=1;hall.hp=hall.maxHp;s.buildings.push(hall);
 const h=g.world.heights,n=Math.round(Math.sqrt(h.length)),size=g.world.size,deep=g.world.waterY-1.6;
 // Sea to the east beyond x=110, and with a harbour a wide inlet right up to the hall.
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i/(n-1)-.5)*size,z=(j/(n-1)-.5)*size;if(x>110||harbour&&x>16&&Math.abs(z)<9)h[j*n+i]=deep;}
 for(let v=-36;v<=36;v+=4)for(const [x,z] of [[-36,v],[36,v],[v,-36],[v,36]]){if(harbour&&x===36&&Math.abs(z)<10)continue;if(gap&&x===-36&&Math.abs(z)<3)continue;if(s.buildings.some(b=>b.x===x&&b.z===z))continue;const b=g.makeBld('stonewall',x,z,0);b.build=1;b.hp=b.maxHp;s.buildings.push(b);}
 g.rebuildWalk();g.vision.fill(2);return{g,hall};
}
test('the best way in is the gap when there is one, and through the wall only when there is not',()=>{
 const band=many(8,soldier('spearman'));
 const a=town({gap:true}),way=waysTo(a.g,a.hall,3,band,160)({x:60,z:0});assert.ok(way&&!way.wall,'round to the gap');assert.ok(way.seconds<90,String(way.seconds));
 const b=town(),shut=waysTo(b.g,b.hall,3,band,160)({x:60,z:0});assert.ok(shut?.wall,'nothing but the wall');assert.ok(shut.seconds>way.seconds*5);
 const c=town(),gate=c.g.makeBld('gate',-36,0,0);c.g.state.buildings=c.g.state.buildings.filter(b=>!(b.x===-36&&b.z===0));gate.build=1;gate.hp=gate.maxHp;gate.gateOpen=false;c.g.state.buildings.push(gate);c.g.rebuildWalk();
 assert.equal(waysTo(c.g,c.hall,3,band,160)({x:60,z:0})?.wall,gate,'a wooden gate before a stone wall');
});
function raid(o){
 const old=Math.random;let q=9;Math.random=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296;};try{
 const {g,hall}=town(o),s=g.state;s.time=2000;s.conflict='balanced';for(let i=0;i<24;i++){const u=g.spawnUnit('worker',-20+i%8*3,-16-Math.floor(i/8)*3,0);delete u.maturesAt;u.y=4;}
 for(let w=0;w<40;w++)if(raidingClan(s.seed,w+1,24)===0){s.raidWave=w;break;}
 assert.ok(launchFrontierRaid(g));return{g,hall,band:s.units.filter(u=>u.frontierArrival)};}finally{Math.random=old;}
}
test('a boat with open water into a walled town lands inside it; without such water it does not try',()=>{
 const a=raid({harbour:true}),inside=a.band.filter(u=>Math.abs(u.frontierArrival.landing.x)<36&&Math.abs(u.frontierArrival.landing.z)<36);assert.ok(a.band[0].frontierArrival.sea);assert.equal(inside.length,a.band.length,JSON.stringify(a.band[0].frontierArrival));
 const b=raid({gap:true});assert.ok(b.band.every(u=>Math.hypot(u.frontierArrival.landing.x,u.frontierArrival.landing.z)>45),'outside, by the open shore or overland');
});
test('gates stand open in peace and shut before a running raider is there',()=>{
 const {g}=town(),gate=g.makeBld('gate',-36,0,0);g.state.buildings=g.state.buildings.filter(b=>!(b.x===-36&&b.z===0));gate.build=1;gate.hp=gate.maxHp;g.state.buildings.push(gate);g.rebuildWalk();
 tickGates(g);assert.ok(gate.gateOpen);g.tribe(3).hostile=true;const e=g.spawnUnit('spearman',-70,0,3);e.militia=true;e.y=4;e.order='attackmove';e.tx=0;e.tz=0;e.attackDestination={x:0,z:0};
 let shutAt=null;for(let k=0;k<200&&shutAt===null;k++){step(g,k);tickGates(g);if(!gate.gateOpen)shutAt=Math.hypot(e.x+36,e.z);}assert.ok(shutAt>12,`shut with the raider ${shutAt} m away`);
});
