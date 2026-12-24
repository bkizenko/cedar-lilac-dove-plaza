import test from'node:test';import assert from'node:assert/strict';import{registerHooks}from'node:module';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('@/'))return next(new URL(`../src/${specifier.slice(2)}.ts`,import.meta.url).href,context);return next(specifier,context);}});
import*as THREE from'three';const{WorldView}=await import('../src/scene/world.ts');import{FixedOrbitCameraCollision,FIXED_ORBIT_RULES as R}from'../src/scene/fixedOrbitCollision.ts';
function view(ground,{x=0,z=0,dist=14,pitch=.38,yaw=Math.PI/2}={}){return{pan:{x:0,z:0},mapSize:ground.size,look:new THREE.Vector3(x,0,z),tmpCam:new THREE.Vector3(),yaw,pitch,dist,camera:new THREE.PerspectiveCamera(38,1.7,.5,860),cameraGround:ground,cameraGroundRevision:()=>1,cameraCollision:new FixedOrbitCameraCollision()};}
function update(v,dt=1/60){WorldView.prototype.updateCamera.call(v,dt);const direction=v.camera.getWorldDirection(new THREE.Vector3()),pitch=Math.atan2(-direction.y,Math.hypot(direction.x,direction.z));assert.ok(Math.abs(pitch-v.pitch)<1e-10,'actual rendered pitch matches accepted manual pitch');for(let iz=-1;iz<=1;iz++)for(let ix=-1;ix<=1;ix++){const x=v.camera.position.x+ix*.5,z=v.camera.position.z+iz*.5;if(Math.abs(x)<=v.mapSize/2&&Math.abs(z)<=v.mapSize/2)assert.ok(v.camera.position.y-v.cameraGround.height(x,z)>=R.minimumEyeClearance-1e-9,'physical eye/near-plane footprint remains above terrain');}return v;}
test('actual WorldView flat zoom keeps exact pitch/yaw and rigid orbit at every zoom',()=>{for(const pitch of[.2,.38,1.1]){const v=view({size:1040,height:()=>4},{pitch});for(const dist of[14,58,230,80,20,230,14]){v.dist=dist;update(v);assert.equal(v.dist,dist);assert.equal(v.pitch,pitch);assert.equal(v.yaw,Math.PI/2);assert.ok(Math.abs(v.camera.position.y-(v.look.y+1.2+Math.sin(pitch)*dist))<1e-10);}}});
test('mountain blocks zoom sweep without tilting, lifting, or accumulating wheel tunnelling; zoom back works',()=>{const ground={size:1040,height:(x)=>Math.max(0,60*(1-Math.abs(x-30)/6))},v=update(view(ground));for(let i=0;i<16;i++){v.dist=58;update(v);assert.ok(v.camera.position.x<30);assert.equal(v.pitch,.38);assert.equal(v.yaw,Math.PI/2);assert.ok(v.dist<58);assert.ok(v.dist>=14);}v.dist=14;update(v);assert.equal(v.dist,14);});
test('mountain stops direct and repeated keyboard pans; reverse pan resumes with same view angle',()=>{const ground={size:1040,height:x=>Math.max(0,80*(1-Math.abs(x)/8))},v=update(view(ground,{x:-40}));for(let i=0;i<12;i++){v.look.x=20;update(v);assert.ok(v.look.x<0);assert.equal(v.dist,14);assert.equal(v.pitch,.38);}const stopped=v.look.x;v.pan.z=-1;for(let i=0;i<40;i++)update(v,.1);assert.ok(Math.abs(v.look.x-stopped)<.01);v.pan.z=1;for(let i=0;i<12;i++)update(v,.1);assert.ok(v.look.x<stopped-2);assert.equal(v.pitch,.38);});
test('explicit manual yaw/pitch changes remain available and later zoom does not alter them',()=>{const v=update(view({size:1040,height:()=>4}));v.yaw+=.3;v.pitch=.7;update(v);assert.equal(v.yaw,Math.PI/2+.3);assert.equal(v.pitch,.7);v.dist=80;update(v);assert.equal(v.pitch,.7);assert.equal(v.yaw,Math.PI/2+.3);});
test('cold/restored pose inside hill finds a bounded same-angle safe distance rather than clipped or overhead view',()=>{const ground={size:1040,height:x=>Math.max(0,60*(1-Math.abs(x-30)/6))};for(let i=0;i<2;i++){const v=update(view(ground,{dist:32}));assert.ok(v.dist<32);assert.ok(v.dist>=14);assert.equal(v.pitch,.38);assert.equal(v.yaw,Math.PI/2);assert.ok(v.cameraCollision.diagnostics().heightQueries<=R.maximumHeightQueries);}});
test('terrain revision revalidates physical eye and stationary paused view returns to zero queries',()=>{let raised=false,queries=0,revision=1;const ground={size:1040,height:x=>{queries++;return raised?Math.max(0,80*(1-Math.abs(x-53.8)/6)):0;}},v=view(ground,{dist:58});v.cameraGroundRevision=()=>revision;update(v);raised=true;revision++;update(v);assert.equal(v.pitch,.38);assert.ok(v.dist<58);update(v);const before=queries;for(let i=0;i<30;i++)WorldView.prototype.updateCamera.call(v,0);assert.equal(queries,before,'stationary collision resolver performs zero queries');});
test('impossible same-angle cold pose explicitly rejects rather than inventing full clearance',()=>{const cache=new FixedOrbitCameraCollision(),ground={size:1040,height:(x,z)=>Math.hypot(x,z)<1?0:1000},result=cache.resolve(ground,{x:0,z:0,distance:58,yaw:Math.PI/2,pitch:.38});assert.equal(result.pose,null);assert.equal(result.blocked,true);assert.ok(result.heightQueries<=R.maximumHeightQueries);});

test('actual WorldView native mountain pan and zoom preserve rendered pitch without terrain edits',async()=>{const{Game}=await import('../src/game/sim.ts');const g=new Game();g.reset(42,18,{size:1040,layout:'continents'});g.enterIsland();const before=g.world.heights.slice(),n=Math.round(Math.sqrt(before.length));let peak=-Infinity,index=0;for(let i=0;i<before.length;i++){const x=-g.world.size/2+(i%n)*g.world.size/(n-1),z=-g.world.size/2+Math.floor(i/n)*g.world.size/(n-1);if(Math.abs(x)>g.world.size/2-80||Math.abs(z)>g.world.size/2-80)continue;if(before[i]>peak){peak=before[i];index=i;}}const px=-g.world.size/2+(index%n)*g.world.size/(n-1),pz=-g.world.size/2+Math.floor(index/n)*g.world.size/(n-1),ground={size:g.world.size,height:(x,z)=>Math.max(g.height(x,z),g.waterAt(x,z))},v=view(ground,{x:px-35,z:pz,dist:58});update(v);for(let x=px-35;x<=px+35;x+=1){v.look.x=x;update(v);assert.equal(v.pitch,.38);assert.equal(v.yaw,Math.PI/2);}for(const dist of[14,230,58,14]){v.dist=dist;update(v);assert.equal(v.pitch,.38);}assert.ok(peak>30);assert.deepEqual(g.world.heights,before);});

test('keyboard pan and drag stay exactly level over a valley despite terrain revisions and frame-rate changes',()=>{
  const ground={size:2080,height:(x,z)=>8+4*Math.cos(.1*x)+2*Math.sin(.2*z)};
  const v=view(ground,{x:-55,dist:58,yaw:1.12});
  let revision=1;
  v.cameraGroundRevision=()=>revision;
  update(v);
  const y=v.camera.position.y, start=v.look.x;
  v.pan.z=-1;
  for(let i=0;i<160;i++){
    if(i===40)revision++;
    update(v,i%2?1/30:1/60);
    assert.equal(v.camera.position.y,y);
  }
  assert.ok(v.look.x>start+80);
  v.pan.z=0;
  for(let i=0;i<60;i++){
    v.look.z+=1.3;
    update(v);
    assert.equal(v.camera.position.y,y);
  }
  v.yaw+=.5;
  update(v);
  assert.equal(v.camera.position.y,y);
  v.dist=520;
  update(v);
  assert.equal(v.dist,520,'full map zoom remains available');
  v.dist=58;
  update(v);
  assert.equal(v.camera.position.y,y);
});

test('focus commands jump across a blocking ridge and establish a new level plane',()=>{
  const ground={size:2080,height:x=>x>120?18:Math.max(0,110*(1-Math.abs(x)/15))};
  const v=update(view(ground,{x:-60,dist:28}));
  const prior=v.camera.position.y;
  v.look.set(210,18+.4,0); // Engine.focusMinimap
  update(v);
  assert.equal(v.look.x,210);
  assert.ok(Math.abs(v.camera.position.y-prior-18)<1e-9);
  const y=v.camera.position.y;
  v.look.x=100;
  update(v);
  assert.equal(v.camera.position.y,y);
  v.look.set(-60,.5,0); // Engine.focusHome
  update(v);
  assert.equal(v.look.x,-60);
  assert.equal(v.camera.position.y,prior);
});
