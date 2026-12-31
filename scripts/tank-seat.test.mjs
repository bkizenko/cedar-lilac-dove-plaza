// The player in a tank: tracks, turret and gun, and no spear in his hand.
import test from 'node:test';import assert from 'node:assert/strict';import {buildField,plainField,setEnemy,rosterOf} from '../src/game/battleField.ts';import {crush,fireSeat,hatchOf,sit,steer} from '../src/game/tankSeat.ts';import {heldThings,takeHand} from '../src/game/fighterHands.ts';import {artOf} from '../src/ui/soldiers/troopArt.tsx';
const army=o=>({skill:2,groups:Object.entries(o).map(([type,count])=>({type,count}))});
const field=()=>{const set={...plainField(),age:7,armies:[army({tank:1}),army({boltRifle:12})],enemy:'still'},g=buildField(set);g.fieldPlace='field1';setEnemy(g,set);const r=rosterOf(g),u=r.mine[0];takeHand(g,u);return{g,u,r,s:sit(u)};};
test('the hand holds a tank gun, and the troop card shows a tank',()=>{const {g,u}=field();assert.deepEqual(heldThings(g,u).map(t=>t.name),['Tank gun']);assert.equal(artOf('tank'),'tank');for(const k of ['shotgun','rocketLauncher','submachineGun','boltRifle'])assert.notEqual(artOf(k),'spear',k);});
test('it gathers way, turns on its tracks, and the turret comes round after the look',()=>{
 const {g,u,s}=field();s.hull=0;u.facing=0;let far=0;for(let i=0;i<60;i++){const p=steer(g,u,s,0,1,0,.05);far+=Math.hypot(p.x,p.z);}assert.ok(far>4&&far<20,'three seconds '+far);
 const f=u.facing;steer(g,u,s,2,0,0,.05);assert.ok(u.facing-f>0&&u.facing-f<.2,'not in a jerk');for(let i=0;i<40;i++)steer(g,u,s,2,0,1,.05);assert.ok(Math.abs(u.facing-2)<.01);assert.ok(Math.abs(s.hull)>.8,'D turns the hull');assert.ok(hatchOf(g,u,s).y>2);
});
test('the gun goes off where the turret points and loads again; whoever stays before the tracks is run over',()=>{
 const {g,u,r,s}=field(),foe=r.theirs[0];r.theirs.forEach((o,i)=>{o.x=u.x+(i%4)*.8-1.2;o.z=u.z-30-(i>>2)*.8;o.y=g.height(o.x,o.z);});u.facing=Math.PI;u.cd=0;g.state.time+=.05;const e=hatchOf(g,u,s),eye={x:e.x,y:g.height(u.x,u.z)+e.y,z:e.z};
 assert.ok(fireSeat(g,u,s,eye,Math.atan2(-2,30)));const hit=r.theirs.filter(o=>o.hp<o.maxHp).length;assert.ok(hit>=4&&r.theirs.filter(o=>o.hp<o.maxHp*.2).length>=2,'struck '+hit);assert.equal(fireSeat(g,u,s,eye,0),false,'it has to be loaded');
 const last=r.theirs.find(o=>o.hp>0)??foe;last.hp=last.maxHp;s.hull=0;s.v=4;last.x=u.x;last.z=u.z+1.8;g.state.time+=.05;for(let i=0;i<5&&last.hp>0;i++){last.x=u.x;last.z=u.z+1.8;g.state.time+=.05;assert.ok(crush(g,u,s)>=1);}assert.ok(last.hp<=0,'under the tracks '+last.hp);
});
