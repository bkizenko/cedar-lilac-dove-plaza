import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions}=await import('../src/game/newWorld.ts').catch(()=>({}));
const {makeCamp,campIssue,leaveOwnCamp,OWN_CAMP}=await import('../src/game/ownCamp.ts');const {raiseOutpost}=await import('../src/game/settlements/outpost.ts');
import {town,run,saved} from './helpers/future.mjs';
const away=(g,n=3)=>{const h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');const folk=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&u.maturesAt===undefined).slice(0,n);let at=null;
 for(let r=80;r<220&&!at;r+=10)for(let k=0;k<24&&!at;k++){const x=h.x+Math.cos(k/24*6.283)*r,z=h.z+Math.sin(k/24*6.283)*r;if(g.walkable(x,z)&&g.placementValid('cornerstone',x,z,0)&&g.workBoard.connected(g,h.x+6,h.z,x,z))at={x,z};}
 assert.ok(at);folk.forEach((u,i)=>{g.interruptMission(u);u.x=at.x+i;u.z=at.z;u.order='hold';u.carry=0;u.carryType=null;});return{h,folk,at};};
test('people far from home make a camp for ten logs, live there and work round it',()=>{
 const {g}=town(0,1);g.tribe(0).wood=200;g.vision?.fill?.(2);const near=g.state.units.find(u=>u.team===0&&u.type==='worker');
 const {folk,at,h}=away(g);near.x=near.x;const home=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&!folk.includes(u))[0];if(home){home.x=h.x+6;home.z=h.z+6;assert.match(campIssue(g,[home.id])??'',/further/);}
 const r=makeCamp(g,folk.map(u=>u.id));assert.equal(r.accepted,true,r.reason);const camp=g.state.buildings.find(b=>b.id===r.id);
 assert.equal(camp.ownCamp,1);assert.ok(folk.every(u=>u.camper===camp.id));assert.ok(g.state.buildings.some(b=>b.type==='hearth'&&Math.hypot(b.x-camp.x,b.z-camp.z)<20));
 g.state.autoWorkEnabled=true;{const end=g.state.time+170;run(g,200,()=>g.state.time>=end);}
 assert.ok(g.finished(camp),'tent stands');const alive=folk.filter(u=>u.hp>0);assert.ok(alive.length&&alive.every(u=>Math.hypot(u.x-camp.x,u.z-camp.z)<OWN_CAMP.reach+30),alive.map(u=>[Math.round(Math.hypot(u.x-camp.x,u.z-camp.z)),u.order,u.workReason]).join('|'));
 g.tribe(0).wood=300;const t=raiseOutpost(g,camp.id);assert.equal(t.accepted,true,t.reason);assert.ok(alive.every(u=>u.camper===undefined));
});
test('a later people pitches the same tents, and the save is good',()=>{const {g}=town(0,2);g.tribe(0).wood=200;g.vision?.fill?.(2);const {folk}=away(g,3);const r=makeCamp(g,folk.map(u=>u.id));assert.ok(r.accepted,r.reason);const s=saved(g).state,tents=s.buildings.filter(b=>b.type==='hut'&&b.fabric?.built.camp);assert.ok(tents.length>0);assert.equal(s.buildings.filter(b=>b.ownCamp).length,1);assert.equal(s.units.filter(u=>u.camper).length,3);});
test('a camp can be called home',()=>{const {g}=town(0,1);g.tribe(0).wood=200;g.vision?.fill?.(2);const {folk}=away(g,2);const r=makeCamp(g,folk.map(u=>u.id));assert.ok(r.accepted,r.reason);assert.equal(leaveOwnCamp(g,r.id),2);assert.ok(folk.every(u=>u.camper===undefined&&u.order==='move'));});
