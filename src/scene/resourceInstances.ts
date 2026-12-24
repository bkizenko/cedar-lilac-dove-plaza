import * as THREE from 'three';
import type {Game} from '../game/sim';
import type {ResourceNode} from '../game/types';
import type {SceneResidency} from './sceneResidency';
import {ensureInstanceCapacity} from './instanceCapacity';

type Part='trunk'|'leaf'|'rock'|'ore'|'lode'|'bush';
const lodeColors:Partial<Record<ResourceNode['kind'],string>>={
  tin:'#d5d8dd',brine:'#f1ece0',silverLead:'#8996a8',gold:'#e5b741',resinPine:'#7a5a2e',
  hemp:'#8fae4a',sulphur:'#e6d83a',woad:'#3f5fa8',murex:'#8a3a8c',marble:'#f4f1ea',
  alum:'#cfc27a',sand:'#e8d8a6',gall:'#5b3b22',coal:'#26221f',oil:'#15130f',uranium:'#9aa84a',flint:'#565c63',
};
const position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();
const matrix=new THREE.Matrix4(),color=new THREE.Color();
type Slots={indices:number[];ids:number[]};
const slots=new WeakMap<THREE.InstancedMesh,Slots>();

export function resourceSourceIndex(mesh:THREE.InstancedMesh,slot:number){
  return slots.get(mesh)?.indices[slot]??slot;
}

/** Keep only identifiers between snapshots. Resolve a pick to the current worker
 * presentation even if an excavation inserted a node or the list was reordered. */
export function resourceOwner(mesh:THREE.InstancedMesh,slot:number,nodes:ResourceNode[]) {
  const packed=slots.get(mesh);
  if(!packed||slot<0||slot>=mesh.count)return;
  const id=packed.ids[slot],fast=nodes[packed.indices[slot]];
  return fast?.id===id?fast:nodes.find(n=>n.id===id);
}

/** Only discovered, resident props receive matrix slots, including in the shadow
 * pass. Preserve the original source index for yaw and seasonal palette variation. */
export function syncResources(scene:THREE.Scene,mesh:THREE.InstancedMesh,nodes:ResourceNode[],
                              part:Part,game:Game,residency?:SceneResidency) {
  const packed=slots.get(mesh)??{indices:[],ids:[]};
  const tree=part==='trunk'||part==='leaf';
  let count=0;
  for(let i=0;i<nodes.length;i++){
    const n=nodes[i];
    if(n.amount<=0&&part!=='trunk'&&!(tree&&n.planted))continue;
    if(!game.exploredAt(n.x,n.z))continue;
    if(residency&&!residency.resource(n.x,n.y,n.z,n.scale*(tree?12:3)))continue;
    packed.indices[count]=i;
    packed.ids[count++]=n.id;
  }
  packed.indices.length=packed.ids.length=count;
  const next=ensureInstanceCapacity(scene,mesh,count);
  if(next!==mesh)slots.delete(mesh);
  slots.set(next,packed);
  next.frustumCulled=false; // the per-instance test above owns the camera and shadow margin
  next.count=count;
  if(!count)return next;
  for(let j=0;j<count;j++){
    const i=packed.indices[j],n=nodes[i];
    position.set(n.x,n.y,n.z);
    rotation.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,tree?i*.7:i);
    const factor=tree?(n.planted?.18+.6*Math.max(0,1-n.regenT/120):n.amount<=0?.22:1):1;
    scale.setScalar(n.scale*factor);
    next.setMatrixAt(j,matrix.compose(position,rotation,scale));
    if(part==='lode')next.setColorAt(j,color.set(lodeColors[n.kind]??'#cccccc'));
  }
  next.instanceMatrix.needsUpdate=true;
  if(part==='lode'&&next.instanceColor)next.instanceColor.needsUpdate=true;
  return next;
}
