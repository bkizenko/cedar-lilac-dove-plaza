import {lastWorldAge} from './ladder/industry';
import {openFuture} from './eras/future';
import {placeLadderLodesC,placeLadderLodesD,placeLadderLodesE} from './mapgen/ladderNodes';
import {launchRiverboat} from './boats';
import {isDependent} from './settlement';
import type {Game} from './sim';
import {receiveFood} from './pantry';
import {labGoods,labTown} from './testTown';
import {METHOD_DEFS} from './methods/defs';
import {methodInWorld,methodsOn,ensureMethodRecord,stageWorks,pushProvenance} from './methods/state';
export type TestAction='supplies'|'weapons'|'heal'|'cultivation'|'raid'|'finish'|'transport'|'ferry'|'town';
/** Explicit testing commands operate only on the disposable test copy. */
export function testAction(g:Game,action:TestAction,live=false){
 if(!g.testMode&&!live)return false;
 const t=g.tribe(0);
 if(action==='town'){testSetAge(g,t.age,live);const r=labTown(g);g.state.walkDirty=true;g.workBoard.reset();g.banner(`${r.built.length} buildings and ${r.people} people`+(r.left.length?`. No fit ground for ${r.left.length}`:''),5);return true;}
 if(action==='supplies'){labGoods(g,t.age);t.seeds=(t.seeds||0)+100;}
 if(action==='weapons'){t.spears+=20;t.bows+=20;t.blades+=10;const i=(t.items??={}) as Record<string,number>,more=(o:Record<string,number>)=>{for(const [k,n] of Object.entries(o))i[k]=(i[k]??0)+n;};more({arrows:200});if(t.age>=4)more({gunpowder:120});if(t.age>=6)more({rifle:40,fieldGun:4});if(t.age>=7)more({shell:80,tank:4,motorFuel:80,aeroplane:3});if(t.age>=8)more({rocket:4});}
 if(action==='heal')for(const u of g.state.units.filter(u=>u.team===0)){u.hp=u.maxHp;u.fatigue=0;}
 if(action==='cultivation'){t.cultivated=['grain','pulses','tubers'];t.cropTrial=undefined;t.seeds=(t.seeds||0)+40;}
 if(action==='transport'){
  const adults=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!isDependent(g,u)).slice(0,2);
  adults.forEach((u,i)=>{g.interruptMission(u);u.haulageWork=undefined;u.tamingWork=undefined;u.haulage=i===0?'canoe':'pack';u.order='hold';u.carry=8;u.carryType='wood';u.carryFood=undefined;u.selected=true;});
 }
 if(action==='ferry'){
  g.revealMap=true;g.updateVision(0);
  let dock=g.state.buildings.find(b=>b.team===0&&b.type==='dock'&&g.finished(b));
  if(!dock){const home=g.campOf(0),site=[...g.world.dockSites].sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z)).find(p=>g.placementValid('dock',p.x,p.z,0));
   if(!site){g.banner('No valid dock bank found for this test',4);return false;}
   dock=g.makeBld('dock',site.x,site.z,0);g.state.buildings.push(dock);g.state.walkDirty=true;g.rebuildWalk();
  }
  if(!launchRiverboat(g,dock)){g.banner('This dock has no launch space',4);return false;}
  let dry:{x:number;z:number}|undefined;
  for(let r=2;r<=18&&!dry;r+=2)for(let i=0;i<24;i++){const a=i*Math.PI/12,x=dock.x+Math.cos(a)*r,z=dock.z+Math.sin(a)*r;if(g.walkable(x,z)&&g.height(x,z)>g.world.waterY+.3){dry={x,z};break;}}
  if(dry)for(const u of g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)).slice(0,3)){
   g.interruptMission(u);u.boat=undefined;u.haulage=undefined;u.x=dry.x;u.z=dry.z;u.y=g.height(u.x,u.z);u.order='hold';g.invalidateRoute(u);
  }
  g.clearSelect();g.state.selBld=dock;dock.selected=true;
 }
 if(action==='raid')g.spawnRaid();
 if(action==='finish')for(const b of g.state.buildings.filter(b=>b.team===0&&b.hp>0)){b.plannedCost=undefined;b.planPaused=undefined;b.build=1;b.hp=b.maxHp;}
 g.state.walkDirty=true;g.workBoard.reset();g.banner(`Test: ${action}`,2);return true;
}

/** Test lab only: jump the player society to an age AND hand it that age's content. Setting tribe.age alone left a methods game
 *  with every later building closed (windmill, watermill...) because their gates read working methods, not the age number.
 *  Marks every method of eras up to `age` as working (provenance 'unrecorded'), opens the crop set, and tops up starter goods.
 *  Lowering the age only lowers the number (nothing already learned is taken away). Returns the method ids newly opened. */
/** Test lab: an old village whose world ends early gets the later ages, and the ores they need in the ground. */
export function openAges(g:Game){
 const s=g.state,taken=()=>[...s.stones,...s.copper,...s.iron,...s.forage,...(s.lodes??[]),...s.buildings.filter(b=>b.hp>0)],at=()=>({seed:s.seed,size:g.world.size,waterY:g.world.waterY,height:g.lodeGround(),camps:g.world.camps,taken:taken(),firstId:s.nextId});
 const add=(r:{nodes:NonNullable<typeof s.lodes>;nextId:number})=>{s.lodes=[...(s.lodes??[]),...r.nodes];s.nextId=r.nextId;};
 if(s.ladderC!==1){add(placeLadderLodesC(at()));s.ladderC=1;}if(s.ladderD!==1){add(placeLadderLodesD({...at(),trees:s.trees}));s.ladderD=1;}if(s.ladderE!==1){add(placeLadderLodesE(at()));s.ladderE=1;}
 s.ladderF=1;openFuture(g);
}
export function testSetAge(g:Game,age:number,live=false):string[]{
 if(!g.testMode&&!live)return [];
 const t=g.tribe(0),opened:string[]=[];
 if(!Number.isFinite(age))return [];
 if(age>lastWorldAge(g.state)&&age<=10)openAges(g);
 const next=Math.max(0,Math.min(lastWorldAge(g.state),Math.floor(age)));
 const raise=next>t.age;
 t.age=next;g.state.age=next;
 if(raise){
  if(methodsOn(g))for(const d of METHOD_DEFS){
   if(!d.parents.length||d.eraHint>next||!methodInWorld(g,d.id))continue;
   const m=ensureMethodRecord(g,0,d.id);if(!m||stageWorks(m.stage))continue;
   m.stage='working';m.insight=1;m.ceiling=1;m.workingAt=g.state.time;
   pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'Granted by the test lab age selector',method:d.id});opened.push(d.id);
  }
  testAction(g,'cultivation',live);testAction(g,'supplies',live);
 }
 g.state.walkDirty=true;
 return opened;
}
