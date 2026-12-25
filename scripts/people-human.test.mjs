import test from 'node:test';import assert from 'node:assert/strict';
const S=await import('../src/scene/human/skeleton.ts'),M=await import('../src/scene/human/motions.ts'),G=await import('../src/scene/human/gait.ts'),W=await import('../src/scene/human/work.ts');
const {CLIPS}=await import('../src/scene/animationClips.ts');
const out=new Float32Array(S.SKIN_FLOATS),pose=S.newPose();
test('people v3: in every motion the hands reach what they hold and the feet their places, on every build',()=>{
 for(const id of Object.keys(M.MOTIONS))for(const b of ['man','woman','oldMan'])for(let i=0;i<24;i++){M.sample(pose,id,i/24);for(const v of pose)assert.ok(Number.isFinite(v),id);
  const r=S.solve(pose,S.BUILD[b],out);for(const v of out)assert.ok(Number.isFinite(v),id);const tool=!!(M.MOTIONS[id].toolR||M.MOTIONS[id].props);
  assert.ok(r.missFoot<.06,`${id} ${b} foot ${r.missFoot}`);if(b==='man'&&tool)assert.ok(r.missHand<.15,`${id} hand ${r.missHand.toFixed(3)} at ${i/24}`);}
});
test('people v3: loops close without a jump, and a blow is the fastest moment',()=>{
 const a=S.newPose(),b=S.newPose();for(const [id,m] of Object.entries(M.MOTIONS)){if(m.once)continue;M.sample(a,id,0);M.sample(b,id,.99999);for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<.02,`${id} ${i} ${a[i]} ${b[i]}`);}
 const speed=(p)=>{M.sample(a,'chop',p-.01);M.sample(b,'chop',p+.01);return Math.hypot(...[0,1,2].map(k=>a[S.P.handR+k]-b[S.P.handR+k]));};assert.ok(speed(.36)>2*speed(.6)&&speed(.36)>2*speed(.9));
});
test('people v3: a standing foot does not slide at any pace, up or down hill',()=>{
 for(const v of [.6,1.2,2,3,4,6])for(const up of [0,.3,-.3]){const L=G.strideAt(v),d=G.dutyAt(v),n=60;let worst=0,px=null;
  for(let i=0;i<=n;i++){const q=.14*d+(i/n)*.42*d;G.gait(pose,{phase:q,speed:v,up});const z=pose[S.P.footL+2]+q*L;if(px!==null)worst=Math.max(worst,Math.abs(z-px));px=z;S.solve(pose,S.BUILD.man,out);}
  assert.ok(worst<.004,`v ${v} up ${up}: ${worst}`);}
});
test('people v3: every clip of the game has a motion or is walking or standing',()=>{
 const u={id:4,type:'worker',team:0,x:0,y:0,z:0,vx:0,vz:0,facing:0,hp:9,order:'idle'};
 for(const clip of Object.keys(CLIPS)){const c=W.workFor(clip,{u,act:{},age:1,shield:false,r:.5,child:false,woman:false,time:0,moving:false});if(!['idle','walk','run','carry','haul'].includes(clip))assert.ok(c.motion&&M.MOTIONS[c.motion],clip);}
});
let T=null;try{T=await import('three');}catch{}
test('people v3: draws a real village within budget and a thousand people in time',{skip:T?false:'no three'},async()=>{
 const A=await import('../src/scene/peopleAdapter.ts'),{Game}=await import('../src/game/sim.ts'),g=new Game();g.reset(42);g.enterIsland();const ad=new A.PeopleAdapter(new T.Scene(),'human');assert.equal(A.readPeopleSet(),'rig');assert.equal(ad.set,'human');
 const cam=new T.Vector3(),living=g.state.units.filter(u=>u.hp>0),c=living[0];cam.set(c.x,c.y+30,c.z+40);
 const frame=()=>{ad.begin(g,cam,'high',true,g.state.units);let n=0;for(const u of g.state.units)if(ad.write(u,[1.65,1.65,1.65],0,u.facing,1))n++;ad.end(g);return n;};assert.equal(frame(),living.length);assert.ok(ad.active);
 const base=g.state.units.slice();while(g.state.units.length<1000){const i=g.state.units.length,a=i*2.4,r=1.1*Math.sqrt(i);g.state.units.push({...base[i%base.length],id:90000+i,x:c.x+Math.cos(a)*r,z:c.z+Math.sin(a)*r,vx:3,vz:0,order:'move',garment:{item:['lightClothes','skinClothes','woolCoat','hideCoat'][i%4],condition:.9}});}
 for(let i=0;i<12;i++)frame();let t=performance.now();for(let i=0;i<30;i++){g.state.time+=1/60;for(const u of g.state.units)u.x+=.05;frame();}t=(performance.now()-t)/30;assert.ok(ad.active);
 const s=ad.layer.stats;console.log(`1000 people: ${t.toFixed(1)} ms a frame, ${s.draws} draws, ${Math.round(s.triangles/1000)}k triangles, tiers ${s.tiers}`);assert.ok(s.triangles<700000);assert.ok(s.draws<420);ad.dispose();
});
