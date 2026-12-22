// Node 22 --experimental-strip-types --import ./scripts/game-loader.mjs scripts/diagnostics/ore-residency.mjs
// Count submitted rock and ore instances only. CPU samples exclude rendering, workers and game generation.
import * as THREE from 'three';
import {Game} from '../../src/game/sim.ts';
import {WorldView} from '../../src/scene/world.ts';
import {SceneResidency} from '../../src/scene/sceneResidency.ts';
import {rockGeo} from '../../src/scene/meshes.ts';
import {painterNodeRock} from '../../src/scene/painterTrees.ts';
import {VALLEYS,selectValley} from '../../src/game/startingValleys.ts';
import {DEFAULT_START_OPTIONS,coreStartOptions,newWorldArgs} from '../../src/game/startOptions.ts';

for (const v of VALLEYS.slice(0,3)) {
  const args=newWorldArgs(coreStartOptions(selectValley(DEFAULT_START_OPTIONS,v)));
  const g=new Game();
  g.reset(v.seed,21,{...args.request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
  g.enterIsland();
  const camp=g.campOf(0),focus=new THREE.Vector3(camp.x,g.height(camp.x,camp.z),camp.z);
  const view=Object.create(WorldView.prototype);
  view.scene=new THREE.Scene();
  view.camera=new THREE.PerspectiveCamera(38,1280/720,.5,3000);
  view.camera.position.copy(focus).add(new THREE.Vector3(0,38,44));
  view.camera.lookAt(focus);
  view.residency=new SceneResidency();
  const kinds={rocks:'stones',copper:'copper',iron:'iron',lodes:'lodes'};
  for (const [mesh,key] of Object.entries(kinds)) {
    const geo=mesh==='lodes'?rockGeo():painterNodeRock(mesh==='rocks'?'stone':mesh);
    view[mesh]=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial(),Math.max(1,g.state[key]?.length??0));
    view.scene.add(view[mesh]);
  }
  const total=Object.values(kinds).reduce((n,k)=>n+(g.state[k]?.length??0),0);
  for (const known of ['start','all']) {
    if (known==='all') g.vision.fill(1);
    const explored=Object.values(kinds).reduce((n,k)=>n+(g.state[k]??[]).filter(s=>s.amount>0&&g.exploredAt(s.x,s.z)).length,0);
    for (const shadows of [false,true]) {
      view.residency.begin(view.camera,focus,shadows);
      for (let i=0;i<32;i++) view.syncStaticNature(g);
      const timings=[];
      for (let i=0;i<200;i++) {
        const t=performance.now();
        view.syncStaticNature(g);
        timings.push(performance.now()-t);
      }
      timings.sort((a,b)=>a-b);
      const meshes=Object.keys(kinds).map(k=>view[k]);
      const instances=meshes.reduce((n,m)=>n+m.count,0);
      const triangles=meshes.reduce((n,m)=>n+m.count*(m.geometry.index??m.geometry.attributes.position).count/3,0);
      console.log(JSON.stringify({seed:v.seed,known,shadows,total,explored,instances,triangles,p50us:Math.round(timings[99]*1000),p95us:Math.round(timings[189]*1000)}));
    }
  }
}
