// The same small flat village for any people, so one test asserts one behaviour for the player and for another people.
import {Game} from '../src/game/sim.ts';
export const TEAMS=[0,1];
export function village(team,{people=8,food=1000,wood=120,stone=120,auto=true,age=0}={}){
 const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;
 g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];
 const other=team===0?1:0;g.state.campSites=[{team,x:0,z:30},{team:other,x:300,z:300}];
 Object.assign(g.state,{autoWorkEnabled:team===0?auto:false,fullAutonomy:team===0&&auto,laborPolicy:'balanced',survivalVersion:1,weather:'clear',weatherT:1e9,raidT:1e9,visitorTimer:900,birthT:1e9});g.calamityT=1e9;
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};
 for(const t of g.state.tribes)t.thinkT=1e9;
 Object.assign(g.tribe(team),{age,wood,stone,seeds:100,food,foodLots:{provisions:food},cultivated:['grain'],items:{},stoneStage:{hearth:0,hut:0}});g.vision.fill(2);
 g.state.rivalKnowledge=[{team:1,cells:Array.from({length:1024},(_,i)=>i)}];
 const put=(type,x,z,build=1)=>{const b=g.makeBld(type,x,z,team);b.y=4;b.build=build;if(build>=1)b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const hall=put('townhall',0,30),store=put('warehouse',14,30);g.rebuildWalk();
 const far=g.spawnUnit('worker',300,300,other);far.order='hold';far.jobLock=true;far.ageT=40000;
 const crew=[];for(let i=0;i<people;i++){const u=g.spawnUnit('worker',-8+i*2,20,team);Object.assign(u,{order:'idle',jobLock:false,ageT:40000,y:4,homeHall:undefined});crew.push(u);}
 const node=(list,kind,x,z,amount=80,more={})=>{const n={id:g.id(),kind,x,z,y:4,amount,maxAmt:amount,maxAmount:amount,regenT:0,...more};g.state[list].push(n);return n;};
 return{g,team,hall,store,crew,put,node,tribe:g.tribe(team),food:n=>{g.tribe(team).food=n;g.tribe(team).foodLots={provisions:n};}};
}
export const bothPeoples=(test,name,body)=>{for(const team of TEAMS)test(`${name} · ${team===0?'the player on Auto':'another people'}`,()=>body(team));};
