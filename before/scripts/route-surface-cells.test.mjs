import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUTE_RULES as R, corridorLine, corridorWear, routePace, routeSurfaceAt, touchRoutes,
} from '../src/game/routeWear.ts';

function corridor(id, pts, trips) {
  return {id,pts,trips,len:95,byTeam:{[id]:trips},count:10,last:0};
}

// Reference the original per-sample paint, including Float32 rounding and
// overlapping paths where the most worn line and the best road differ.
function checkGrid(g) {
  const {size}=g.world,n=Math.ceil(size/R.coarseMetres);
  const wear=new Float32Array(n*n),surface=new Uint8Array(n*n);
  for(const c of g.state.routeWear.corridors){
    const w=corridorWear(c);
    if(w<R.faint)continue;
    const line=corridorLine(c,g.state.seed,2,false);
    const s=c.surface,road=s&&s.progress>=s.need,rail=road&&s.rail&&s.rail.progress>=s.rail.need;
    for(let i=0;i<line.length;i+=2){
      const x=Math.floor((line[i]+size/2)/R.coarseMetres);
      const z=Math.floor((line[i+1]+size/2)/R.coarseMetres);
      if(x<0||z<0||x>=n||z>=n)continue;
      const j=z*n+x;
      wear[j]=Math.max(w,wear[j]);
      if(road)surface[j]=Math.max(surface[j],rail?2:1);
    }
  }
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)*R.coarseMetres-size/2,z=(Math.floor(i/n)+.5)*R.coarseMetres-size/2;
    assert.deepEqual(routeSurfaceAt(g,x,z),{wear:wear[i],paved:surface[i]>0,rail:surface[i]===2});
    assert.equal(routePace(g,x,z),1+wear[i]*R.paceGain+(surface[i]===2?R.railGain:surface[i]?R.roadGain:0));
  }
}

test('wear, paving, rail priority, fading and removal change immediately on the same route',()=>{
  const a=corridor(1,[-55,1,0,1,50,1],3),b=corridor(2,[1,-50,1,1,1,55],18);
  const corridors=[a,b],g={world:{size:80},state:{seed:83,routeWear:{enabled:true,corridors}}};
  for(const edit of [
    ()=>{},()=>{a.trips=33;},()=>{a.surface={progress:1,need:2};},
    ()=>{a.surface.progress=2;},()=>{a.surface.rail={progress:2,need:2};},
    ()=>{b.surface={progress:4,need:4};},()=>{corridors.reverse();},
    ()=>{a.trips=1;},()=>{a.trips=6;},()=>{corridors.splice(corridors.indexOf(a),1);},
  ]){
    edit();
    const saved=JSON.stringify(g.state);
    touchRoutes(g);
    checkGrid(g);
    assert.equal(JSON.stringify(g.state),saved);
  }
});

test('a route can drift, double back, be edited in place, or move to another world size',()=>{
  const c=corridor(7,[-32,-12,1,10,1,10,29,7],8);
  const g={world:{size:72},state:{seed:2,routeWear:{enabled:true,corridors:[c]}}};
  for(const edit of [
    ()=>{},()=>{c.pts[3]=-30;},()=>{c.pts=[-35,1,28,1,-16,1,30,1];},
    ()=>{c.pts.push(20,30);},()=>{g.world.size=116;},()=>{g.state.seed=22;},
    ()=>{g.state.routeWear.corridors=[corridor(7,[17,-25,17,30],13)];},
  ]){
    edit();
    touchRoutes(g);
    checkGrid(g);
  }
});
