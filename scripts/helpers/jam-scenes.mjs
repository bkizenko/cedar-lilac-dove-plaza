// Prepared ground where many people must pass one place both ways. The real step loop's steering and separation, no village business.
import {Game} from '../../src/game/sim.ts';import {beginBuildingQueries,endBuildingQueries} from '../../src/game/buildingQueries.ts';import {jamProbe} from './jam-probe.mjs';
const clamp=v=>Math.max(0,Math.min(1,v)),cliff=(x,z,at)=>6+(at.some(a=>Math.abs(x-a)<3.1)?3*Math.max(0,1-Math.abs(z)/12):18*clamp((9-Math.abs(z))/1.2));
export const SCENES={
 /** a cliff with one pass, wide enough for one cart and a half */pass:{h:(x,z)=>cliff(x,z,[0]),ends:[[0,-30],[0,30]],spread:10},
 /** the same cliff with a second pass 30 m off */twoPasses:{h:(x,z)=>cliff(x,z,[0,30]),ends:[[0,-30],[0,30]],spread:10},
 /** terraces: walls of 4 m, one ramp each, not in line */terraces:{h:(x,z)=>{let y=6;for(let i=0;i<3;i++){const z0=-14+i*14,ramp=Math.abs(x-(i%2?8:-8))<3.2;y+=4*clamp((z-z0)/(ramp?9:.8));}return y;},ends:[[0,-28],[0,36]],spread:8},
 /** a gate in a long wall */gate:{h:()=>4,ends:[[0,-26],[0,26]],spread:10,build:g=>{for(let x=-60;x<=60;x+=4){const b=g.makeBld(x===0?'gate':'palisade',x,0,0);b.build=1;b.hp=b.maxHp;if(x===0){b.gateFacing='north';b.gateMode='open';b.gateOpen=true;}g.state.buildings.push(b);}}},
 /** one store everybody carries to */store:{h:()=>4,ends:[[0,0],[34,0]],spread:0,ring:true,build:g=>{const b=g.makeBld('warehouse',0,0,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}},
 /** steep hillside with a gentler way round */hill:{h:(x,z)=>4+22*Math.exp(-(x*x)/(2*22*22)-(z*z)/(2*13*13)),ends:[[0,-40],[0,40]],spread:12},
};
export function jamScene(name,{people=24,carts=4,team=0,seconds=240,dt=.1,gameOnly=false}={}){
 const sc=SCENES[name],g=new Game();g.reset(345,2,{size:520});g.enterIsland();Object.assign(g.state,{units:[],buildings:[],trees:[],stones:[],forage:[],wildlife:[]});g.world.rivers=[];g.world.waterBodies=[];g.world.waterHeights=undefined;g.waterAt=()=>0;
 g.height=sc.h;g.state.forces={version:1,wet:0};g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};sc.build?.(g);g.rebuildWalk();
 const trips=[],folk=Array.from({length:people},(_,i)=>{const side=i%2,[ex,ez]=sc.ends[side],x=ex+((i>>1)%6-2.5)*1.6,z=ez+(ez>0?1:-1)*Math.floor((i>>1)/6)*1.6,u=g.spawnUnit('worker',x,z,team);
  Object.assign(u,{x,z,y:g.travelHeight(x,z),order:'move',haulage:i<carts?'cart':undefined});return{u,to:1-side,off:((i*7)%11/10-.5)*2};});
 const aim=p=>{const [x,z]=sc.ends[p.to],b=sc.ring&&p.to===0?g.state.buildings[0]:null,s=b?g.interactionSpot(p.u,b):null;p.u.tx=s?s.x:x+p.off*sc.spread;p.u.tz=s?s.z:z;const loaded=p.to===0;p.u.order=loaded?'return':'move';p.u.carry=loaded?8:0;p.u.carryType=loaded?'wood':null;};
 for(const p of folk)aim(p);if(gameOnly)return{g,folk,aim};
 const probe=jamProbe(g);let cost=0;
 for(let t=0;t<seconds;t+=dt){g.state.time+=dt;g.navBudget=Math.min(48,Math.max(4,Math.round(people*dt*1.25)));g.directBudget=48;beginBuildingQueries(g);const c0=performance.now();
  for(const p of folk){p.u.vx=p.u.vz=0;const store=sc.ring&&p.to===0?g.state.buildings[0]:null;if(store&&g.buildingWorkReached(p.u,store)||g.steer(p.u,dt)||g.crowdedArrival(p.u)){trips.push(t);p.to=1-p.to;aim(p);}}
  g.separate(dt);cost+=performance.now()-c0;endBuildingQueries(g);probe.after(dt);}
 return{scene:name,trips:trips.length,ms:+(cost/(seconds/dt)).toFixed(2),...probe.report()};
}
