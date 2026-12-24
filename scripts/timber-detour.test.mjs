import test from 'node:test';
import assert from 'node:assert/strict';
import {flatWorld} from './settlements-runtime-fixture.mjs';
import {timberDetour} from '../src/game/timberDetour.ts';
import {releaseTreeWorker} from '../src/game/workAllocation.ts';

test('a nearby bend is fine, a long walk around a barrier costs more, and query order does not matter',()=>{
  const w=260,walk=new Uint8Array(w*w).fill(1),g={world:{size:520},walkW:w,walk};
  for(let row=60;row<200;row++)walk[row*w+130]=0;
  const u={x:-5,z:1};
  for(const reverse of [true,false]){
    const estimate=timberDetour(g,u);
    const queries=[[7,1,true],[-105,1,false],[7,95,false],[-5,1,false],[101,1,false],[1,1,false]];
    for(const [x,z,penalty] of reverse?queries.reverse():queries){
      assert.equal(estimate(x,z,Math.hypot(x-u.x,z-u.z)),penalty);
    }
  }
  walk[130*w+130]=1;
  assert.equal(timberDetour(g,u)(7,1,12),false);
  const edge={x:-259,z:-259};
  assert.equal(timberDetour(g,edge)(-237,-245,Math.hypot(22,14)),false);
});

test('both societies prefer a nearby walk, retain the only tree, and reconsider a new crossing',()=>{
  const g=flatWorld(123457,{flowFieldVersion:1});
  const s=g.state;
  s.autoWorkEnabled=true;s.laborPolicy='wood';
  g.exploredAt=()=>true;
  g.vision.fill(2);
  const tree=x=>({id:g.id(),kind:'tree',x,z:1,y:4,amount:120,maxAmt:120,regenT:0,rich:1,scale:1});
  const across=tree(9),local=tree(-27);
  s.trees=[across,local];
  const w=g.walkW,mid=w/2;
  for(const team of [0,1]){
    s.units=[];s.buildings=[g.makeBld('townhall',-10,-15,team)];
    Object.assign(g.tribe(team),{alive:true,wood:0,food:600,foodLots:{provisions:600}});
    const u=g.spawnUnit('worker',-7,1,team);
    function pick({crossing=false,lock=false,marked=false,legacy=false}={}){
      releaseTreeWorker(g,u);
      g.chopMarks.clear();if(marked)g.chopMarks.add(across.id);
      s.time+=2;
      s.worldOptions.flowFieldVersion=legacy?undefined:1;
      Object.assign(u,{ageT:40000,jobLock:lock,job:lock?'wood':null,order:'idle',node:null,workCheckAt:0,carry:0});
      g.rebuildWalk();
      for(let row=mid-90;row<=mid+90;row++)g.walk[row*w+mid]=0;
      if(crossing)g.walk[mid*w+mid]=1;
      g.workBoard.reset();
      g.workBoard.assign(g,u);
      return u.node?.id;
    }
    assert.equal(pick(),local.id);
    assert.equal(pick({crossing:true}),across.id);
    assert.equal(pick({legacy:true}),across.id);
    assert.equal(pick({lock:true}),across.id);
    if(team===0)assert.equal(pick({marked:true}),across.id);
    local.amount=0;
    assert.equal(pick(),across.id);
    local.amount=120;
    releaseTreeWorker(g,u);
  }
  assert.deepEqual(g.simulationErrors,[]);
});

test('local walk estimates agree with an independent flood, including corners and map edges',()=>{
  const w=96,walk=new Uint8Array(w*w),g={world:{size:w*2},walkW:w,walk};
  let seed=1991;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const point=id=>({x:2*(id%w)-w+1,z:2*Math.floor(id/w)-w+1});
  for(let pass=0;pass<20;pass++){
    for(let i=0;i<walk.length;i++)walk[i]=Number(random()>.31);
    const start=pass<4?[0,w-1,w*w-w,w*w-1][pass]:Math.floor(random()*walk.length);
    walk[start]=1;
    const dist=new Int32Array(w*w).fill(-1),queue=[start];
    dist[start]=0;
    for(const i of queue){
      for(const j of [i-1,i+1,i-w,i+w]){
        if(walk[j]&&dist[j]===-1&&Math.abs(i%w-j%w)<=1){
          queue.push(j);dist[j]=dist[i]+1;
        }
      }
    }
    const from=point(start),estimate=timberDetour(g,from);
    for(let i=0;i<walk.length;i+=7){
      const {x,z}=point(i),d=Math.hypot(x-from.x,z-from.z);
      const max=Math.ceil(Math.max(2*d,d+50)*Math.SQRT2/2)+2;
      assert.equal(estimate(x,z,d),!!walk[i]&&d<=100&&(dist[i]<0||dist[i]>max));
    }
  }
});
