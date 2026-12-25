import test from 'node:test';import assert from 'node:assert/strict';
const S=await import('../src/scene/human/skeleton.ts'),M=await import('../src/scene/human/motions.ts'),G=await import('../src/scene/human/gait.ts'),F=await import('../src/scene/block/frame.ts'),R=await import('../src/scene/characterRig.ts');
const out=new Float32Array(F.BLOCK_FLOATS),pose=S.newPose();
const put=(j,p)=>[0,1,2].map(r=>out[j*12+r*4]*p[0]+out[j*12+r*4+1]*p[1]+out[j*12+r*4+2]*p[2]+out[j*12+r*4+3]);
test('block people keep the proportions of the shared rig: at rest every joint is where the rig has it',()=>{
 for(const cls of ['adult','child','leader','soldier']){const c=R.BODY_CLASSES[cls];S.rest(pose);F.solveBlock(pose,cls,out);
  const near=(a,b,d,what)=>assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<d*c.scale,`${cls} ${what} ${a.map(x=>x.toFixed(3))} ${b}`),s=c.scale;
  near(put(F.K.head,[0,1.19,0]),[0,(.93+.26*c.head)*s,0],.03,'crown');near(put(F.K.chest,[.24,.86,0]),[.24*c.width*s,.86*s,0],.03,'shoulder');near(put(F.K.footL,[.083,0,0]),[.083*s,0,0],.03,'foot');near(put(F.K.shinL,[.083,.285,0]),[.083*s,.285*s,0],.05,'knee');near(put(F.K.foreL,[.24,.485,.045]),[.25*c.width*s,.49*s,.04*s],.07,'hand');}
});
test('block people: every motion is finite, feet reach their places, two fists stay on one shaft',()=>{
 for(const id of Object.keys(M.MOTIONS))for(let i=0;i<24;i++){M.sample(pose,id,i/24);const r=F.solveBlock(pose,'adult',out);for(const v of out)assert.ok(Number.isFinite(v),id);assert.ok(r.missFoot<.07,`${id} foot ${r.missFoot.toFixed(3)}`);}
 for(const id of ['chop','till','quarry'])for(let i=0;i<24;i++){M.sample(pose,id,i/24);const r=F.solveBlock(pose,'adult',out),a=r.toolR,d=[9,10,11].map(k=>r.toolL[k]-a[k]),t=d[0]*a[3]+d[1]*a[4]+d[2]*a[5],off=Math.hypot(d[0]-t*a[3],d[1]-t*a[4],d[2]-t*a[5]);assert.ok(off<.17,`${id} ${i} ${off.toFixed(3)}`);}
});
test('block people: a standing foot does not slide',()=>{
 const {BLOCK_STEP}={BLOCK_STEP:(F.SIZE.hip-F.SIZE.ankle)/.856};
 for(const v of [.8,1.3,2,3.5,5]){const L=G.strideAt(v),d=G.dutyAt(v);let px=null,worst=0;for(let i=0;i<=40;i++){const q=.14*d+i/40*.42*d;G.gait(pose,{phase:q,speed:v});F.solveBlock(pose,'adult',out);const z=F.blockJoints[F.K.footL][11]+q*L*BLOCK_STEP;if(px!==null)worst=Math.max(worst,Math.abs(z-px));px=z;}assert.ok(worst<.012,`v ${v}: ${worst}`);}
});
let T=null;try{T=await import('three');}catch{}
test('block people: a thousand in mixed dress take a dozen shapes, nobody falls back',{skip:T?false:'no three'},async()=>{
 const A=await import('../src/scene/peopleAdapter.ts'),{Game}=await import('../src/game/sim.ts'),g=new Game();g.reset(42);g.enterIsland();const ad=new A.PeopleAdapter(new T.Scene());assert.equal(ad.set,'rig');
 const cam=new T.Vector3(),c=g.state.units.find(u=>u.hp>0);cam.set(c.x,c.y+30,c.z+40);const base=g.state.units.slice(),types=['worker','worker','spearman','archer','swordsman'];
 while(g.state.units.length<1000){const i=g.state.units.length,a=i*2.4,r=1.1*Math.sqrt(i);g.state.units.push({...base[i%base.length],id:90000+i,type:types[i%5],team:i%3,x:c.x+Math.cos(a)*r,z:c.z+Math.sin(a)*r,vx:3,vz:0,order:'move',garment:{item:['lightClothes','skinClothes','woolCoat','hideCoat'][i%4],condition:.9}});}
 const frame=()=>{ad.begin(g,cam,'high',true,g.state.units);let n=0;for(const u of g.state.units)if(ad.write(u,[1.65,1.65,1.65],0,u.facing,1))n++;ad.end(g);return n;};
 assert.equal(frame(),1000);for(let i=0;i<8;i++)frame();let t=performance.now();for(let i=0;i<30;i++){g.state.time+=1/60;for(const u of g.state.units)u.x+=.05;frame();}t=(performance.now()-t)/30;assert.ok(ad.active);
 const s=ad.layer.stats,b=ad.layer.stage.blocks.stats;console.log(`1000 block people: ${t.toFixed(1)} ms a frame, ${s.draws} draws (${b.draws} for bodies), ${Math.round(s.triangles/1000)}k triangles, ${b.blocks} blocks, ${b.parts} kinds of block, tiers ${s.tiers}`);assert.ok(b.draws<=18);assert.ok(s.draws<60);ad.dispose();
});
test('block people: a paused village draws the same each frame, writes nothing to the game, and leaves nothing behind',{skip:T?false:'no three'},async()=>{
 const A=await import('../src/scene/peopleAdapter.ts'),{Game}=await import('../src/game/sim.ts'),{encodeGame}=await import('../src/game/persistence.ts'),g=new Game();g.reset(42);g.enterIsland();const before=JSON.stringify(encodeGame(g)),scene=new T.Scene(),ad=new A.PeopleAdapter(scene),c=g.state.units.find(u=>u.hp>0),cam=new T.Vector3(c.x,c.y+5,c.z+10);
 const frame=()=>{const living=g.state.units.filter(u=>u.hp>0);ad.begin(g,cam,'low',true,living);for(const u of living)ad.write(u,[1.65,1.65,1.65],0,u.facing,1);ad.end(g);return {...ad.layer.stage.blocks.stats};};
 let near=frame();for(let i=0,same=0;same<8;i++){assert.ok(i<400,'everybody gets their own clothes in time');const f=frame();same=f.parts===near.parts&&f.blocks===near.blocks?same+1:0;near=f;}assert.ok(near.blocks>0);for(let i=0;i<3;i++)assert.deepEqual(frame(),near);cam.set(c.x,c.y+200,c.z+300);for(let i=0;i<3;i++)frame();assert.ok(frame().triangles<near.triangles);
 assert.equal(JSON.stringify(encodeGame(g)),before);let gone=0,n=0;ad.layer.stage.blocks.root.traverse(o=>{if(o.geometry){n++;o.geometry.addEventListener('dispose',()=>gone++);}});ad.dispose();ad.dispose();assert.equal(gone,n);assert.equal(scene.children.length,0);
});
