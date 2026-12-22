import type {Game} from './sim';
import type {ResourceNode} from './types';

/** A lash-up for one travelling party. Never creates a harbour ship or stock. */
export const TRAIL_RAFT_RULES={radius:30,workSeconds:36,speed:2} as const;
export const trailRaftCost=(crew=1)=>3+crew;
type Point={x:number;z:number};

function timber(g:Game,at:Point,crew:number,spend:boolean){
 if(!Number.isSafeInteger(crew)||crew<1)return false;
 const trees=g.state.trees.filter(n=>n.amount>=1&&!n.planted&&!n.fellStrokes&&!g.chopMarks.has(n.id)&&
  Math.hypot(n.x-at.x,n.z-at.z)<=TRAIL_RAFT_RULES.radius);
 if(!trees.length)return false;
 const reserved=new Set<number>();
 for(const u of g.state.units){
  if(u.node&&'kind' in u.node&&u.node.kind==='tree')reserved.add(u.node.id);
  if(u.plantingWork)reserved.add(u.plantingWork.treeId);
  if(u.fibreWork){
   const patch=g.state.fibre?.patches.find(p=>p.id===u.fibreWork?.patchId);
   if(patch)reserved.add(patch.treeId);
  }
 }
 for(const b of g.state.buildings)if(b.hp>0&&b.sitePreparation&&!b.sitePreparation.completedAt)
  for(const r of b.sitePreparation.resources)reserved.add(r.id);
 const d=(n:ResourceNode)=>Math.hypot(n.x-at.x,n.z-at.z);
 trees.sort((a,b)=>Number(b.felledAt!==undefined)-Number(a.felledAt!==undefined)||d(a)-d(b)||a.id-b.id);
 let need=trailRaftCost(crew);
 const use:{tree:ResourceNode;logs:number}[]=[];
 for(const tree of trees){
  if(reserved.has(tree.id)||!g.workBoard.connected(g,at.x,at.z,tree.x,tree.z))continue;
  const logs=Math.min(need,Math.floor(tree.amount));need-=logs;use.push({tree,logs});
  if(!need)break;
 }
 if(need)return false;
 if(spend)for(const {tree,logs} of use){
  tree.amount-=logs;
  if(!tree.amount){delete tree.felledAt;delete tree.fellStrokes;tree.regenT=900;}
  else tree.felledAt??=g.state.time;
 }
 return true;
}
export const hasRaftTimber=(g:Game,at:Point,crew=1)=>timber(g,at,crew,false);
export const takeRaftTimber=(g:Game,at:Point,crew=1)=>timber(g,at,crew,true);
