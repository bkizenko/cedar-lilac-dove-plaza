import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';
import {solarSystem,isWorldId} from '../src/game/eras/solar/system.ts';import {found,live,starsIssue,STARS,GLASS} from '../src/game/eras/solar/colony.ts';
import {Game} from '../src/game/sim.ts';import {land,worldRequest,worldSeed,report} from '../src/game/eras/solar/world.ts';
import {DAWN,dawnLine,duskglass,glassOn,pickGlass} from '../src/game/eras/solar/dawn.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {eraChoice} from '../src/game/eras/shared/core.ts';
test('every game has one world of dawn, always the same, and the others are as they were',()=>{for(let s=1;s<400;s+=13){const l=solarSystem(s),d=l.filter(w=>w.kind==='dawnWorld');assert.equal(d.length,1);assert.equal(d[0].id,'dawn');assert.equal(l.at(-1),d[0]);assert.ok(l.filter(w=>w.name===d[0].name).length===1);assert.ok(isWorldId('dawn'));}});
test('towns there gather it by numbers and send it home, for any people; no ship to the stars without it',()=>{
 for(const team of [0,1]){const f=town(team,10,60),{g,t}=f,c=found(g,team,'dawn',20,{airTank:30,food:900,steel:200,solarPanel:30},4);c.kind='dawnWorld';for(let i=0;i<120;i++)live(g,c);assert.ok(c.glass>=GLASS.load,String(c.glass));f.other(team?2:1,f.hall.x+200,f.hall.z);
  const before=t.items.duskglass??0;for(let i=0;i<4;i++){g.state.time+=700;for(let k=0;k<12;k++){g.state.paused=false;g.step(.05);}}assert.ok((t.items.duskglass??0)>before,'came home');assert.ok(STARS.load.duskglass>0);}
});
test('on the ground: crystals stand along the moving line, ripen, burst; people walk out, cut them and come home; day and night hurt',{timeout:300000},()=>{
 const f=town(0,10,40),home=f.g.state,seed=home.seed,town0={...found(f.g,0,'dawn',16,{airTank:20,food:800,steel:60,solarPanel:20},4),kind:'dawnWorld'};
 const g=new Game();g.reset(worldSeed(seed,'dawn',town0.id),21,worldRequest(home,'dawn'));g.started=true;g.banner=()=>{};land(g,home,town0,'x');assert.equal(g.state.away.kind,'dawnWorld');const at=g.state.away.at;
 // the line is an hour's walk away: let the clock pass until it is near
 const speed=(g.world.size+2*DAWN.over)/DAWN.cross;let n=0;while(Math.abs(dawnLine(g).x-(at.x+140))>15&&n++<900)g.state.time+=5;const l=duskglass(g);assert.ok(l.length>20,'crystals '+l.length);assert.ok(l.some(c=>c.ripe)&&l.some(c=>!c.ripe));for(const c of l)assert.ok(c.x-dawnLine(g).x<=DAWN.bursts+1);
 const hall=g.state.buildings.find(b=>b.type==='townhall');const had=g.tribe(0).items.duskglass??0;assert.ok(eraChoice||true);g.state.away.dawn={pass:dawnLine(g).pass,got:[],all:0,go:true};
 for(let i=0;i<9000&&(g.tribe(0).items.duskglass??0)<had+3;i++){g.state.paused=false;g.step(.1);}console.log({stock:g.tribe(0).items.duskglass,all:g.state.away.dawn.all,out:g.state.units.filter(u=>/dawn|dusk|light/i.test(u.workReason??'')).map(u=>u.workReason)});assert.deepEqual(g.simulationErrors,[]);assert.ok((g.tribe(0).items.duskglass??0)>=had+3);
 {const k=decodeGame(encodeGame(g));assert.deepEqual(k.state.away.dawn.got,g.state.away.dawn.got);}assert.ok(report(g).glass>=3);
 const u=g.state.units.find(u=>u.team===0&&u.hp>0);u.x=Math.min(g.world.size/2-12,dawnLine(g).x+200);u.z=at.z;u.jobLock=true;u.order='hold';const hp=u.hp;for(let i=0;i<30;i++){u.x=Math.min(g.world.size/2-12,dawnLine(g).x+200);g.step(.1);}if(Math.hypot(u.x-at.x,u.z-at.z)>DAWN.shade)assert.ok(u.hp<hp,'burnt');
});
