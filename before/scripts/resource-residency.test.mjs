import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WorldView} from '../src/scene/world.ts';
import {SceneResidency} from '../src/scene/sceneResidency.ts';
import {resourceOwner} from '../src/scene/resourceInstances.ts';
import {BoatOars} from '../src/scene/boatOars.ts';
import {HullFleet} from '../src/scene/hullFleet.ts';
import {SailRigs} from '../src/scene/sailRigs.ts';

function fixture() {
  const view=Object.create(WorldView.prototype);
  view.scene=new THREE.Scene();
  view.renderer={domElement:{clientWidth:1280,clientHeight:720}};
  view.residency=new SceneResidency();
  view.camera=new THREE.PerspectiveCamera(38,1280/720,.5,3000);
  view.natureIn=0;
  const focus=(x=0,shadows=false)=>{
    const dest=new THREE.Vector3(x,0,0);
    view.camera.position.set(x,30,35);
    view.camera.lookAt(dest);
    view.residency.begin(view.camera,dest,shadows);
  };
  focus();
  function add(key,cap=1){
    const m=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial(),cap);
    m.count=0;
    view[key]=m;
    view.scene.add(m);
    return m;
  }
  const game={state:{stones:[],trees:[],lodes:[],forage:[],fish:[],time:0,boats:[]},world:{waterY:0},
    exploredAt:()=>true,visibleAt:()=>true,waterAt:()=>0,height:()=>0,regionAt:()=>null,
    chopMarks:new Set(),seasonMix:()=>({spring:1,summer:0,autumn:0,winter:0,snow:0})};
  return {view,game,focus,add};
}
const node=(id,x,kind='stone')=>({id,x,y:0,z:0,kind,scale:1,amount:40,regenT:0});

test('packed resources never pick hidden, exhausted, stale or reassigned worker nodes',()=>{
  const {view,game,add}=fixture();
  add('rocks');add('lodes');
  const far=node(1,700),hidden=node(2,-5),rock=node(3,0),empty={...node(4,5),amount:0};
  game.state.stones=[far,hidden,rock,empty];
  game.state.lodes=[node(5,-5,'tin'),node(6,11,'gold')];
  game.exploredAt=x=>x!==-5;
  view.syncStaticNature(game);
  assert.equal(view.rocks.count,1);
  assert.equal(view.lodes.count,1);
  assert.equal(view.rocks.instanceMatrix.count,1,'unknown and remote nodes consume no extra capacity');
  const gold=new THREE.Color();
  view.lodes.getColorAt(0,gold);
  assert.equal(gold.getHexString(),'e5b741');
  assert.equal(view.pickResource(640,360,game),rock);
  const copy=structuredClone(rock);
  game.state.stones=[copy,far,empty,hidden];
  assert.equal(view.pickResource(640,360,game),copy,'resolve the current snapshot by ID');
  game.state.stones.shift();
  assert.equal(view.pickResource(640,360,game),null);
  view.syncStaticNature(game);
  assert.equal(view.rocks.count,0);
  assert.equal(resourceOwner(view.rocks,0,game.state.stones),undefined);
});

test('rapid camera reversals, reloading and loss of sight do not mutate or duplicate inventory',()=>{
  const {view,game,focus,add}=fixture();
  add('rocks');add('fish');add('dockPosts',2);add('megaliths',2);
  game.world.dockSites=[{x:0,z:0},{x:600,z:0}];
  game.world.megaliths=game.world.dockSites.map(p=>({...p,ry:1}));
  game.state.stones=[node(1,0),node(2,600),node(3,110)];
  game.state.fish=[node(4,0,'fish'),node(5,600,'fish')];
  const original=JSON.stringify(game.state);
  for(let i=0;i<30;i++){
    focus(i%2?600:0);
    if(i===14)game.state=JSON.parse(original);
    view.syncNature(game);view.residency.rememberCamera();
    for(const m of [view.rocks,view.fish,view.dockPosts,view.megaliths])assert.equal(m.count,1);
    assert.equal(view.pickResource(640,360,game),game.state.stones[i%2]);
  }
  focus(0,true);
  view.syncNature(game);
  assert.equal(view.rocks.count,2,'only the nearby shadow caster joins the known rock');
  view.residency.rememberCamera();
  game.exploredAt=()=>false;
  view.natureIn=0;
  view.syncNature(game);
  for(const m of [view.rocks,view.fish,view.dockPosts,view.megaliths])assert.equal(m.count,0);
  assert.equal(JSON.stringify(game.state),original);
});

test('legacy stumps, planted trees and marked foliage retain distinct slots and colours',()=>{
  const {view,game,add}=fixture();
  add('treesTrunk');add('treesLeaf').instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(3),3);
  game.state.trees=[{...node(1,-6,'tree'),amount:0},node(2,0,'tree'),{...node(3,7,'tree'),amount:0,planted:true,regenT:10}];
  game.chopMarks.add(2);
  view.syncStaticNature(game);
  assert.equal(view.treesTrunk.count,3);
  assert.equal(view.treesLeaf.count,2);
  const tint=new THREE.Color();
  view.treesLeaf.getColorAt(0,tint);
  assert.equal(tint.getHexString(),'efb34b');
  assert.equal(resourceOwner(view.treesLeaf,0,game.state.trees),game.state.trees[1]);
  game.exploredAt=x=>x>0;
  view.syncStaticNature(game);
  assert.equal(view.treesTrunk.count,1);
  assert.equal(view.treesLeaf.count,1);
  view.treesLeaf.getColorAt(0,tint);
  assert.notEqual(tint.getHexString(),'efb34b');
});

test('remembered water never reveals live ships, rigging, oars or pick targets',()=>{
  const {view,game,add,focus}=fixture();
  add('riverboats',10);
  const material=new THREE.MeshStandardMaterial();
  view.hullFleet=new HullFleet(view.scene,material);
  view.boatOars=new BoatOars(view.scene,material);
  view.sailRigs=new SailRigs(view.scene,material);
  const ferry={id:1,x:0,z:0,team:1,hp:300,capacity:5,facing:0};
  const punt={...ferry,id:2,hullClass:'freightPunt',x:12,sailRig:{condition:1,raised:false}};
  const own={...ferry,id:3,team:0,x:600};
  game.state.boats=[ferry,punt,own];
  const before=JSON.stringify(game.state);
  for(const seen of [false,true,false,true]){
    game.visibleAt=()=>seen;
    view.syncRiverboatMeshes(game);
    const n=Number(seen);
    assert.equal(view.riverboats.count,n);
    assert.equal(view.hullFleet.meshes.get('freightPunt').count,n);
    assert.equal(view.sailRigs.mast.count,n);
    assert.equal(view.sailRigs.cloth.count,n);
    assert.equal(view.boatOars.oars.count>0,seen);
    assert.equal(view.pickBoat(640,360,game),seen?ferry:null);
  }
  game.visibleAt=()=>false;
  assert.equal(view.pickBoat(640,360,game),null,'lose sight between drawing and clicking');
  focus(600);
  view.syncRiverboatMeshes(game);
  assert.equal(view.pickBoat(640,360,game),own);
  assert.equal(JSON.stringify(game.state),before);
});
