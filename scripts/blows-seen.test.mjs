import test from 'node:test';import assert from 'node:assert/strict';
import {seeFight,blowOn,sideOf,fallOf} from '../src/scene/blows.ts';
import {DeathTracker,CORPSE_RULES} from '../src/scene/characterAnim.ts';
import {LooseHorses,LOOSE} from '../src/scene/looseHorses.ts';
import {MOTIONS,sample} from '../src/scene/human/motions.ts';
import {newPose} from '../src/scene/human/skeleton.ts';
import {solveBlock,blockJoints,BLOCK_FLOATS} from '../src/scene/block/frame.ts';
test('a blow is seen from the side it came from, and the body goes the other way',()=>{
 const at={x:0,z:0},from=(x,z)=>{seeFight('fight:hit',at,{id:7,from:{x,z},weapon:'sword',target:'flesh'});return blowOn(7);};
 // facing +z: +x is the person's left
 assert.equal(sideOf(from(0,2),0),'front');assert.equal(sideOf(from(0,-2),0),'back');assert.equal(sideOf(from(2,0),0),'left');assert.equal(sideOf(from(-2,0),0),'right');
 assert.equal(fallOf(from(0,2),0),'fallBack');assert.equal(fallOf(from(0,-2),0),'fallForward');assert.equal(fallOf(from(2,0),0),'fallRight');
 seeFight('fight:fall',at,{id:7});assert.equal(blowOn(7).kind,'fall');assert.equal(sideOf(blowOn(7),0),'left','a fall keeps the side of the last blow');
 seeFight('fight:hurt',at,{team:1});assert.equal(blowOn(7).kind,'fall','a mere cry marks nobody');
});
test('the fallen of a fight stay until it is over; whoever ran off the field leaves no body',()=>{
 const T=new DeathTracker(),U=(id,o={})=>({id,type:'spearman',team:0,x:id,y:0,z:0,vx:0,vz:0,facing:0,hp:10,order:'attack',...o}),down=new Set();T.fell=id=>down.has(id);
 T.see(U(1),10,1,'k','adult');T.see(U(2,{rout:{since:1}}),10,1,'k','adult');T.see(U(3,{rout:{since:1}}),10,1,'k','adult');T.see(U(4),10,1,'k','adult');down.add(1);down.add(3);T.fightAt=10;
 assert.deepEqual(T.sweep(new Set([4]),10.1).sort(),[1,3]);
 for(let t=11;t<200;t+=1){T.fightAt=t;T.see(U(4),t,1,'k','adult');T.sweep(new Set([4]),t);}assert.equal(T.corpses.length,2,'the fight goes on: both still lie there');assert.equal(T.pose(T.corpses[0],199).sink,0);
 T.sweep(new Set([4]),199+CORPSE_RULES.afterFight+CORPSE_RULES.sinkSeconds+1);assert.equal(T.corpses.length,0);
});
test('horses without riders: some fall, the others run off, and only when the rider was struck down',()=>{
 const L=new LooseHorses(),r=id=>({id,x:0,y:0,z:id,facing:0,scale:1,species:'horse',cloth:'#224488',vx:0,vz:0}),all=Array.from({length:40},(_,i)=>r(i+1));L.step(all,1,()=>null,()=>0);
 L.step([],1.1,id=>id<=30?{x:0,z:1}:null,()=>0);assert.equal(L.list.length,30);const down=L.list.filter(l=>l.down).length;assert.ok(down>4&&down<24,`${down} went down`);
 for(let t=1.2;t<12;t+=.1)L.step([],t,()=>null,()=>0);for(const l of L.list)if(l.down)assert.equal(l.x,0);else assert.ok(Math.hypot(l.x,l.z-l.id)>25,'it ran');
 L.step([],12+LOOSE.seconds*4-300+.1,()=>null,()=>0);
});
test('the wounded lie on the ground, not in it and not above it',()=>{
 const p=newPose(),out=new Float32Array(BLOCK_FLOATS);
 for(const id of ['hurtBack','hurtSide','hurtCall','hurtCrawl'])for(let k=0;k<12;k++){sample(p,id,k/12);solveBlock(p,'adult',out,0,0);const hip=blockJoints[0][10],head=blockJoints[2][10];assert.ok(MOTIONS[id].low);assert.ok(hip>.05&&hip<.24,`${id} hips ${hip.toFixed(2)}`);assert.ok(head>.03&&head<(id==='hurtCall'?.75:.42),`${id} head ${head.toFixed(2)}`);for(const j of [9,12])assert.ok(blockJoints[j][10]>-.05&&blockJoints[j][10]<.45,`${id} foot ${blockJoints[j][10].toFixed(2)}`);}
});
