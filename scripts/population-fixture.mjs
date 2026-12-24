// Controlled load cells, not a claim about organic population growth.
// A plain function so the same workload runs in Chrome and in native replay.
export function populate(g,count){
 let seed=81237;
 Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 g.reset(42,10,{size:1040,layout:'pangaea'});
 g.enterIsland();g.calamityT=280;
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
 const s=g.state;
 Object.assign(s,{units:[],buildings:[],campSites:[{team:0,x:0,z:30}],autoWorkEnabled:false,fullAutonomy:false,
   weather:'clear',weatherT:10000,visitorTimer:10000,raidT:10000,birthT:10000,
   conflict:'quiet',paused:true,speed:1,contacts:[],encounter:undefined});
 for(const key of ['trees','forage','stones','copper','iron','fish','wildlife'])s[key]=[];
 for(const tribe of s.tribes)tribe.thinkT=10000;
 const t=g.tribe(0);
 Object.assign(t,{age:2,food:count*5,foodLots:{provisions:count*5},wood:75,stone:75,items:{}});
 if(t.survival)t.survival.waterLiters=count*7;
 const halls=[];
 for(let i=0;i<count/100;i++){
   const x=[0,160,-160,0,160,-160,0,160][i],z=30+[0,0,0,-160,-160,-160,160,160][i];
   const h=g.makeBld('townhall',x,z,0);
   halls.push(h);
   s.buildings.push(h,g.makeBld('warehouse',x-30,z,0),g.makeBld('warehouse',x+30,z,0));
   for(let n=0;n<18;n++)s.buildings.push(g.makeBld('hut',x+(n%9-4)*11,z-14-12*Math.floor(n/9),0));
   for(let n=0;n<32;n++)s.forage.push({id:g.id(),kind:'forage',x:x-45+(n%16)*6,z:z+33+10*Math.floor(n/16),y:4,amount:240,maxAmt:240,regenT:0,rich:1,scale:1});
 }
 g.vision.fill(2);g.rebuildWalk();
 for(const h of halls)for(let i=0;i<100;i++){
   const u=g.spawnUnit('worker',h.x+(i%20-9.5)*3,h.z+7+Math.floor(i/20)*3,0);
   u.homeHall=h.id;u.y=4;u.selected=true;
 }
 g.assignJob('food');g.clearSelect();
}
