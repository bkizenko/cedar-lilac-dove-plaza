// ERA-TRUE LOOK (DESIGN-PRINCIPLES rule 5): a society shows only the pigments and forms it has earned.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {PIGMENTS,FORMS,HUE_FAMILIES} from '../src/game/palette/pigments.ts';
import {BASELINE,NO_FACTS,paletteFor,earnedHex,colourEarned,hexHsl,hueFamily,mayBuild,mayUse,colourPrestige,coloursShownLine} from '../src/game/palette/rules.ts';
import {societyPalette,societyPaletteFacts,coloursPrestige,coloursOn} from '../src/game/palette/society.ts';
import {civicPrestige} from '../src/game/civicPrestige.ts';
import {ensureMethodRecord} from '../src/game/methods/state.ts';
import {methodDef} from '../src/game/methods/defs.ts';
import {buildSkins,skinOfTeam} from '../src/game/skinState.ts';
import {listSkins} from '../src/scene/civSkin.ts';
import {carvedBuildingSpec} from '../src/scene/buildingStyleMap.ts';
import {earnSkin,earnLook,isDomeRoof,useOfMaterial,restrictSpec} from '../src/scene/eraPalette.ts';
import {VILLAGE_MATERIALS} from '../src/scene/carvedPalette.ts';
import {villageHeraldry} from '../src/scene/villageIdentity.ts';
import {lookForSkin} from '../src/scene/peopleLook.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

const TYPES=['hut','house','townhall','warehouse','workshop','hearth','palisade','gate','watchtower','market','barracks','potter','kiln','oven','fibreWorkshop'];
const FOOT={hut:[5,5],house:[6,6],townhall:[12,10],warehouse:[7,7],market:[9,8],barracks:[10,8]};
const swatchOf=(spec,mat)=>spec.materials?.[mat]??VILLAGE_MATERIALS[mat];
const family=hex=>hueFamily(hexHsl(hex)[0]).id;
/** Every people-made colour on a generated building, with how it is used. */
function colours(spec){const out=[];for(const p of spec.parts){const sw=swatchOf(spec,p.mat),use=useOfMaterial(p.mat,sw?.course);if(sw&&use)out.push({mat:p.mat,hex:sw.hex,use});}return out;}
function specFor(seed,team,type,era,skin,earned,id=7){const [w,d]=FOOT[type]??[5,5];
 return carvedBuildingSpec({worldSeed:seed,type,id,era,footprint:{w,d},settlementSeed:team,earned,...(skin?{skin,heraldry:villageHeraldry(seed,team)}:{})});}
const working=(g,team,id)=>{const m=ensureMethodRecord(g,team,id);assert.ok(m,'method record '+id);m.stage='working';m.insight=1;};
const full=seed=>{const g=new Game();g.reset(seed,undefined,{size:1040,...FULL_HEARTHWILD_FLAGS});g.enterIsland();return g;};

test('the table is self-consistent: every method, pigment and unverified note is real',()=>{
 for(const row of [...PIGMENTS,...FORMS]){
  assert.match(row.note,/\[UNVERIFIED - orchestrator to source from Britannica\/university\]/,row.id);
  for(const c of row.earn.flat()){if('method' in c)assert.ok(methodDef(c.method),`${row.id}: unknown method ${c.method}`);if('pigment' in c)assert.ok(PIGMENTS.some(p=>p.id===c.pigment));}
  if(row.system)assert.equal(typeof row.legacyAge,'number',row.id);
 }
 for(const f of HUE_FAMILIES)for(const id of [...f.cloth,...f.paint])assert.ok(PIGMENTS.some(p=>p.id===id));
});
test('with nothing earned a society has earths only and simple roofs',()=>{
 assert.deepEqual([...BASELINE.pigments].sort(),['chalk','charcoal','ochreRed','ochreYellow','umber']);
 assert.deepEqual([...BASELINE.forms].sort(),['conicalThatch','flatEarth','hip','leanTo','ridge']);
 for(const hex of ['#2e5f9a','#3f6a8c','#2f4f8a','#8c58a3','#7a2c6a','#2fa84a','#3fd060','#2a8a8a','#e02020','#426f9a','#1e3a28'])for(const use of ['cloth','paint']){
  const out=earnedHex(hex,use,BASELINE),fam=family(out);
  assert.ok(colourEarned(out,use,BASELINE),`${hex} ${use} -> ${out}`);
  assert.ok(['earth','red'].includes(fam)||hexHsl(out)[1]<.25,`${hex} ${use} fell to ${out} (${fam})`);
 }
 for(const hex of ['#9c4a2e','#c29a4a','#6b4a2d','#2e2924','#d8ccb0','#b79a52','#a8a396','#5d6670','#e2d3ae'])assert.equal(earnedHex(hex,'paint',BASELINE),hex,'earths and raw materials are untouched');
 assert.notEqual(earnedHex('#f4f1ea','paint',BASELINE),'#f4f1ea','bright limewash needs lime');
 assert.equal(coloursShownLine(BASELINE),'Colours shown: ochre, charcoal');assert.equal(colourPrestige(BASELINE).total,0);
});
test('each rare colour is earned from real goods, batches or methods, never from age alone',()=>{
 const f=o=>paletteFor({...NO_FACTS,...o});
 assert.ok(!mayUse(f({age:7}),'woadBlue')&&!mayBuild(f({age:7}),'dome'),'age alone earns nothing where the systems exist');
 assert.ok(mayUse(f({items:{woad:1}}),'woadBlue'));assert.ok(mayUse(f({items:{blueCloth:2}}),'dyeGreen'),'blue cloth overdyed gives green cloth');
 assert.ok(mayUse(f({practice:{dyeBlueCloth:1}}),'woadBlue'));assert.ok(mayUse(f({methods:['fibre.woadDyeing']}),'woadBlue'));assert.ok(mayUse(f({hangings:['blueCloth']}),'woadBlue'));
 assert.ok(mayUse(f({items:{murex:3}}),'murexPurple'));assert.ok(!mayUse(f({items:{woad:9}}),'murexPurple'));
 assert.ok(mayUse(f({methods:['metal.oreSmelting']}),'copperGreen'));assert.ok(!mayUse(f({methods:['metal.oreSmelting']}),'blueFrit'),'blue paint needs lime as well as copper');
 assert.ok(mayUse(f({methods:['metal.oreSmelting'],items:{lime:1}}),'blueFrit'));
 assert.ok(!mayBuild(f({methods:['build.stoneArch']}),'dome'));assert.ok(mayBuild(f({methods:['build.stoneArch']}),'trueArch'));
 assert.ok(mayBuild(f({methods:['build.stoneArch','build.limeBurning']}),'dome'));
 const classic=o=>paletteFor({...NO_FACTS,systems:{methods:false,ladderC:false,ladderD:false},...o});
 assert.ok(!mayUse(classic({age:1}),'woadBlue')&&mayUse(classic({age:2}),'woadBlue')&&mayBuild(classic({age:3}),'dome'),'a world without the systems keeps the old age gates');
 const blue=f({items:{woad:1}});
 assert.equal(family(earnedHex('#2f4f8a','cloth',blue)),'blue');assert.notEqual(family(earnedHex('#2f4f8a','paint',blue)),'blue','woad dyes cloth, it does not paint posts');
 assert.equal(family(earnedHex('#8c58a3','cloth',blue)),'blue','a banner whose own dye is not earned takes the rarest dye the people own');
 assert.equal(coloursShownLine(blue),'Colours shown: ochre, charcoal, dyed green, woad blue');
 assert.ok(colourPrestige(f({items:{woad:1,murex:1}})).total>colourPrestige(blue).total,'rarer colour, more prestige');
});
test('every registry skin and 40 seeds of generated societies: a Stone Age village has no blue, purple, strong green or dome',()=>{
 const skins=[...listSkins().filter(s=>s.grammar)];
 for(let seed=1;seed<=40;seed++)for(const s of Object.values(buildSkins(seed*7919+13,6).slots))if(s.grammar)skins.push(s);
 let checked=0,changed=0;
 for(const [i,skin] of skins.entries()){
  const e=earnSkin(skin,BASELINE);if(e!==skin)changed++;
  for(const k of ['wall','wall2','roof','trim','accent'])if(e.palette[k].course!=='turf')assert.ok(colourEarned(e.palette[k].hex,'paint',BASELINE),`${skin.id}.${k} ${e.palette[k].hex}`);
  assert.ok(colourEarned(e.palette.cloth.hex,'cloth',BASELINE)&&colourEarned(e.garb.body,'cloth',BASELINE)&&colourEarned(e.garb.trim,'cloth',BASELINE),skin.id+' cloth');
  assert.ok(!['vault','chhatri','feltDome'].includes(e.roof),skin.id+' roof '+e.roof);
  const look=earnLook(lookForSkin(e),BASELINE);for(const h of [...look.dyes.cloth,look.dyes.under,look.dyes.trim,look.dyes.accent])assert.ok(colourEarned(h,'cloth',BASELINE),skin.id+' dress '+h);
  if(i%3)continue; // generate buildings for a third of them (each is a full building grammar run)
  for(const type of ['hut','house','townhall','warehouse','gate'])for(const era of [0,1]){
   const spec=specFor(100+i,i%6,type,era,skin,BASELINE,i+3);assert.ok(spec,type);
   for(const c of colours(spec)){assert.ok(colourEarned(c.hex,c.use,BASELINE),`${skin.id} ${type} era ${era}: ${c.mat} ${c.hex} (${family(c.hex)})`);checked++;}
   assert.ok(!spec.parts.some(isDomeRoof),`${skin.id} ${type} era ${era} has a dome roof`);
  }
 }
 assert.ok(checked>2000&&changed>10,`scanned ${checked} colours, ${changed} skins changed`);
});
test('the plain Village grammar (no skin) is restricted too',()=>{
 for(const type of TYPES)for(const era of [0,1]){const spec=specFor(5,0,type,era,null,BASELINE);if(!spec)continue;
  for(const c of colours(spec))assert.ok(colourEarned(c.hex,c.use,BASELINE),`${type} ${c.mat} ${c.hex}`);assert.ok(!spec.parts.some(isDomeRoof),type);}
 const raw=specFor(5,0,'market',2,null,undefined);assert.equal(raw.materials,undefined,'no allowance = the raw grammar, untouched');
});
test('a seeded Full Hearthwild village: every society starts in earths; woad gives blue banners; the arch and lime give domes; rivals follow the same rule',()=>{
 const g=full(4242),seed=g.state.seed;assert.ok(coloursOn(g),'New game sets the colours option');
 const teams=g.state.tribes.map(t=>t.id);assert.ok(teams.length>=3);
 for(const team of teams){
  const a=societyPalette(g,team);assert.equal(a.key,BASELINE.key,`team ${team} starts with earths only: ${a.key}`);
  const skin=skinOfTeam(g.state,team);
  for(const b of g.state.buildings.filter(b=>b.team===team).slice(0,12)){const spec=carvedBuildingSpec({worldSeed:seed,type:b.type,id:b.id,era:0,footprint:{w:b.w,d:b.d},settlementSeed:team,earned:a,...(skin?{skin,heraldry:villageHeraldry(seed,team)}:{})});if(!spec)continue;
   for(const c of colours(spec))assert.ok(colourEarned(c.hex,c.use,a),`team ${team} ${b.type}: ${c.mat} ${c.hex}`);assert.ok(!spec.parts.some(isDomeRoof));}
  for(const type of ['hut','townhall','gate']){const spec=specFor(seed,team,type,0,skin,a);for(const c of colours(spec))assert.ok(colourEarned(c.hex,c.use,a),`team ${team} ${type}: ${c.mat} ${c.hex}`);assert.ok(!spec.parts.some(isDomeRoof));}
 }
 assert.equal(civicPrestige(g,0).colours.length,0);const before=civicPrestige(g,0).total;
 // the player and a rival each come by woad: blue cloth, and only cloth
 const blueSkin=listSkins().find(s=>s.id==='civ:tigrane'); // cloth #2f4f8a, trim #2f4f8a, vaulted roofs and halls
 for(const team of [0,teams[1]]){
  const t=g.tribe(team);t.items={...(t.items||{}),woad:6};
  const a=societyPalette(g,team);assert.ok(mayUse(a,'woadBlue')&&!mayUse(a,'blueFrit'),'team '+team);
  const hall=specFor(seed,team,'townhall',1,blueSkin,a),cloth=colours(hall).filter(c=>c.use==='cloth');
  assert.ok(cloth.length&&cloth.every(c=>family(c.hex)==='blue'),'woad unlocks blue banners for team '+team);
  assert.ok(colours(hall).filter(c=>c.use==='paint').every(c=>family(c.hex)!=='blue'||hexHsl(c.hex)[1]<=.2),'posts and trim stay unpainted');
  assert.ok(!colours(specFor(seed,team,'townhall',1,blueSkin,BASELINE)).some(c=>family(c.hex)==='blue'&&hexHsl(c.hex)[1]>.2),'and without woad there is none');
 }
 assert.ok(civicPrestige(g,0).total>before,'the colour shows in prestige');assert.deepEqual(civicPrestige(g,0).colours.map(r=>r.id),['woadBlue','dyeGreen']);
 assert.ok(coloursPrestige(g,teams[1]).total>0,'a rival earns the same prestige row');
 // domes: Steppan yurts and the poor round hut are domes in the raw grammar
 const dome=listSkins().find(s=>s.id==='civ:steppan'),domed=(a,era)=>['hut','house','townhall'].some(type=>[1,2,3,4,5,6].some(id=>specFor(seed,0,type,era,dome,a,id).parts.some(isDomeRoof)));
 assert.ok(domed(undefined,2),'the raw grammar has domes');assert.ok(!domed(societyPalette(g,0),2),'not yet earned');
 assert.equal(earnSkin(blueSkin,societyPalette(g,0)).roof,'flatParapet');assert.equal(earnSkin(blueSkin,societyPalette(g,0)).forms.hall,'terrace');assert.equal(earnSkin(blueSkin,societyPalette(g,0)).forms.gate,'lintel');
 working(g,0,'build.stoneArch');assert.ok(mayBuild(societyPalette(g,0),'trueArch')&&!mayBuild(societyPalette(g,0),'dome'));
 assert.equal(earnSkin(blueSkin,societyPalette(g,0)).forms.gate,'arch');
 working(g,0,'build.limeBurning');const a=societyPalette(g,0);assert.ok(mayBuild(a,'dome')&&mayBuild(a,'vault'));
 assert.ok(domed(a,2),'the dome method unlocks domes');assert.equal(earnSkin(blueSkin,a).roof,'vault');
 assert.ok(!mayBuild(societyPalette(g,teams[1]),'dome'),'the rival has not learned it');
 working(g,teams[1],'build.stoneArch');working(g,teams[1],'build.limeBurning');assert.ok(mayBuild(societyPalette(g,teams[1]),'dome'),'and earns it the same way');
 // the flag survives a save; reading the palette never writes state
 const snap=JSON.stringify(g.state);societyPaletteFacts(g,0);societyPalette(g,2);assert.equal(JSON.stringify(g.state),snap);
 const g2=new Game();decodeGame(g2,encodeGame(g));assert.equal(g2.state.colours,1);
});
test('a classic game has no colours prestige row and its civic prestige is unchanged by dyes',()=>{
 const g=new Game();g.reset(4242,undefined,{});g.enterIsland();
 assert.equal(g.state.colours,undefined);const before=civicPrestige(g,0);
 g.tribe(0).items={...(g.tribe(0).items||{}),woad:6,murex:20};
 assert.deepEqual(civicPrestige(g,0),before);assert.equal(civicPrestige(g,0).colours,undefined);
 assert.equal(societyPalette(g,0).key,BASELINE.key,'age 0, no methods system: earths only');
});
test('undyed banners carry painted soot bands; dyed ones do not',()=>{
 const skin=listSkins().find(s=>s.id==='civ:rusvolt'),plain=specFor(9,0,'townhall',1,skin,BASELINE),dyed=specFor(9,0,'townhall',1,skin,paletteFor({...NO_FACTS,items:{woad:1}}));
 const bands=s=>s.parts.filter(p=>p.mat==='era:soot').length;
 assert.ok(bands(plain)>=1&&bands(plain)<=12,'bands '+bands(plain));assert.equal(bands(dyed),0);
 assert.equal(restrictSpec(plain,undefined),plain);
});
