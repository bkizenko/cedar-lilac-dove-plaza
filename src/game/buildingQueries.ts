import type {Game} from './sim';
import type {Building} from './types';
const CELL=16,MAX_CELLS=128,EMPTY:readonly Building[]=[];
type Index={list:Building[];length:number;revision:number;cells:Map<number,Map<number,Building[]>>;large:Building[];geometry:{body:Building;x:number;z:number;w:number;d:number}[]};
const frames=new WeakSet<Game>(),indexes=new WeakMap<Game,Index>();
type BuildingFamily='storage'|'ordinarySupply'|'hall'|'shelter';
type Families={list:Building[];length:number;storage:Building[];ordinarySupply:Building[];hall:Building[];shelter:Building[]};
const families=new WeakMap<Game,Families>();
export const shelterType=(type:Building['type'])=>type==='hut'||type==='house'||type==='townhall'||type==='keep';
/** Candidate families share the explicitly synchronous actor scope. Only type
 * determines membership; ownership, completion, damage and dimensions are
 * never cached. The sole in-step type conversion (hut -> house) stays in the
 * same storage and shelter families. Dirty terrain or changed list identity/size falls back
 * to/rebuilds from the live list, and every new scope drops the families. */
export function stepBuildingFamily(g:Game,family:BuildingFamily):readonly Building[]{
 const list=g.state.buildings;
 if(!frames.has(g)||g.state.walkDirty){families.delete(g);return list;}
 let f=families.get(g);
 if(!f||f.list!==list||f.length!==list.length){
  f={list,length:list.length,storage:[],ordinarySupply:[],hall:[],shelter:[]};
  for(const b of list){
   const type=b.type;
   if(shelterType(type))f.shelter.push(b);
   switch(type){
    case 'townhall':f.hall.push(b);f.ordinarySupply.push(b);f.storage.push(b);break;
    case 'warehouse':f.ordinarySupply.push(b);f.storage.push(b);break;
    case 'dock':f.ordinarySupply.push(b);f.storage.push(b);break;
    case 'hut':case 'house':case 'forge':f.storage.push(b);break;
    case 'cornerstone':f.ordinarySupply.push(b);break;
   }
  }
  families.set(g,f);
 }
 return f[family];
}
function sameGeometry(g:Game,i:Index){return i.list===g.state.buildings&&i.length===g.state.buildings.length&&i.geometry.every((p,n)=>{const b=g.state.buildings[n];return b===p.body&&b.x===p.x&&b.z===p.z&&b.w===p.w&&b.d===p.d;});}
/** Actor updates and crowd separation use explicitly scoped broadphases.
 * Outside those intervals every query reads the live original list, including
 * direct UI/test edits. Geometry is revalidated at each new scope;
 * gates/HP/build status stay live references. */
export function beginBuildingQueries(g:Game){families.delete(g);const old=indexes.get(g);if(old&&!sameGeometry(g,old))indexes.delete(g);frames.add(g);}
export function endBuildingQueries(g:Game){frames.delete(g);families.delete(g);}
export function nearbyStepBuildings(g:Game,x:number,z:number,r:number,revision=0):readonly Building[]{
 if(!frames.has(g)||!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(r)||r<0)return g.state.buildings;
 let index=indexes.get(g);
 if(!index||index.list!==g.state.buildings||index.length!==g.state.buildings.length||index.revision!==revision||(g.state.walkDirty&&!sameGeometry(g,index))){
  const cells=new Map<number,Map<number,Building[]>>(),large:Building[]=[];
  for(const b of g.state.buildings){const x0=Math.floor((b.x-b.w*.4)/CELL),x1=Math.floor((b.x+b.w*.4)/CELL),z0=Math.floor((b.z-b.d*.4)/CELL),z1=Math.floor((b.z+b.d*.4)/CELL);
   if(!Number.isFinite(x0+x1+z0+z1)||(x1-x0+1)*(z1-z0+1)>MAX_CELLS){large.push(b);continue;}
   for(let iz=z0;iz<=z1;iz++){let row=cells.get(iz);if(!row)cells.set(iz,row=new Map());for(let ix=x0;ix<=x1;ix++){const list=row.get(ix);if(list)list.push(b);else row.set(ix,[b]);}}
  }
  index={list:g.state.buildings,length:g.state.buildings.length,revision,cells,large,geometry:g.state.buildings.map(body=>({body,x:body.x,z:body.z,w:body.w,d:body.d}))};indexes.set(g,index);
 }
 const x0=Math.floor((x-r)/CELL),x1=Math.floor((x+r)/CELL),z0=Math.floor((z-r)/CELL),z1=Math.floor((z+r)/CELL);
 if((x1-x0+1)*(z1-z0+1)>MAX_CELLS)return g.state.buildings;
 if(x0===x1&&z0===z1&&!index.large.length)return index.cells.get(z0)?.get(x0)||EMPTY;
 const selected=new Set<Building>(index.large);for(let iz=z0;iz<=z1;iz++){const row=index.cells.get(iz);if(!row)continue;for(let ix=x0;ix<=x1;ix++){const cell=row.get(ix);if(cell)for(const b of cell)selected.add(b);}}return [...selected];
}
