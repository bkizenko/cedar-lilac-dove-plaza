import test from 'node:test';
import assert from 'node:assert/strict';
import {WorkBoard} from '../src/game/settlement.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

test('cached tree districts match the live distance rule, including ties and changed halls',()=>{
 const board=new WorkBoard();
 const halls=[{id:10,x:2,z:0},{id:0,x:-2,z:0},{id:3,x:0,z:2}];
 const nodes=Array.from({length:441},(_,i)=>({x:i%21-10,z:Math.floor(i/21)-10}));
 const snap={nodes};
 function check(){
  const districts=board.treeDistricts(snap,halls);
  for(let i=0;i<nodes.length;i++){
   const n=nodes[i],d=h=>(h.x-n.x)**2+(h.z-n.z)**2;
   const town=board.treeTown(districts,nodes,i);
   for(const home of halls){
    const reject=halls.some(h=>h!==home&&(d(h)<d(home)||d(h)===d(home)&&h.id<home.id));
    assert.equal(town===home.id,!reject);
   }
  }
  return districts;
 }
 const first=check();
 assert.equal(first.owners[220],0);
 assert.equal(check(),first);
 halls[0].x=0;
 const moved=check();assert.notEqual(moved,first);
 halls[0].id=44;assert.notEqual(check(),moved);
 halls.pop();check();
 halls.push({id:5,x:0,z:0});check();
 halls.reverse();check();
 const fresh=board.treeDistricts({nodes:[{x:5,z:2}]},halls);
 assert.equal(fresh.owners[0],undefined);
});

test('automatic lumber work follows live marks and halls between board refreshes',()=>{
 const {g,cap,far,capPeople:[u]}=realmFixture();
 const s=g.state,board=g.workBoard;
 s.autoWorkEnabled=true;s.laborPolicy='wood';
 g.exploredAt=()=>true;
 Object.assign(g.tribe(0),{wood:0,food:600,foodLots:{provisions:600}});
 const tree={id:g.id(),kind:'tree',x:15,z:32,y:4,amount:120,maxAmt:120,regenT:0,rich:1,scale:1};
 s.trees=[tree];
 g.rebuildWalk();board.reset();
 const attempt=locked=>{
  Object.assign(u,{homeHall:cap.id,x:10,z:30,ageT:40000,jobLock:locked,job:locked?'wood':null,
   order:'idle',node:null,workCheckAt:0,carry:0});
  s.time+=1/30; // Release the preceding order on the next tick, before the board refresh.
  board.assign(g,u);
  return u.node===tree;
 };
 assert.equal(attempt(false),false);
 const snap=board.activeSnaps.get(0);
 assert.equal(snap.districts.owners[0],far.id);
 assert.equal(snap.tasks[0],undefined);
 g.chopMarks.add(tree.id);
 assert.equal(attempt(false),true);
 g.chopMarks.clear();
 assert.equal(attempt(false),false);
 assert.equal(attempt(true),true);
 far.x=400;
 assert.equal(attempt(false),true);
 assert.equal(snap.districts.owners[0],cap.id);
 assert.equal(board.activeSnaps.get(0),snap);
 assert.deepEqual(g.simulationErrors,[]);
});
