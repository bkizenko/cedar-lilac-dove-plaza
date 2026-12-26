import test from 'node:test';
import assert from 'node:assert/strict';
import {buildField,plainField,rosterOf,beginFight} from '../src/game/battleField.ts';
import {byHand,companyFor,companyOf,dropHand,facingOf,guardTurns,handOf,markOf,nextLeader,orderCompany,takeHand,tickCompany} from '../src/game/fighterHands.ts';

const set=()=>{const s=plainField();for(const a of s.armies)a.groups=[{type:'spearman',count:12},{type:'archer',count:4}];return s;};
const field=()=>{const s=set(),g=buildField(s);g.state.paused=false;g.banner=()=>{};return{g,s,r:rosterOf(g)};};
const face=(a,b)=>Math.atan2(-(b.x-a.x),-(b.z-a.z));
const at=(g,u,x,z)=>{u.x=x;u.z=z;u.y=g.height(x,z);u.tx=x;u.tz=z;};
const run=(g,s,each=()=>{})=>{for(let i=0;i<s*20;i++){each();g.step(.05);}};
const still=u=>{u.order='hold';u.dmg=0;u.cd=1e6;};

test('a blow by hand goes to whoever stands before you, at the weapon\'s own reach and pace, and to nobody behind',()=>{
 const {g,r}=field(),me=r.mine.find(u=>u.type==='spearman'),foe=r.theirs[0];for(const u of g.state.units)if(u!==me&&u!==foe)at(g,u,u.x-60,u.z);
 at(g,me,-60,60);at(g,foe,-60,58);still(foe);foe.maxHp=foe.hp=1e5;const h=takeHand(g,me);
 h.yaw=face(me,foe);assert.equal(markOf(g,me,h.yaw),foe);assert.equal(markOf(g,me,h.yaw+Math.PI),null);
 let hits=0,last=foe.hp;h.yaw+=Math.PI;h.strike=true;run(g,2,()=>{h.at=g.state.time;});assert.equal(foe.hp,last,'nothing behind is struck');
 h.yaw=face(me,foe);run(g,6,()=>{h.at=g.state.time;h.yaw=face(me,foe);if(foe.hp<last){hits++;last=foe.hp;}});
 assert.ok(hits>=3&&hits<=6/(me.rof*.7)+2,`${hits} blows in 6 s with a pause of ${me.rof}`);assert.equal(me.order,'hold');assert.ok(Math.abs(Math.cos(me.facing-facingOf(h.yaw))-1)<.01);
});
test('a raised guard turns a blow from the front and none from behind, and no blow is struck from behind it',()=>{
 const {g,r}=field(),me=r.mine[0],foe=r.theirs[0];for(const u of g.state.units)if(u!==me&&u!==foe)at(g,u,u.x-60,u.z);at(g,me,-60,60);at(g,foe,-60,58);const h=takeHand(g,me);h.yaw=face(me,foe);me.facing=facingOf(h.yaw);h.guard=true;
 assert.ok(guardTurns(g,me,foe)<.5);assert.equal(guardTurns(g,me,{x:-60,z:62}),1);
 const blow=guard=>{h.guard=guard;h.at=g.state.time;me.hp=me.maxHp;g.applyCombatDamage(foe.team,me,30,foe.id);return me.maxHp-me.hp;};
 const open=blow(false),shut=blow(true);assert.ok(shut<open*.5&&shut>0,`${shut} of ${open}`);
 still(foe);const hp=foe.hp;h.strike=true;run(g,3,()=>{h.at=g.state.time;h.guard=true;h.yaw=face(me,foe);});assert.equal(foe.hp,hp);
});
test('letting go hands the fighter back to the ordinary rules',()=>{
 const {g,r}=field(),me=r.mine[0],h=takeHand(g,me);h.at=g.state.time;assert.ok(byHand(g,me));run(g,2);assert.ok(!byHand(g,me)&&!handOf(me),'a hand that is gone lets go by itself');
 takeHand(g,me);dropHand(g,me);assert.equal(handOf(me),undefined);assert.equal(me.order,'hold');
});
test('the company follows, holds, forms a line before the leader, charges and falls back',()=>{
 const {g,r}=field();r.theirs.forEach(still);const me=r.mine[0],h=takeHand(g,me),c=companyFor(g,me,r.mine),yaw=0;h.yaw=yaw;assert.equal(c.ids.size,15);
 const mid=()=>{const l=companyOf(g,c);return{x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length};};
 assert.equal(orderCompany(g,c,'follow',yaw),15);const from={...me};
 run(g,9,()=>{h.at=g.state.time;me.x-=.05*3;tickCompany(g,c,Math.PI/2);h.yaw=Math.PI/2;});assert.ok(me.x<from.x-20);assert.ok(Math.hypot(mid().x-me.x,mid().z-me.z)<12,'they came along: '+Math.hypot(mid().x-me.x,mid().z-me.z).toFixed(1));
 orderCompany(g,c,'hold',yaw);const stood=mid();run(g,4,()=>{h.at=g.state.time;me.x+=.05*3;tickCompany(g,c,yaw);});assert.ok(Math.hypot(mid().x-stood.x,mid().z-stood.z)<1.5,'they stay');
 orderCompany(g,c,'line',yaw);run(g,9,()=>{h.at=g.state.time;tickCompany(g,c,yaw);});const foot=companyOf(g,c).filter(u=>u.type==='spearman');assert.ok(foot.every(u=>u.z<me.z+1),'the line stands before the leader (north is -z)');
 assert.ok(orderCompany(g,c,'charge',yaw)>0);const z=mid().z;run(g,5,()=>{h.at=g.state.time;});assert.ok(mid().z<z-8,'they go at the enemy');
 assert.ok(orderCompany(g,c,'back',yaw)>0);const z2=mid().z;run(g,5,()=>{h.at=g.state.time;});assert.ok(mid().z>z2+5,'and come back');
});
test('when the leader falls the nearest of the company takes over; those who ran do not',()=>{
 const {g,r}=field(),me=r.mine[0],c=companyFor(g,me,r.mine),near=companyOf(g,c).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z));
 near[0].rout={since:0,feltAt:0,x:0,z:0,why:'x'};assert.equal(nextLeader(g,c),near[1]);for(const u of near)u.hp=0;assert.equal(nextLeader(g,c),null);
});
test('an archer by hand shoots at the one in the middle of the view, not at the nearest',()=>{
 const {g,r}=field(),me=r.mine.find(u=>u.type==='archer'),[a,b]=r.theirs;for(const u of r.theirs)at(g,u,140,140);at(g,me,-60,60);at(g,a,-66,50);at(g,b,-60,44);still(a);still(b);
 const h=takeHand(g,me);h.yaw=face(me,b);assert.equal(markOf(g,me,h.yaw),b);h.strike=true;const n=g.state.projectiles.length;g.step(.05);assert.ok(g.state.projectiles.length>n);
});
