// FAUNA1: era/zone fauna table, placement, aggressive and defensive tempers, courage gate, yields, injuries cause, flag gating, save round trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {FAUNA,FAUNA_IDS,VULNERABLE_FAUNA_IDS,FAUNA_SPECIES_IDS,faunaAvailableAt,faunaForZone,zonesAt,faunaSpec} from '../src/game/fauna.ts';
import {tickMegafauna,megafaunaEnabled,faunaCensus,worldAge,courageOf,braveEnough,provokeFauna,MEGAFAUNA_RULES} from '../src/game/megafauna.ts';
import {strikeAnimal,CARCASS_MEAT,CARCASS_HIDES,carcassBones,carcassIvory,carcassStateIssue} from '../src/game/hunting.ts';
import {newWorldArgs,DEFAULT_START_OPTIONS,FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {tickInjuries} from '../src/game/injuries.ts';
import {QUADS,TYPICAL_SCALE} from '../src/scene/animalSpecs.ts';
import {speciesFor,lookFor} from '../src/scene/animalLife.ts';
import {ANIMAL_TRAITS} from '../src/game/animalTraits.ts';

const FLAGS={...FULL_HEARTHWILD_FLAGS};
function fresh(seed=4242,preset='continents',req=FLAGS){const g=new Game();g.reset(seed,21,{preset,size:1560,difficulty:'normal',...req});g.enterIsland();g.vision.fill(2);return g;}
const adults=(g,team=0)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker');
/** an open spot on land away from everyone, for staged encounters */
function spot(g){const c=g.campOf(0);for(let i=0;i<400;i++){const a=i*2.4,d=40+i*.5,x=c.x+Math.sin(a)*d,z=c.z+Math.cos(a)*d;if(g.walkable(x,z)&&g.height(x,z)>g.waterAt(x,z)+.6)return{x,z};}throw new Error('no spot');}
function put(g,species,x,z,n=1){const s=faunaSpec(species),out=[];for(let i=0;i<n;i++){const c={id:g.id(),species,x:x+i*1.5,y:g.height(x,z),z,facing:0,vx:0,vz:0,wanderT:9,hp:s.hp,maxHp:s.hp,fly:0,scale:s.scale,grazing:{x,z}};g.state.wildlife.push(c);out.push(c);}return out;}
function run(g,sec,dt=.25){for(let t=0;t<sec;t+=dt){g.state.time+=dt;g.tickWildlife(dt);tickMegafauna(g,dt);}}

test('fauna table: ids, eras, vulnerable list, zones', () => {
 assert.deepEqual([...FAUNA_IDS].sort(),['aurochs','bear','dodo','giantDeer','hyena','lion','mammoth','woollyRhino']);
 for(const id of ['boar','wolf'])assert.ok(FAUNA_SPECIES_IDS.includes(id));
 for(const id of ['mammoth','woollyRhino','giantDeer','dodo','aurochs'])assert.ok(VULNERABLE_FAUNA_IDS.includes(id),id);
 for(const id of ['lion','bear','hyena','boar'])assert.ok(!VULNERABLE_FAUNA_IDS.includes(id),id);
 assert.ok(faunaAvailableAt('mammoth',0)&&faunaAvailableAt('mammoth',2)&&!faunaAvailableAt('mammoth',3));
 assert.ok(faunaAvailableAt('lion',7)&&faunaAvailableAt('deer',7));
 assert.ok(!faunaForZone('cold',3).some(s=>s.id==='mammoth'),'no mammoth in the Classical age');
 assert.deepEqual(faunaForZone('island').map(s=>s.id),['dodo']);
 assert.ok(faunaForZone('savanna').some(s=>s.id==='lion')&&faunaForZone('forest').some(s=>s.id==='bear'));
 assert.ok(faunaForZone('cold').some(s=>s.id==='mammoth')&&faunaForZone('steppe').some(s=>s.id==='woollyRhino'));
 assert.ok(!faunaForZone('forest').some(s=>s.id==='lion'),'lions only where the biome fits');
 assert.ok(zonesAt(-9,.5,'plains').includes('cold')&&zonesAt(1,.4,'plains').includes('savanna')&&zonesAt(-2,.8,'forest').includes('forest'));
 for(const id of FAUNA_IDS){assert.ok(id in ANIMAL_TRAITS,id);assert.ok(FAUNA[id].meat>0);assert.equal(CARCASS_MEAT[id],FAUNA[id].meat);}
 assert.equal(carcassIvory('mammoth'),2);assert.equal(carcassIvory('deer'),0);assert.ok(carcassBones('mammoth')>carcassBones('deer'));
 assert.ok(CARCASS_MEAT.mammoth>=5*CARCASS_MEAT.deer,'big game feeds many');
});

test('models: every species resolves to a rig with an era-true palette, no new art', () => {
 for(const id of FAUNA_IDS){const sp=speciesFor(id,7,false);assert.ok(sp,id);}
 for(const id of ['mammoth','woollyRhino','giantDeer','lion','hyena'])assert.ok(QUADS[id],id);
 assert.equal(speciesFor('dodo',1,false),'goose');
 const l=lookFor({id:5,species:'mammoth',scale:2.8},false,0);assert.ok(l.size>.85&&l.size<1.4,'mammoth drawn at about real size '+l.size);
 assert.ok(QUADS.mammoth.real.shoulder>2.5&&QUADS.mammoth.coat.thick>2);
 assert.ok(lookFor({id:5,species:'dodo',scale:1.1},false,0).coat.tint[0]<.8,'dodo recoloured grey');
 assert.ok(lookFor({id:5,species:'lion',scale:1.5,sex:'male'},false,0).horns===false);
});

test('flag gating: off everywhere but Full Hearthwild; default world is unchanged', () => {
 assert.equal(FULL_HEARTHWILD_FLAGS.megafaunaVersion,1);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.megafaunaVersion,undefined);
 assert.equal(newWorldArgs(DEFAULT_START_OPTIONS).request.megafaunaVersion,1);
 assert.ok(registeredExtensions().ticks.includes('megafauna:tick')&&registeredExtensions().sanitizers.includes('megafauna:schema'));
 const off=fresh(4242,'continents',{});assert.equal(off.state.megafauna,undefined);assert.equal(megafaunaEnabled(off.state),false);
 assert.ok(!off.state.wildlife.some(c=>FAUNA_IDS.includes(c.species)),'no new species without the flag');
 const on=fresh(4242);assert.ok(megafaunaEnabled(on.state));assert.ok(on.state.megafauna.placed);
});

test('placement follows zone, era and distance from every camp; deterministic', () => {
 let seen=new Set(),worlds=0;
 for(const [seed,preset] of [[4242,'continents'],[11,'steppe'],[5,'archipelago'],[9,'island']]){
  const g=fresh(seed,preset);worlds++;
  const census=faunaCensus(g);for(const [k,v] of Object.entries(census))if(v>0)seen.add(k);
  for(const c of g.state.wildlife){const s=faunaSpec(c.species);if(!s||!FAUNA_IDS.includes(c.species))continue;
   assert.ok(faunaAvailableAt(c.species,0),c.species);
   if(s.temper==='aggressive'||s.temper==='defensive')for(const camp of g.world.camps)assert.ok(Math.hypot(camp.x-c.x,camp.z-c.z)>=MEGAFAUNA_RULES.campClearAggressive-8,`${c.species} too near a camp`);
   if(c.species==='dodo'){const comp=g.workBoard.componentAt(g,c.x,c.z);for(const camp of g.world.camps)assert.notEqual(comp,g.workBoard.componentAt(g,camp.x,camp.z),'dodo shares a landmass with a camp');}
  }
  const again=fresh(seed,preset);assert.deepEqual(faunaCensus(again),census,'same seed, same fauna');
 }
 assert.ok(seen.has('mammoth')||seen.has('woollyRhino'),'cold or steppe ground holds megafauna: '+[...seen]);
 assert.ok(seen.has('bear')||seen.has('lion')||seen.has('aurochs'),'forest and warm plains hold their own: '+[...seen]);
});

test('an aggressive animal charges anyone in range; unarmed people flee; every society is subject', () => {
 const g=fresh(4242);const p=spot(g),[w]=adults(g);
 for(const u of g.state.units)if(u!==w&&Math.hypot(u.x-p.x,u.z-p.z)<60){u.x+=300;} // keep the stage clear
 w.x=p.x;w.z=p.z;w.y=g.height(p.x,p.z);w.order='idle';
 const [lion]=put(g,'lion',p.x+10,p.z); run(g,1);assert.ok(g.state.megafauna.charges[lion.id],'lion charges a person 10 m away');
 assert.equal(w.order,'move');assert.match(w.workReason,/Fleeing a charging lion/);assert.equal(g.state.megafauna.stats.fled>=1,true);
 // a rival's gatherer is subject to the same rule
 const rival=g.state.units.find(u=>u.team!==0&&u.team!==3&&u.hp>0&&u.type==='worker');assert.ok(rival);
 rival.x=p.x-200;rival.z=p.z;const [bear]=put(g,'bear',rival.x+8,rival.z);run(g,1);
 assert.ok(g.state.megafauna.charges[bear.id],'a bear charges a rival too');assert.equal(rival.order,'move');
 // cornered and unable to flee: the blows land, hp falls, the injuries system names the cause
 w.x=lion.x+.5;w.z=lion.z;w.order='hold';w.hp=w.maxHp;tickInjuries(g,0);const hp0=w.hp;g.state.megafauna.charges[lion.id]={t:w.id,until:g.state.time+60,next:g.state.time,lx:w.x,lz:w.z};
 for(let i=0;i<8;i++){g.state.time+=.5;g.tickWildlife(.25);if(w.hp<hp0)break;}
 assert.ok(w.hp<hp0,'the blow lands');assert.equal(g.state.megafauna.hits.at(-1).by,'lion');
 g.state.time+=6;tickInjuries(g,5);const wound=g.state.injuries.wounds.find(x=>x.u===w.id);assert.ok(wound,'a wound is opened');assert.equal(wound.cause,'animal');
});

test('armed people stand and fight back; a lone aggressive animal can be killed', () => {
 const g=fresh(4242);const p=spot(g);
 for(const u of g.state.units)if(Math.hypot(u.x-p.x,u.z-p.z)<80)u.x+=400;
 const sp=g.state.units.find(u=>u.team===0&&u.hp>0);sp.type='spearman';sp.hp=sp.maxHp=92;sp.x=p.x;sp.z=p.z;sp.y=g.height(p.x,p.z);sp.order='hold';
 const [hy]=put(g,'hyena',p.x+9,p.z);const hp0=hy.hp;run(g,14);
 assert.ok(hy.hp<hp0||hy.hp<=0,'the spearman strikes back: '+hy.hp);assert.notEqual(sp.order,'move','soldiers do not run');
});

test('a defensive herd is calm until one is hit, then the herd charges the attacker', () => {
 const g=fresh(4242);const p=spot(g);
 for(const u of g.state.units)if(Math.hypot(u.x-p.x,u.z-p.z)<90)u.x+=400;
 const u=adults(g)[0];u.x=p.x;u.z=p.z;u.y=g.height(p.x,p.z);u.order='idle';
 const herd=put(g,'mammoth',p.x+6,p.z+2,4);run(g,3);
 assert.equal(Object.keys(g.state.megafauna.charges).length,0,'mammoths ignore a person who leaves them alone');
 strikeAnimal(g,herd[0],1,u);
 assert.ok(herd.every(m=>g.state.megafauna.charges[m.id]),'the whole herd answers the hit');
 assert.ok(g.state.megafauna.stats.charges>=4);
});

test('hunting danger needs courage: weapon, practice or a party; big game yields a great deal', () => {
 const g=fresh(4242);const p=spot(g);const [m]=put(g,'mammoth',p.x,p.z),[boar]=put(g,'boar',p.x+30,p.z),[deer]=put(g,'giantDeer',p.x+50,p.z);
 const [a,b,c]=adults(g);
 for(const u of [a,b,c]){u.x=p.x+5;u.z=p.z;u.y=g.height(u.x,u.z);}
 assert.ok(courageOf(g,a)<.4,'an unarmed gatherer');
 assert.equal(braveEnough(g,a,m),false);assert.equal(braveEnough(g,a,boar),false);assert.equal(braveEnough(g,a,deer),true);
 a.type='spearman';assert.equal(braveEnough(g,a,boar),true,'a spear is enough for a boar');
 assert.equal(braveEnough(g,a,m),false,'one spear is not enough for a mammoth');
 b.type='spearman';c.type='spearman';assert.equal(braveEnough(g,a,m),true,'three spears are');
 // a kill yields food, hides, bones and ivory in quantity
 const k=put(g,'mammoth',p.x+80,p.z)[0];for(let i=0;i<60&&k.hp>0;i++)strikeAnimal(g,k,2,a);
 assert.equal(k.hp,0);assert.equal(k.carcass.meat,220);assert.equal(carcassStateIssue(k.carcass,'mammoth',0,g.state.time),null);
 if(k.carcass.hides!==undefined){assert.equal(k.carcass.hides,8);assert.equal(k.carcass.ivory,2);}
 assert.equal(CARCASS_HIDES.mammoth,8);
});

test('extinction by age: an extinct-by-age species does not recruit; census and vulnerable list are exposed', () => {
 const g=fresh(4242);assert.equal(worldAge(g),0);
 const [k]=put(g,'mammoth',0,0);k.hp=0;k.carcass=undefined;k.wanderT=0;put(g,'mammoth',10,0);
 g.tribe(0).age=3;assert.equal(worldAge(g),3);
 const census=faunaCensus(g);assert.ok(census.mammoth>=1);
 for(let i=0;i<10;i++){g.state.time+=60;g.tickWildlife(1);k.wanderT=0;}
 assert.equal(k.hp,0,'no new herd of a species past its last age');
});

test('save round trip keeps the state; old saves without it load clean', () => {
 const g=fresh(4242);const p=spot(g);put(g,'mammoth',p.x,p.z,3);
 const g2=decodeGame(encodeGame(g));assert.ok(g2.state.megafauna);assert.equal(g2.state.megafauna.placed,true);
 assert.deepEqual(faunaCensus(g2),faunaCensus(g));
 const off=fresh(4242,'continents',{});const o2=decodeGame(encodeGame(off));assert.equal(o2.state.megafauna,undefined);
});

function automaticHerdEncounter(){
 const g=fresh(4242),p=spot(g);
 const hunters=g.state.units.filter(u=>u.team===0&&u.hp>0).slice(0,3);
 assert.equal(hunters.length,3);
 for(const u of g.state.units)if(Math.hypot(u.x-p.x,u.z-p.z)<70)u.x+=400;
 for(const [i,u] of hunters.entries()){
  Object.assign(u,{type:'spearman',militia:true,hp:92,maxHp:92,x:p.x-i*7,z:p.z,y:g.height(p.x-i*7,p.z)});
 }
 const hunter=hunters[0],herd=put(g,'mammoth',p.x+2,p.z,6);
 Object.assign(hunter,{autoDefenseHunt:true,job:'food',jobLock:true,huntOnly:true,order:'gather',node:herd[0]});
 return {g,hunter,herd};
}

test('automatic militia leave a larger defensive herd alone even when a direct hunt would be brave enough',()=>{
 const {g,hunter,herd}=automaticHerdEncounter();
 assert.ok(courageOf(g,hunter,3)>=MEGAFAUNA_RULES.courage.needed[2]);
 assert.equal(braveEnough(g,hunter,herd[0]),false);
 delete hunter.autoDefenseHunt;
 assert.equal(braveEnough(g,hunter,herd[0]),true,'the direct hunt retains its existing courage requirement');
 hunter.autoDefenseHunt=true;
 for(const animal of herd.slice(1))animal.x+=MEGAFAUNA_RULES.herdMetres+1;
 assert.equal(braveEnough(g,hunter,herd[0]),true,'a fit, brave automatic hunter can still take on a lone animal');
});

test('a critically wounded automatic hunter withdraws instead of striking a charging herd again',()=>{
 const {g,hunter,herd}=automaticHerdEncounter();
 const target=herd[0],health=target.hp;
 hunter.hp=4;
 provokeFauna(g,target,hunter.id);
 assert.equal(herd.filter(c=>g.state.megafauna.charges[c.id]?.t===hunter.id).length,6);
 tickMegafauna(g,.5);
 assert.equal(hunter.order,'move');
 assert.equal(hunter.node,null);
 assert.equal(hunter.job,'food');assert.equal(hunter.jobLock,true);assert.equal(hunter.militia,true);
 assert.match(hunter.workReason,/Fleeing/);
 assert.equal(target.hp,health,'the withdrawing hunter does not strike the herd again');
 assert.equal(hunter.hp,4);
 const saved=encodeGame(g);
 validateGameSnapshotForWrite(saved);
 const restored=decodeGame(saved).state.units.find(u=>u.id===hunter.id);
 assert.equal(restored.order,'move');assert.equal(restored.node,null);
 assert.equal(restored.hp,4);assert.equal(restored.militia,true);
 assert.equal(restored.autoDefenseHunt,true);assert.equal(restored.job,'food');assert.equal(restored.jobLock,true);
});

test('a critically wounded explicitly ordered spearman still fights back under the existing rules',()=>{
 const {g,hunter,herd}=automaticHerdEncounter();
 delete hunter.autoDefenseHunt;
 hunter.hp=4;
 const target=herd[0],health=target.hp;
 provokeFauna(g,target,hunter.id);
 tickMegafauna(g,.5);
 assert.ok(target.hp<health);
 assert.equal(hunter.order,'gather');
});
