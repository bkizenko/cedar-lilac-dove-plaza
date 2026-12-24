/** Pictures of the war screens at 1280x720 from a staged field. Start the local page first:
 *   npx vite --config vite.local.config.mjs --port 8171 --host 127.0.0.1
 *   node scripts/war-ui-shot.mjs <out dir> [fight|drill|panel|sure|choose|surrender|beaten|taken|sign]... */
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const [dir='.play/war-ui',...want]=process.argv.slice(2),names=want.length?want:['panel','sure','choose','surrender','beaten','taken','sign','camp','raid','hens'];mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1280,height:720}});page.on('console',m=>{if(/^(band|fires)/.test(m.text()))console.log(m.text().slice(0,900));});page.on('pageerror',e=>console.log('page error:',e.message.slice(0,300)));
await page.goto('http://127.0.0.1:8171/local-play.html?quick',{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(()=>window.__engine?.game?.started,null,{timeout:240000});
for(const name of names){
 await page.evaluate(name=>{
  const e=window.__engine,g=e.game,v=e.view;g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.state.paused=true;g.state.autoWorkEnabled=false;g.state.encounter=undefined;
  g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.state.units=[];g.state.buildings=[];for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
  const town=(t,x)=>{for(const [k,dx,dz] of [['townhall',0,0],['house',14,6],['house',-13,8],['warehouse',10,-14]]){const b=g.makeBld(k,x+dx,30+dz,t);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}};town(0,name==='beaten'?40:-60);town(2,name==='beaten'?-60:40);
  g.state.time=700;g.tribe(2).alive=true;g.revealMap=true;g.rebuildWalk();g.vision.fill(2);
  const army=(t,n,x)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(['spearman','archer','swordsman','spearman'][i%4],x+Math.floor(i/6)*2,24+(i%6)*2.2,t);u.militia=true;u.order='hold';u.y=4;u.facing=Math.PI/2;return u;});
  const ours=name==='beaten'?army(0,2,34):army(0,22,14),theirs=name==='beaten'?army(2,14,12):army(2,3,34);g.makeHostile(2);
  const front=(att,def,x,extra)=>{const hall=g.state.buildings.find(b=>b.team===def&&b.type==='townhall');(g.state.capitulation??={version:1,fronts:[]}).fronts.push({id:g.id(),hallId:hall.id,defenderTeam:def,attackerTeam:att,phase:'pressed',openedAt:600,lastMeasuredAt:g.state.time,residentIds:[],armedAtOpen:8,buildingIds:[hall.id],hallHpAtOpen:hall.hp,casualties:4,captured:0,lostArmed:6,buildingLoss:0,occupiedSeconds:0,starvingSeconds:0,unrelievedSeconds:60,absentSeconds:0,ratio:4,score:.7,threshold:.5,refusals:0,yieldedIds:[],reason:'',...extra});return hall;};
  if(name==='fight'){g.state.units=[];const a=army(0,20,14),b=army(2,16,26);g.state.combatDoctrine??={version:1,counters:true,formations:true,guardDuty:true,raidReports:true,transit:true,preferred:'line',tally:{}};g.clearSelect();for(const u of a)g.selectEntity(u,true);g.issueAssault();for(const u of b){u.order='attackmove';u.tx=0;u.tz=u.z;u.attackDestination={x:0,z:u.z};}g.state.paused=false;for(let i=0;i<24;i++){g.vision.fill(2);g.step(.2);}g.state.paused=true;window.__fight=true;}
  if(name==='surrender')front(0,2,40,{phase:'capitulated',capitulatedAt:g.state.time,expiresAt:g.state.time+170});
  if(name==='beaten')front(2,0,40,{beaten:true});
  if(name==='sign')front(0,2,40,{});
  if(name==='camp'){g.state.units=[];const c=g.makeBld('hut',30,28,3);c.build=1;c.hp=c.maxHp;c.raiderCamp=true;g.state.buildings.push(c);g.tribe(3).food=60;g.tribe(3).wood=40;
   for(let i=0;i<7;i++){const a=i*.9,u=g.spawnUnit('spearman',30+Math.cos(a)*4,28+Math.sin(a)*4,3);u.homeCamp=c.id;u.order='hold';u.y=4;}army(0,10,4);g.rebuildWalk();g.state.selBld=null;window.__camp=c;}
  if(name==='raid'){const s=g.state;s.units=[];s.buildings=s.buildings.filter(b=>b.team===0);for(let i=0;i<20;i++){const u=g.spawnUnit('worker',-60+(i*37%60)-30,30+(i*53%60)-30,0);u.order='hold';u.y=4;}
   s.fires??={version:1,nextCheckAt:0,index:0,burning:[],breaks:[],log:[]};s.forces??={version:1,wet:0};s.raidWar=1;s.conflict='balanced';s.time=4000;g.tribe(0).age=1;g.revealMap=false;g.vision.fill(0);s.raidWave=5;while((((s.seed+s.raidWave+1)>>>0)%5)!==1||s.raidWave%2===0||(s.raidWave+1)%3!==0)s.raidWave++;
   s.raidT=0;s.paused=false;g.tickRaiders(.2);const band=s.units.filter(u=>u.frontierArrival);console.log('band',band.length,band.map(u=>u.type).join());
   for(let i=0;i<400;i++){g.vision.fill(2);s.encounter=undefined;s.raidT=1e9;s.weather='clear';s.forces.wet=0;g.step(.2);if(s.fires.burning.length>=2||band.filter(u=>u.workReason==='Setting the roof alight').length>=1&&i>60&&s.fires.burning.length)break;}
   console.log('fires',s.fires.burning.length,band.map(u=>u.workReason+Math.round(u.x)+','+Math.round(u.z)).join(' / '));s.paused=true;window.__at=s.buildings.find(b=>b.id===s.fires.burning[0]?.bid)??s.buildings[0];}
  if(name==='hens'){g.state.units=[];g.state.time=4030;const h=g.makeBld('henhouse',30,28,0);h.build=1;h.hp=h.maxHp;h.hen={hens:9,eggs:6,grow:0,fed:1,cull:0,night:-1};g.state.buildings.push(h);for(let i=0;i<3;i++){const u=g.spawnUnit('worker',24+i*2,22,0);u.order='hold';u.y=4;}window.__camp=h;}
  if(name==='drill'){g.state.units=[];g.state.time=700;while(!g.isNight())g.state.time+=5;while(g.isNight())g.state.time+=2;const b=g.makeBld('trainingGround',28,30,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();g.tribe(0).food=5000;const a=army(0,16,20);g.clearSelect();for(const u of a)g.selectEntity(u,true);
   e.soldierOrder('drill');g.state.paused=false;for(let i=0;i<232;i++){g.vision.fill(2);g.step(.2);}g.state.paused=true;console.log('band',a.map(u=>u.workReason+' '+(u.discipline??0).toFixed(2)).join(' / '));window.__camp=b;}
  if(name!=='choose')e.townAttack=null;
  g.clearSelect();if(name==='fight'||name==='drill')for(const u of g.state.units)if(u.team===0)g.selectEntity(u,true);if(name==='camp'||name==='hens')g.selectEntity(window.__camp,false);if(['panel','sure','choose','fight'].includes(name))for(const u of ours)g.selectEntity(u,true);
  if(name==='choose'){const hall=g.state.buildings.find(b=>b.team===2&&b.type==='townhall');e.townAttack={hallId:hall.id,town:g.tribe(2).name,unitIds:ours.map(u=>u.id)};}
  void theirs;v.rebuild(g);v.look.set(name==='raid'?window.__at.x:28,4,name==='raid'?window.__at.z:30);v.dist=name==='camp'||name==='drill'?34:name==='hens'?17:name==='raid'?42:70;v.pitch=.8;v.yaw=0;v.updateCamera(0);e.pushHud();
 },name);
 await page.waitForTimeout(2500);
 if(name==='taken'){await page.evaluate(()=>{const g=window.__engine.game;g.state.paused=false;g.state.units=g.state.units.filter(u=>u.team!==2);for(let i=0;i<8;i++)g.step(.2);});await page.evaluate(()=>{const g=window.__engine.game;for(const b of g.state.buildings)if(b.team===2)b.team=0;for(let i=0;i<8;i++)g.step(.2);window.__engine.pushHud();});await page.waitForTimeout(5000);}
 if(name==='sure')await page.evaluate(()=>[...document.querySelectorAll('.hw-orders button')].find(b=>b.textContent.trim()==='Disband')?.click());
 await page.waitForTimeout(900);await page.screenshot({path:`${dir}/${name}.png`,timeout:200000,animations:'disabled'});console.log(name);
}
await browser.close();
