// Owner: "I don't understand why these storehouses are 10 feet in the air." Every people's buildings stand close to the ground: the floor is at
// knee height over the earth, and on a slope the building is cut in and any gap below is closed by a low footing, never open tall legs.
import test from 'node:test';import assert from 'node:assert/strict';
import {carvedVariantFor,variantSpec,CARVED_TYPES} from '../src/scene/buildingStyleMap.ts';
import {presetSkin} from '../src/scene/civSkin.ts';import {CIV_IDS} from '../src/scene/civStyles.ts';
import {partBounds} from '../src/scene/buildingParts.ts';import {groundPlanOf} from '../src/scene/groundPlan.ts';
import {foundationProfile,setGroundPlanProvider} from '../src/scene/foundations.ts';import {buildingGroundSupports} from '../src/scene/buildingGrounding.ts';
import {BUILDINGS} from '../src/game/constants.ts';import {assessSite,siteRecord} from '../src/game/slopeTiers.ts';
const tilt=deg=>(x,z)=>20+Math.tan(deg*Math.PI/180)*(.8*x+.6*z);
const NOT_ROOMS=new Set(['bridge','aqueduct','dock','farm','pen','palisade','gate','trench','moat','canal','stonewall','grove','cairn','cornerstone','hearth','lumber','quarry','watchtower']);
const types=CARVED_TYPES.filter(t=>BUILDINGS[t]&&!NOT_ROOMS.has(t));
const variant=(civ,type,era,id,w=BUILDINGS[type].w,d=BUILDINGS[type].d)=>variantSpec(carvedVariantFor({worldSeed:4,type,id,era,footprint:{w,d},settlementSeed:0,habitat:['plains','wetland'][id%2],...(civ?{skin:presetSkin(civ)}:{})}));
/** Underside of the lowest room of a drawn building, in metres over its own ground line. */
function roomFloor(spec){let lo=Infinity;for(const p of spec.parts){if(!/^(box|cylinder)$/.test(p.shape))continue;const b=partBounds(p);if(b.maxY-b.minY>=1&&(b.maxX-b.minX)*(b.maxZ-b.minZ)>=2.2)lo=Math.min(lo,b.minY);}return lo;}
/** Height of a deck (a wide thin slab with a room on it). */
function deckHeight(spec){let hi=0;for(const p of spec.parts){if(p.shape!=='box'||p.rot||p.lod<2)continue;const b=partBounds(p);if(b.maxY-b.minY<.35&&(b.maxX-b.minX)*(b.maxZ-b.minZ)>5&&/wall2|woodDark/.test(p.mat)&&b.minY<2.6)hi=Math.max(hi,b.minY);}return hi;}
test('no people raises a floor above knee height in its own style',()=>{
 let n=0;for(const civ of[null,...CIV_IDS])for(const type of types)for(const era of[0,1,3])for(const id of[1,2]){
  const s=variant(civ,type,era,id);if(!groundPlanOf(s).raised)continue;const f=roomFloor(s);if(f===Infinity)continue;n++;assert.ok(f<=.85,`${civ} ${type} era ${era}: floor ${f.toFixed(2)} m`);}
 assert.ok(n>20,`raised buildings seen ${n}`);
 for(const type of['house','townhall'])for(const id of[1,2,3])assert.ok(deckHeight(variant('mekhari',type,3,id))<=.8,'water people build low decks too');
});
test('on any slope that may be built on, no open leg or gap under a building is taller than a waist',()=>{
 const plans=new Map();setGroundPlanProvider((g,b)=>plans.get(b)??null);let checked=0,worst=0;
 try{
  for(const civ of['aureline','hanrei','mekhari','brythen','skoldar','kaaltun'])for(const type of['warehouse','house','hut','potter','dryrack','townhall'])for(const deg of[0,6,12,17,22]){
   const {w,d}=BUILDINGS[type],H=tilt(deg),a=assessSite(H,type,0,0,w,d);if(!a.ok)continue;
   const spec=variant(civ,type,1,3),plan={...groundPlanOf(spec),yaw:0};
   // both a site assessed today and an older save that still says "posts"
   for(const site of[siteRecord(a),{v:1,tier:'steep',foundation:'stilts',slope:deg,fall:a.fall,extraWork:0,wood:0,stone:0}]){
    const b={id:1,type,team:0,x:0,z:0,y:0,w,d,hp:1,build:1,...(site?{site}:{})};plans.set(b,plan);
    const g={world:{heights:new Float32Array(1)},state:{buildings:[b]},height:H,terrainRevision:()=>0},{level}=foundationProfile(g,b),boxes=buildingGroundSupports(g,b);
    assert.ok(level<=Math.max(...[-1,1].flatMap(x=>[-1,1].map(z=>H(x*w/2,z*d/2))))+.6,'never above the uphill ground by more than a knee');
    const posts=boxes.filter(p=>p.kind==='post');for(const p of posts){const shown=p.y+p.height/2-H(p.x,p.z);worst=Math.max(worst,shown);assert.ok(shown<=1.05,`${civ} ${type} ${deg}: post shows ${shown.toFixed(2)} m`);}
    // under each of the building's own legs the ground or a wide closed base meets it
    if(plan.raised)for(const leg of plan.piers){const gap=level-H(leg.x,leg.z);if(gap<=.3)continue;
     assert.ok(boxes.some(p=>p.length>2&&p.width>2&&Math.abs(leg.x-p.x)<=p.length/2&&Math.abs(leg.z-p.z)<=p.width/2&&p.y+p.height/2>=level-.03&&p.y-p.height/2<=H(leg.x,leg.z)),`${civ} ${type} ${deg}: leg hangs ${gap.toFixed(2)} m over the slope`);checked++;}
   }}
 }finally{setGroundPlanProvider(null);}
 assert.ok(checked>20,`legs checked ${checked}`);
});
