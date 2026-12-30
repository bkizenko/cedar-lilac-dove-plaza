/** The one door from the building layer to the models of the later ages (medieval, 4, to the last age, solar, 10). `lateVariant` answers null for
 *  anything it does not draw, and then the older drawing is used. Pure: same building, same answer. */
import {fitToFootprint,hashSeed,seededRandom,specBounds,type BuildingSpec,type Part} from '../../buildingParts';
import type {CivSkin} from '../../civSkin';
import type {CivId} from '../../civStyles';
import type {PaletteAllowance} from '../../../game/palette/rules';
import {AGE_BUILDINGS} from '../../../game/ages/table';
import {rotateParts} from '../../buildingFamilies';
import {Kit,thin} from './kit';
import {lateHome,type Made} from './homes';
import {lateMaterials} from './materials';
import {battered,stageOf,underWork} from './work';
import * as V from './civic';
import * as I from './industry';
import {church,churchColours,orthodoxMonastery} from './church';
import {LATE_STYLES,STYLE_OF_LAND,lookOfAge,type LateLook,type LateStyle} from './styles';
export type LateInput={type:string;/** whose faith the building serves: the player's people are Eastern Orthodox */orthodox?:boolean;era:number;worldSeed:number;id:number;footprint:{w:number;d:number};skin?:CivSkin|null;habitat?:string;storeys?:number;communal?:boolean;prosperity?:number;condition?:number;lit?:boolean;earned?:PaletteAllowance;settlementSeed?:number;/** a world without air */airless?:boolean;/** share of the building work done */progress?:number;/** docks: where the water lies */waterSide?:'+x'|'-x'|'+z'|'-z'};
export type LateContext={k:Kit;s:LateStyle;look:LateLook;age:number;civ:CivId;w:number;d:number;floors:number;wealth:number;wear:number;lit:boolean;airless?:boolean};
const mirror=(p:Part):Part=>({...p,pos:[-p.pos[0],p.pos[1],p.pos[2]],...(p.rot?{rot:[p.rot[0],-p.rot[1],-p.rot[2]]}:{}),...(p.ends?{ends:p.ends.map(e=>[-e[0],e[1],e[2]]) as unknown as Part['ends']}:{}),...(p.anim?{anim:{...p.anim,pivot:[-p.anim.pivot[0],p.anim.pivot[1],p.anim.pivot[2]]}}:{})});
export type LateVariant={key:string;make:()=>BuildingSpec};
type Maker=(c:LateContext)=>Made;
/** Different models one people keeps for a type at each level of wealth: enough that a street does not repeat side by side, few enough to share
 *  meshes. Every model on screen is one more draw call, and draw calls are what a small Mac runs out of first. */
const HOMES=5,OTHERS=4;
const MAKERS:Record<string,{from:number;make:Maker;count?:number}>={
 hut:{from:4,count:HOMES,make:c=>lateHome(c.k,c.s,{...c,small:!isLarge(c),communal:isLarge(c),floors:isLarge(c)?Math.max(2,c.floors):c.floors})},
 house:{from:4,count:HOMES,make:c=>lateHome(c.k,c.s,c)},

 // halls, faith, learning, care
 townhall:{from:4,make:V.townhall},temple:{from:4,make:V.temple},university:{from:4,make:c=>V.college(c)},library:{from:0,make:c=>V.college(c,{books:true})},
 guildHall:{from:0,make:V.guildHall},inn:{from:0,make:V.inn},schoolhouse:{from:4,make:V.schoolhouse},hospital:{from:4,make:V.hospital},countingHouse:{from:0,make:V.countingHouse},lazaret:{from:0,make:V.lazaret},prison:{from:0,make:V.prison},exchange:{from:0,make:V.exchange},
 workersHall:{from:0,make:V.workersHall},newsroom:{from:0,make:V.newsroom},theatre:{from:4,make:V.theatre},monastery:{from:0,make:V.monastery},bathhouse:{from:4,make:V.bathhouse},mootHall:{from:4,make:V.guildHall},
 market:{from:4,make:V.market},barracks:{from:4,make:V.barracks},stables:{from:4,make:V.stables},watchtower:{from:4,make:c=>V.watchtower(c)},keep:{from:4,make:V.keep},
 bellTower:{from:0,make:c=>V.watchtower(c,{bell:true})},lighthouse:{from:4,make:c=>V.watchtower(c,{light:true})},observatory:{from:0,make:c=>V.pavilion(c,'observatory')},
 telegraphOffice:{from:0,make:c=>V.pavilion(c,'telegraph')},cableHouse:{from:0,make:c=>V.pavilion(c,'cable')},hotline:{from:0,make:c=>V.pavilion(c,'hotline')},substation:{from:0,make:c=>V.pavilion(c,'substation')},
 // stores
 warehouse:{from:4,make:c=>V.store(c)},titheBarn:{from:0,make:c=>V.store(c,{barn:true})},raisedGranary:{from:4,make:c=>V.store(c,{raised:true})},coldStore:{from:0,make:c=>V.store(c,{cold:true})},arsenal:{from:0,make:c=>V.store(c,{arms:true})},
 dock:{from:4,make:V.quay},
 // shops
 ...Object.fromEntries((Object.entries({workshop:'bench',tabletHouse:'scribe',smithy:'smith',wheelwright:'wheel',weavingHall:'loom',dyeHouse:'dye',masonYard:'mason',saltworks:'salt',potter:'pots',kiln:'kiln',tailor:'tailor',tanner:'tan',fibreWorkshop:'loom',butcher:'meat',dryrack:'rack',smokehouse:'smoke',oven:'oven',press:'press'}) as [string,I.Trade][]).map(([t,trade])=>[t,{from:4,make:(c:LateContext)=>I.craft(c,trade)}])),
 fullingMill:{from:0,make:c=>I.craft(c,'fuller')},armoury:{from:0,make:c=>I.craft(c,'arms')},printShop:{from:0,make:c=>I.craft(c,'print')},powderMill:{from:0,make:c=>I.craft(c,'powder')},saltpetreWorks:{from:0,make:c=>I.craft(c,'salt')},mercuryWorks:{from:0,make:c=>I.craft(c,'kiln')},
 // heat and iron
 forge:{from:4,make:c=>I.forge(c,'forge')},bloomery:{from:4,make:c=>I.forge(c,'forge')},blastForge:{from:0,make:c=>I.forge(c,'blast')},steelworks:{from:0,make:c=>I.forge(c,'steel')},mint:{from:4,make:c=>I.forge(c,'mint')},silverYard:{from:0,make:c=>I.forge(c,'silver')},pumpHouse:{from:0,make:c=>I.forge(c,'pump')},
 ironworks:{from:0,make:I.ironworks},brickworks:{from:0,make:I.brickworks},colliery:{from:0,make:c=>I.pit(c,'colliery')},coalPit:{from:0,make:c=>I.pit(c,'coal')},uraniumMine:{from:0,make:c=>I.pit(c,'uranium')},plantation:{from:0,make:I.cottonGround},cottonMill:{from:0,make:I.mill},cottonGround:{from:0,make:I.cottonGround},guanoDiggings:{from:0,make:I.diggings},quarry:{from:4,make:I.quarry},
 // water below and above ground
 fountainHouse:{from:4,make:c=>I.basins(c,'fountain')},drainWorks:{from:0,make:c=>I.basins(c,'drain')},waterworks:{from:0,make:c=>I.basins(c,'water')},sewageWorks:{from:0,make:c=>I.basins(c,'sewage')},wasteVault:{from:0,make:c=>I.basins(c,'waste')},iceWorks:{from:0,make:c=>I.basins(c,'ice')},
 // wire, oil, air
 powerStation:{from:0,make:I.powerStation},machineShop:{from:0,make:I.machineShop},oilWell:{from:0,make:I.oilWell},refinery:{from:0,make:I.refinery},nitrogenWorks:{from:0,make:I.nitrogen},radioStation:{from:0,make:I.radio},armourWorks:{from:0,make:c=>I.hangar(c,'tank')},airfield:{from:0,make:c=>I.hangar(c,'air')},airport:{from:0,make:I.airport},golfCourse:{from:0,make:I.golf},
 // the split atom
 reactor:{from:0,make:I.reactor},enrichmentWorks:{from:0,make:I.enrichment},weaponsLab:{from:0,make:c=>I.lab(c,'weapons')},rocketBase:{from:0,make:I.silo},radarStation:{from:0,make:I.radar},
 // chips, sums and daylight
 chipWorks:{from:0,make:I.chips},dataHall:{from:0,make:I.dataHall},robotWorks:{from:0,make:c=>I.lab(c,'robots')},windFarm:{from:0,make:I.windFarm},soilWorks:{from:0,make:I.soil},spaceport:{from:0,make:c=>I.hangar(c,'space')},solarField:{from:0,make:I.solarField},batteryHouse:{from:0,make:I.battery},panelWorks:{from:0,make:I.panelWorks},
 dome:{from:0,make:c=>I.dome(c,'home')},closedGarden:{from:0,make:c=>I.dome(c,'garden')},airWorks:{from:0,make:I.airWorks},growHouse:{from:0,make:I.growHouse},
};
/** A people may hold such a building before it is counted into the age (a craft found early): it is still built the way that age builds. */
const OWN_AGE:Record<string,number>=Object.fromEntries([...Object.entries(AGE_BUILDINGS).map(([t,b])=>[t,b.age] as const),['ironworks',6],['brickworks',5],['colliery',6],['powerStation',7],['machineShop',7],['telegraphOffice',7]]);
/** Plain houses and shops, many of a kind: far away one shared stand-in draws them all. Halls, towers and works keep their outline. */
const SOON=new Set(['hut','house','workshop','tailor','potter','tanner','butcher','fibreWorkshop','weavingHall','dyeHouse','printShop','armoury','tabletHouse','smithy','oven','smokehouse','inn','warehouse']);
const isLarge=(c:{w:number})=>c.w>6.4;
/** Where there is no air, the hall, stores and shops are rooms that hold their own. */
const SEALED:Record<string,Maker>={townhall:c=>I.habitat(c,'hall'),warehouse:c=>I.habitat(c,'store'),workshop:c=>I.habitat(c,'shop'),library:c=>I.habitat(c,'shop'),observatory:c=>I.habitat(c,'shop')};
/** In every age, from the first. */
const ORTHODOX:Record<string,{from:number;make:Maker;count?:number}>={temple:{from:0,make:church},monastery:{from:0,make:orthodoxMonastery}};
export const LATE_TYPES=()=>Object.keys(MAKERS);
export const hasLateModel=(type:string,era:number)=>{const m=MAKERS[type];return !!m&&era>=m.from;};
export function lateVariant(i:LateInput):LateVariant|null{
 const faith=i.orthodox?ORTHODOX[i.type]:undefined,own=faith??MAKERS[i.type],m=own&&i.airless&&SEALED[i.type]?{...own,make:SEALED[i.type]}:own;if(!m||i.era<m.from)return null;
 const age=Math.max(4,OWN_AGE[i.type]??0,Math.min(10,Math.floor(i.era))),look=lookOfAge(age),civ:CivId=i.skin?.grammar??STYLE_OF_LAND[i.habitat??'plains']??'brythen',s=LATE_STYLES[civ][look];
 const count=m.count??OTHERS,index=hashSeed(i.worldSeed,'late',i.id)%count,wealth=i.prosperity===undefined?.35+.5*(index/Math.max(1,count-1)):i.prosperity<.34?.15:i.prosperity<.67?.5:.9;
 const wear=i.condition===undefined||i.condition>=.7?.1:i.condition>=.4?.4:.75,floors=Math.max(1,Math.min(10,Math.round(i.storeys??1))),w=Math.round(i.footprint.w*100)/100,d=Math.round(i.footprint.d*100)/100;
 const lookKey=look+(m===MAKERS.house||m===MAKERS.hut?'':age),skinKey=i.skin?.palette?i.skin.id+(i.skin.mode==='preset'?'':i.skin.palette.wall.hex+i.skin.palette.roof.hex+i.skin.palette.accent.hex+i.skin.palette.cloth.hex):'-';
 const base=[faith?'orthodox':'late',i.type,civ,lookKey,skinKey,i.settlementSeed??0,index,w,d].join('|'),stage=stageOf(i.progress),key=[base,wealth,wear,stage??'',i.type==='dock'?i.waterSide??'+z':'',floors,i.lit===false?'cold':'lit',i.airless?'sealed':'',i.earned?.key??''].join('|');
 return {key,make:()=>{
  // the seed leaves out floors, wealth and wear: a house that grows or ages stays the same house
  const turn=i.type==='dock'?{'+z':0,'+x':1,'-z':2,'-x':3}[i.waterSide??'+z']:0,bw=turn%2?d:w,bd=turn%2?w:d; // a quay is planned toward +z, then turned to its water
  const seed=hashSeed(i.worldSeed,base),build=(sw:number,sd:number)=>{const k=new Kit(seededRandom(seed),s.frame);return {k,made:m.make({k,s,look,age,civ,w:bw*sw,d:bd*sd,floors,wealth,wear,lit:i.lit!==false,airless:i.airless})};};
  // Eaves and balconies may reach past the plot: then the whole house is drawn a little smaller, never squeezed, so roofs keep their pitch.
  let sw=1,sd=1;if(count===OTHERS&&index>1){sw=.93;sd=.96;}let b=build(sw,sd);
  for(let n=0;n<4;n++){const q=specBounds({parts:b.k.parts} as BuildingSpec),fx=(bw/2-.05)/Math.max(-q.minX,q.maxX),fz=(bd/2-.05)/Math.max(-q.minZ,q.maxZ);if(fx>=1&&fz>=1)break;sw*=Math.min(1,fx*.995);sd*=Math.min(1,fz*.995);b=build(sw,sd);}
  // works, halls and shops: every other one is laid out the other way round
  if(count===OTHERS&&index%2){b.k.parts=b.k.parts.map(mirror);b.k.vents=b.k.vents.map(v=>({...v,x:-v.x}));b.made={entry:{...b.made.entry,x:-b.made.entry.x}};}
  if(i.type==='dock'){const q=turn,a=q*Math.PI/2,e=b.made.entry;b.k.parts=rotateParts(b.k.parts,q);b.made={entry:{...e,x:e.x*Math.cos(a)+e.z*Math.sin(a),z:-e.x*Math.sin(a)+e.z*Math.cos(a)}};}
  const {k,made}=b,spec:BuildingSpec={family:'late',variantKey:key,footprint:{w,d},parts:thin(k.parts),entry:made.entry,...(k.top?{card:{...k.top,...(SOON.has(i.type)?{soon:true}:{})}}:{}),...(k.vents.length?{vents:k.vents}:{}),notes:{reference:'docs/research/late-buildings.md'},
   materials:faith?((t,q)=>({...t,plaster:{...t.plaster,hex:q.wall},stone:{...t.stone,hex:q.band},tile:{hex:q.dome,roughness:q.dome==='#c79a34'?.42:.75,grain:0,course:'bare'},clothRed:{hex:q.cross,roughness:.35,grain:0,course:'bare'},woodLight:{...t.woodLight,hex:'#f2ece0'}}) as typeof t)(lateMaterials(s,look,i.skin,i.earned,seededRandom(seed^0x5bd1),wear),churchColours(civ,hashSeed(i.worldSeed,'church',i.settlementSeed??i.id)%60)):lateMaterials(s,look,i.skin,i.earned,seededRandom(seed^0x5bd1),wear),tex:{era:Math.min(5,age),wear}};
  const done=fitToFootprint(spec,.05);return stage!==undefined?underWork(done,stage,look,seededRandom(seed^0x3c6ef372)):battered(done,wear,seededRandom(seed^0x1f83d9ab));
 }};
}
