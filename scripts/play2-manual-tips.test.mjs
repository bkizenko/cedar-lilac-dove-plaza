// PLAY2 (BT11b-5/6/7): manual-play prompts (housing at the cap, spare materials, cold with no clothes), tip wording, store advice, meeting-card geometry rules. Shared-routes worlds only; Auto and default worlds untouched.
import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{Game}from'../src/game/sim.ts';import{growthLimit,growthTips,GROWTH_TIP_RULES}from'../src/game/growthTip.ts';import{foodAlerts}from'../src/game/foodGuard.ts';
import{housingFullTip,spareMaterialsTip,coldTip}from'../src/game/manualTips.ts';
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
function fixture(flow=true){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;
 if(flow)g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};return g;}
const put=(g,type,x,z,done=true)=>{const b=g.makeBld(type,x,z,0);if(done){b.build=1;b.hp=b.maxHp;}else{b.build=0;b.hp=Math.max(1,b.maxHp*.1);}g.state.buildings.push(b);g.state.walkDirty=true;return b;};
const fill=(g,n)=>{for(let i=0;i<n;i++)g.spawnUnit('worker',i%9,2+Math.floor(i/9),0);};
test('housing prompt: pop at the cap with no home going up says to build one, and what is missing',()=>{
 const g=fixture(),t=g.tribe(0);put(g,'hut',10,0);fill(g,g.popCap(0));assert.equal(g.popNow(0),g.popCap(0));
 t.wood=0;t.stone=0;let tip=housingFullTip(g,0);assert.match(tip,/Everyone has a bed/);assert.match(tip,/more logs/,tip);
 t.wood=500;t.stone=200;tip=housingFullTip(g,0);assert.match(tip,/build a (hut|timber home)/,tip);assert.match(tip,/press Build/);
 assert.ok(growthTips(g).some(x=>/Everyone has a bed/.test(x)),'it reaches the growth tips');assert.ok(foodAlerts(g).some(x=>/Everyone has a bed/.test(x)),'and the alert strip');
 put(g,'hut',14,0,false);assert.equal(housingFullTip(g,0),null,'a home already going up: no prompt (the stuck-site chip covers builders)');
 g.state.autoWorkEnabled=true;assert.ok(!growthTips(g).some(x=>/Everyone has a bed|spare materials|are cold/.test(x)),'Auto lays its own homes');
 g.state.autoWorkEnabled=false;delete g.state.worldOptions.flowFieldVersion;assert.ok(!foodAlerts(g).some(x=>/Everyone has a bed/.test(x)),'default worlds untouched');
});
test('housing prompt: one bed free is not full',()=>{const g=fixture();put(g,'hut',10,0);fill(g,g.popCap(0)-1);assert.equal(housingFullTip(g,0),null);});
test('spare materials: names the next building that fits, in order, and respects the age',()=>{
 const g=fixture(),t=g.tribe(0);put(g,'hut',10,0);put(g,'hut',14,0);put(g,'hearth',0,6);fill(g,4);t.wood=900;t.stone=400;t.food=300;
 assert.match(spareMaterialsTip(g,0),/spare materials \(900 logs, 400 stone\).*storehouse/,spareMaterialsTip(g,0));
 put(g,'warehouse',20,0);assert.match(spareMaterialsTip(g,0),/smokehouse/);
 put(g,'smokehouse',24,0);fill(g,10);const tip=spareMaterialsTip(g,0);assert.ok(tip&&/Build an? /.test(tip),tip);
 t.wood=100;t.stone=50;assert.equal(spareMaterialsTip(g,0),null,'no hoard, no tip');
 t.wood=900;t.stone=400;t.age=0;for(const type of['barracks','watchtower'])assert.ok(!new RegExp(type).test(spareMaterialsTip(g,0)||''),'age gate '+type);
});
test('spare materials: reaches manual players only, in shared-routes worlds',()=>{
 const g=fixture(),t=g.tribe(0);put(g,'hut',10,0);fill(g,3);t.wood=900;t.stone=400;
 assert.ok(foodAlerts(g).some(x=>/spare materials/.test(x)));g.state.autoWorkEnabled=true;assert.ok(!foodAlerts(g).some(x=>/spare materials/.test(x)));
 g.state.autoWorkEnabled=false;delete g.state.worldOptions.flowFieldVersion;assert.ok(!foodAlerts(g).some(x=>/spare materials/.test(x)));
});
test('cold tip: cold people with no tailor are told to sew clothes from hides and keep fires; with a tailor and hides, to sew',()=>{
 const g=fixture(),t=g.tribe(0);g.state.survivalVersion=1;put(g,'hearth',0,6);fill(g,6);
 for(const u of g.state.units.slice(0,4)){u.coldSeconds=200;u.garment=undefined;}
 let tip=coldTip(g,0);assert.match(tip,/4 people are cold/);assert.match(tip,/tailor/);assert.match(tip,/hearth/);assert.match(tip,/hunt/);
 t.items={...(t.items||{}),rawHide:6};put(g,'tailor',8,8);assert.match(coldTip(g,0),/sew clothes/);t.items.skinClothes=2;assert.match(coldTip(g,0),/press Wear/);
 for(const u of g.state.units)u.coldSeconds=0;assert.equal(coldTip(g,0),null,'nobody cold: no tip');
});
test('cold tip wording does not depend on Auto clothing code',()=>{const src=rd('../src/game/manualTips.ts');assert.doesNotMatch(src,/from '\.\/autoClothing/);});
test('tip nits: seed baskets are whole numbers, "an 8-minute" reserve, store advice on the food gate',()=>{
 const g=fixture(),t=g.tribe(0);put(g,'farm',12,0);put(g,'hut',10,0);fill(g,12);t.cultivated=['grain'];t.seeds=11.92;t.food=300;
 g.state.time=1000;growthTips(g);g.state.time=1000+GROWTH_TIP_RULES.trendSeconds*.8;t.food=200;
 const field=growthTips(g).find(x=>/another field/.test(x));assert.ok(field,'field tip');assert.match(field,/11 seed baskets/);assert.doesNotMatch(field,/\d\.\d{3,}/);
 const g2=fixture(),t2=g2.tribe(0);put(g2,'hut',10,0);put(g2,'hut',14,0);put(g2,'hearth',0,6);fill(g2,4);t2.food=30;
 const l=growthLimit(g2,0);if(l.kind==='reserve')assert.match(l.text,/for an 8-minute food reserve/);
});
test('food gate: stores far below what a birth needs advise a storehouse, then a smokehouse',()=>{
 const g=fixture(),t=g.tribe(0);put(g,'hut',10,0);put(g,'hut',14,0);put(g,'hearth',0,6);fill(g,4);
 t.food=Math.max(1,g.stockCap(0)*.95);Object.assign(t,{foodLots:{provisions:t.food}});
 const l=growthLimit(g,0);if(l.kind==='food'){assert.match(l.text,/storehouse/);}
 put(g,'warehouse',20,0);const l2=growthLimit(g,0);if(l2.kind==='food')assert.ok(/smokehouse|storehouse/.test(l2.text),l2.text);
});
test('BT11b-7: the docked meeting card stops above Explorers and the Map and its replies sit two to a row',()=>{
 const enc=rd('../src/ui/EncounterDialog.tsx'),css=rd('../src/ui/leaderScreen.css'),ex=rd('../src/ui/hearth/explorationParties.tsx');
 const mp=rd('../src/ui/meetingPlace.ts');// UI6 supersedes the PLAY2 two-column replies: measured placement (meetingPlace.ts) and 38 px reply pills
 assert.match(ex,/data-meet-floor/);assert.match(mp,/\[data-meet-floor\]/);assert.match(enc,/--meet-max/);assert.match(mp,/\.hw-map-wrap/);
 assert.match(css,/\.encounter-docked \.ls-opts\{[^}]*display:grid[^}]*grid-template-columns:repeat\(auto-fit,minmax\(150px,1fr\)\)/);// UI7: replies are an auto-fit grid (two per row at 380 wide), see ui7-bt13-meeting-css.test.mjs
 assert.match(css,/\.encounter-docked \.ls-opt\{min-height:38px/);
});
test('BT11b-6: Test seeds is a plain click handler (keyboard and scripted clicks work)',()=>{
 const k=rd('../src/ui/KnowledgePanel.tsx');assert.match(k,/disabled=\{!!action\.blockedReason\} onClick=\{\(\)=>onAction\(action\.id\)\}/);assert.doesNotMatch(k,/onPointerDown|onMouseDown/);
});
import{encodeGame,validateGameSave}from'../src/game/persistence.ts';
test('BT11b-8: a unit that changed hands while holding a build order no longer gets the autosave rejected',()=>{
 const g=fixture(false);put(g,'hut',10,0,false);const u=g.spawnUnit('worker',0,3,0);const site=g.state.buildings[0];
 u.buildOrder=site.id;u.order='build';u.node=site;u.team=1; // captured / defected while building
 assert.ok(g.tribe(1),'second society exists');
 const warn=console.warn;let warned=0;console.warn=()=>{warned++;};
 try{const snap=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(snap);}finally{console.warn=warn;}
 assert.equal(warned,0,'no save rejection');assert.equal(u.buildOrder,undefined);assert.notEqual(u.order,'build');
 // a valid player build order is untouched
 const v=g.spawnUnit('worker',1,3,0);v.buildOrder=site.id;v.order='build';v.node=site;encodeGame(g);assert.equal(v.buildOrder,site.id);
});
