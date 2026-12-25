import test from 'node:test';
import assert from 'node:assert/strict';
import {buildField,plainField,rosterOf} from '../src/game/battleField.ts';
import {BY_HAND,HAND_RULES,aimPoint,byHand,dropHand,drawnOf,eyeOf,handOf,handToWork,heldThings,leap,noticeShare,pressStrike,releaseStrike,sheathe,takeHand,takeThing,tickLeap} from '../src/game/fighterHands.ts';
import {shoulderEye,stride,trunksNear} from '../src/game/walkMove.ts';
import {lookedAt,doDeed} from '../src/game/walkTarget.ts';
import {windOf} from '../src/game/running.ts';
import {arrowsOf} from '../src/game/arms/quiver.ts';
import {alongCut,HAND_POSES} from '../src/scene/walkerHands.ts';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

const field=()=>{const s=plainField();for(const a of s.armies)a.groups=[{type:'spearman',count:12},{type:'archer',count:4}];const g=buildField(s);g.state.paused=false;g.banner=()=>{};return{g,r:rosterOf(g)};};
const face=(a,b)=>Math.atan2(-(b.x-a.x),-(b.z-a.z));
const at=(g,u,x,z)=>{u.x=x;u.z=z;u.y=g.height(x,z);u.tx=x;u.tz=z;};
const run=(g,s,each=()=>{})=>{for(let i=0;i<s*20;i++){each();g.step(.05);}};
const duel=type=>{const {g,r}=field(),me=r.mine.find(u=>u.type===type),foe=r.theirs.find(u=>u.type==='spearman');g.state.units=[me,foe]; /* only these two: others walk up and join in */ at(g,me,-60,60);at(g,foe,-60,type==='archer'?46:58);foe.order='hold';foe.dmg=0;foe.cd=1e6;const h=takeHand(g,me);h.yaw=face(me,foe);h.at=g.state.time;return{g,me,foe,h};};
const village=()=>{const g=new Game();g.reset(7);if(g.awaitingStart)g.enterIsland();g.state.paused=false;g.banner=()=>{};return g;};

test('a click strikes at once and once; a held button strikes harder, throws the foe back and costs more breath',()=>{
 const blow=hold=>{const {g,me,foe,h}=duel('spearman');assert.equal(pressStrike(g,me),'ready');if(hold)run(g,.6,()=>{h.at=g.state.time;});const hp=foe.hp,z=foe.z,air=windOf(g,me);assert.ok(releaseStrike(g,me));const got=hp-foe.hp,back=z-foe.z,cost=air-windOf(g,me);run(g,3,()=>{h.at=g.state.time;});assert.equal(foe.hp,hp-got,'no second blow by itself');return{got,back,cost};};
 const light=blow(false),heavy=blow(true);assert.ok(light.got>0);assert.ok(heavy.got>light.got*1.4,`${heavy.got} against ${light.got}`);assert.ok(heavy.back>.5&&light.back<.3);assert.ok(heavy.cost>light.cost*2);
});
test('a bow is drawn and loosed: a real arrow leaves the quiver, flies to where the eye looks, and a mere tap sends none',()=>{
 const {g,me,foe,h}=duel('archer'),n=arrowsOf(me);pressStrike(g,me);assert.equal(releaseStrike(g,me),false,'a tap');assert.equal(arrowsOf(me),n);
 let hits=0;const eye=()=>{const e=eyeOf(me,h),d=Math.hypot(foe.x-me.x,foe.z-me.z);h.at=g.state.time;h.yaw=face(me,foe);h.pitch=Math.atan2(foe.y+1-e.y,d);};
 for(let k=0;k<8;k++){run(g,1.6,eye);foe.hp=foe.maxHp;at(g,foe,-60,46);eye();pressStrike(g,me);run(g,1.2,eye);assert.equal(drawnOf(g,me),1);const p=g.state.projectiles.length;assert.ok(releaseStrike(g,me));assert.equal(g.state.projectiles.length,p+1);run(g,1.2,eye);if(foe.hp<foe.maxHp)hits++;}
 assert.equal(arrowsOf(me),n-8);assert.ok(hits>=4,`${hits} of 8 at 14 m went home`);
 h.yaw+=Math.PI/2;run(g,1.6,()=>{h.at=g.state.time;});pressStrike(g,me);run(g,1.2,()=>{h.at=g.state.time;});assert.ok(releaseStrike(g,me),'also at nobody');foe.hp=foe.maxHp;assert.equal(g.state.projectiles.at(-1).target,null);run(g,3,()=>{h.at=g.state.time;}); /* kept in hand: left alone the archer shoots by itself */assert.equal(foe.hp,foe.maxHp);
});
test('a weapon put away neither strikes nor guards; the first click takes it out',()=>{
 const {g,me,foe,h}=duel('spearman');sheathe(me);assert.equal(h.out,false);const hp=foe.hp;assert.equal(pressStrike(g,me),'drawn');releaseStrike(g,me);assert.equal(foe.hp,hp);assert.equal(pressStrike(g,me),'ready');
 const l=heldThings(g,me);assert.ok(l.length>=2);takeThing(g,me,l.length-1);assert.equal(h.out,false);takeThing(g,me,0);assert.equal(h.out,true);
});
test('a leap goes up and comes down, and costs breath',()=>{
 const {g,me,h}=duel('spearman'),air=windOf(g,me);assert.ok(leap(g,me));assert.equal(leap(g,me),false,'not twice');let top=0,n=0;while(!tickLeap(me,1/60)&&n++<200)top=Math.max(top,h.lift);assert.ok(top>.5&&top<1.1,String(top));assert.equal(h.lift,0);assert.ok(windOf(g,me)<air);
});
test('whoever goes crouched is noticed late',()=>{
 const {g,me,foe,h}=duel('spearman');at(g,foe,-60,45);foe.order='attack';assert.equal(g.acquireTarget(foe,24),me);h.crouch=true;assert.equal(noticeShare(me),HAND_RULES.unseen);assert.notEqual(g.acquireTarget(foe,24),me);at(g,foe,-60,54);assert.equal(g.acquireTarget(foe,24),me);
});
test('walking slides along a wall and round a trunk and never ends inside one',()=>{
 const g=village(),u=g.state.units.find(u=>u.team===0&&u.type==='worker'),tree=g.state.trees.filter(t=>t.amount>0&&g.exploredAt(t.x,t.z)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).find(t=>g.walkable(t.x-4,t.z)&&g.walkable(t.x+4,t.z));
 u.x=tree.x-3;u.z=tree.z+.1;u.y=g.travelHeight(u.x,u.z);const trunks=trunksNear(g,u.x,u.z);let near=9;for(let i=0;i<120;i++){stride(g,u,.08,0,0,trunks);for(const t of trunks)near=Math.min(near,Math.hypot(t.x-u.x,t.z-u.z)-t.r);}
 assert.ok(near>=0,'inside a trunk by '+near);assert.ok(u.x>tree.x+1,`stuck at ${(u.x-tree.x).toFixed(2)}`);
});
test('the eye over the shoulder comes forward rather than into the ground',()=>{
 const {g}=field(),x=-60,z=60,eye={x,y:g.height(x,z)+1.6,z};const level=shoulderEye(g,eye,0,0,[]),up=shoulderEye(g,eye,0,1.2,[]);assert.ok(level.back>2.5);assert.ok(up.y>g.height(up.x,up.z)+.2);assert.ok(up.back<level.back);
 const tree=shoulderEye(g,eye,0,0,[{x:x+.6,z:z+1.5,r:.4}]);assert.ok(tree.back<1.2);
});
test('a villager walked by hand keeps the trade and goes back to work; a save made on the way leaves nobody standing for ever',()=>{
 const g=village(),u=g.state.units.find(u=>u.team===0&&u.type==='worker'&&!u.maturesAt);const h=takeHand(g,u);for(let i=0;i<20;i++){h.at=g.state.time;g.step(.05);}assert.equal(u.workReason,BY_HAND);assert.equal(u.order,'hold');
 const again=decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))),same=again.state.units.find(o=>o.id===u.id);assert.equal(same.workReason,BY_HAND,'the save is made in the middle of the walk');again.state.paused=false;again.banner=()=>{};run(again,1);assert.notEqual(same.workReason,BY_HAND);assert.notEqual(same.order,'hold','after loading they live on');
 dropHand(g,u);run(g,1);assert.notEqual(u.workReason,BY_HAND);assert.notEqual(u.order,'hold');assert.equal(handOf(u),undefined);
 takeHand(g,u);run(g,2);assert.ok(!byHand(g,u)&&u.workReason!==BY_HAND,'a hand that is gone lets go');
 // as after loading: the words without the hand
 u.order='hold';u.workReason=BY_HAND;run(g,.2);assert.notEqual(u.workReason,BY_HAND);
});
test('E on a tree is the ordinary felling: the same order, the same wood',()=>{
 const g=village(),u=g.state.units.find(u=>u.team===0&&u.type==='worker'&&!u.maturesAt),t=g.state.trees.filter(t=>t.amount>0&&g.exploredAt(t.x,t.z)&&g.walkable(t.x-2,t.z)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];
 u.x=t.x-1.6;u.z=t.z;u.y=g.travelHeight(u.x,u.z);u.carry=0;u.carryType=null;const h=takeHand(g,u);h.yaw=face(u,t);h.at=g.state.time;const seen=lookedAt(g,u,eyeOf(u,h),h.yaw,0);assert.equal(seen?.deed,'chop',JSON.stringify(seen?.word));
 const others=g.state.units.filter(o=>o!==u).map(o=>o.order+o.node?.id).join();assert.ok(doDeed(g,u,seen,()=>handToWork(u)));assert.equal(u.order,'gather');assert.equal(u.node,seen.node);assert.equal(g.state.units.filter(o=>o!==u).map(o=>o.order+o.node?.id).join(),others,'nobody else is told anything');
 run(g,40,()=>{h.at=g.state.time;});assert.ok(u.carry>0||u.order==='return'||g.tribe(0).wood>0);
});
test('the hand passes through the blow and comes back to rest',()=>{const H=HAND_POSES.blade;assert.deepEqual(alongCut(H.cut,0,H.rest,.28),H.cut[0][1]);const end=alongCut(H.cut,2,H.rest,.28);for(let i=0;i<6;i++)assert.ok(Math.abs(end[i]-H.rest[i])<1e-9);});
test('the eye rests on a foe before it, not on one behind a hill',()=>{const {g,me,foe,h}=duel('archer');const e=eyeOf(me,h);assert.equal(aimPoint(g,me,e,h.yaw,Math.atan2(foe.y+1-e.y,14)).unit,foe);assert.equal(aimPoint(g,me,e,h.yaw,-.6).unit,undefined);});
