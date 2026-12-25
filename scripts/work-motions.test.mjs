// Owner, 2026-12-24: "Animation for the grinding stone is terrible, it doesn't really exist." Hands on the tool, tool on the work, loops without a jump, cheap for many people.
import test from 'node:test';import assert from 'node:assert/strict';
import {MOTIONS,WORK_PROPS,motionFrame,motionFor,herdMotion,strike} from '../src/scene/workMotions.ts';
import {boneMatrices,newBoneMatrices,transformPoint,HAND_OFFSET} from '../src/scene/characterRig.ts';
import {newAnimState,stepAnimator} from '../src/scene/characterAnim.ts';
import {partTriangles} from '../src/scene/buildingParts.ts';
import {PRODUCTION_RECIPES} from '../src/game/production.ts';
const hands=f=>{const m=boneMatrices(f.pose,'adult',newBoneMatrices());return {L:transformPoint(m.armL,HAND_OFFSET),R:transformPoint(m.armR,HAND_OFFSET),m};},dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
test('grinding: on the knees, both hands on the handstone, the stone goes far along the quern and back, flour lies at its end',()=>{
 let lo=9,hi=-9;for(let i=0;i<20;i++){const f=motionFrame('grind',i/20),{L,R,m}=hands(f),s=f.props.find(p=>p.id==='handstone');assert.ok(s&&f.props.some(p=>p.id==='quern'));
  for(const h of [L,R]){assert.ok(Math.abs(h[2]-s.at[2])<.06&&Math.abs(h[1]-s.at[1]-.045)<.05,`hand ${h} stone ${s.at}`);assert.ok(Math.abs(h[0])>.06&&Math.abs(h[0])<.2);}
  lo=Math.min(lo,s.at[2]);hi=Math.max(hi,s.at[2]);assert.ok(m.hips[13]<.3,'the hips are down');}
 assert.ok(hi-lo>.2,`stroke ${hi-lo}`);
});
test('every motion: loops without a jump, arms are finite, the hands reach within a hand and a half of where the work is',()=>{
 for(const id of Object.keys(MOTIONS)){const a=hands(motionFrame(id,0)),b=hands(motionFrame(id,.9999));assert.ok(dist(a.L,b.L)<.03&&dist(a.R,b.R)<.03,`${id} jumps`);
  for(let i=0;i<25;i++){const f=motionFrame(id,i/25),h=hands(f);assert.ok([...h.L,...h.R].every(Number.isFinite));assert.ok(f.miss<.23,`${id} at ${i/25}: ${f.miss}`);for(const p of f.props)assert.ok(WORK_PROPS[p.id]&&p.at.every(Number.isFinite));
   for(const q of [h.L,h.R])assert.ok(q[1]>-.02,`${id}: a hand under the ground`);}}
});
test('blows land when the sound is played, with the working end where the work is',()=>{
 assert.equal(strike(.4),1);assert.equal(strike(0),0);
 for(const [id,y] of [['till',.12],['quarry',.4],['smith',.68]]){const f=motionFrame(id,.42),m=boneMatrices(f.pose,'adult',newBoneMatrices()),tip=transformPoint(m.itemR,[0,id==='smith'?.45:.7,0]);assert.ok(tip[1]<y+.12&&tip[2]>.4,`${id} ${tip}`);}
 // both hands on one shaft
 for(const id of ['till','chop','quarry','thresh'])for(const p of [0,.4]){const f=motionFrame(id,p),{L,m}=hands(f),butt=transformPoint(m.itemR,[0,-.2,0]);assert.ok(dist(L,butt)<.2,`${id} ${p} ${dist(L,butt)}`);}
});
test('recipes: grain is ground on a saddle quern, from iron on a rotary quern, and the seen crafts each have their own motion',()=>{
 for(const r of Object.keys(PRODUCTION_RECIPES).filter(r=>/^grindGrain/.test(r)&&!/mill/i.test(r))){assert.equal(motionFor('grind',{recipe:r,era:1}),'grind');assert.equal(motionFor('grind',{recipe:r,era:3}),'grindRotary');}
 const run=(recipe,extra={})=>{const u={id:3,type:'worker',team:0,x:0,y:0,z:0,vx:0,vz:0,facing:0,hp:10,order:'hold',...extra},st=newAnimState(u,0);let f;for(let i=0;i<6;i++)f=stepAnimator(st,u,{time:i*.1,load:0,era:1,project:recipe?{phase:'working',recipe,progress:i*.1}:undefined,farm:extra.farm});return f;};
 const has=(f,...ids)=>ids.every(i=>f.props?.some(p=>p.id===i));
 assert.ok(has(run('grindGrain'),'quern','handstone'));assert.ok(has(run('fleshHide'),'beam','fleshBlade'));assert.ok(has(run('knapFlint'),'core','hammerstone'));assert.ok(has(run('spinWool'),'spindle','distaff'));assert.ok(has(run('weaveCloth'),'loom'));assert.ok(has(run('forgeIronSwords'),'anvil','hotBar'));assert.equal(run('forgeIronSwords').itemR,'hammer');assert.ok(has(run('formClay'),'lump'));assert.ok(has(run('washWool'),'tub'));
 const farm={planted:5,tended:5,ripened:true},node={type:'farm'};assert.equal(run(null,{order:'gather',node,farm}).itemR,'sickle');assert.equal(run(null,{order:'gather',node,farm:{planted:0}}).itemR,'hoe');assert.ok(has(run(null,{order:'gather',node,farm:{planted:5,tended:5}}),'seedBasket'));
 assert.equal(run('grindGrain',{vx:3,vz:0}).clip,'grind');
});
test('cheap: at most four shared things a person, few triangles, and a pose costs microseconds',()=>{
 for(const id of Object.keys(MOTIONS)){const f=motionFrame(id,.3);assert.ok(f.props.length<=4);const tri=f.props.reduce((n,p)=>n+WORK_PROPS[p.id]().reduce((m,q)=>m+partTriangles(q),0),0);assert.ok(tri<900,`${id} ${tri}`);}
 const t=performance.now();for(let i=0;i<20000;i++)motionFrame('grind',i/777);const us=(performance.now()-t)/20;assert.ok(us<400,`${us} us for 1000 people is ${us} ms?`);
});

test('a keeper kneels to milk and to shear, and only then',()=>{
 assert.equal(herdMotion('Milking the goat'),'milk');assert.equal(herdMotion('Shearing the sheep'),'shear');
 assert.equal(herdMotion('Tending the herd'),null);assert.equal(herdMotion(undefined),null);
 const f=motionFrame('milk',.25);assert.ok(f.props.some(p=>p.id==='pail'));assert.ok(f.miss<.1);
});
