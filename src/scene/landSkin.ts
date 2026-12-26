import {CIVS,type CivId,type CivMaterials} from './civStyles';
import {hashSeed} from './buildingParts';
import type {CivSkin} from './civSkin';
import type {ProvinceKind} from '../game/ecologicalProvinces';
/** The land gives the walls and the climate gives them their shape; the people give the woodwork, the marks and the cloth. A town in the pine woods is of logs, one in the dry
 *  river land of mud brick with flat roofs, one in the high valleys of fitted stone, whoever lives there. Of the ways of building a land allows each people keeps to one,
 *  so two neighbours in one land still differ. The lands and the real traditions behind them: docs/research/late-buildings.md and the project's peoples kit. */
export const LAND_WAYS:Readonly<Record<ProvinceKind,readonly CivId[]>>={
 meadow:['brythen','hanrei','tigrane'],
 'mixed-woodland':['hanrei','brythen','skoldar'],
 'conifer-forest':['rusvolt','skoldar'],
 alpine:['quillan','hanrei'],
 wetland:['mekhari','kaaltun','vedara'],
 'dry-scrub':['sahelan','aureline','steppan'],
 arid:['nilemark','sandrill','tigrane','sahelan'],
 'warm-coast':['aureline','vedara','kaaltun','mekhari'],
};
/** Which way of building this people takes up in this land: its own where that fits. */
export function landWay(own:CivId,peopleId:string,land:ProvinceKind):CivId{
 const ways=LAND_WAYS[land];return ways.includes(own)?own:ways[hashSeed(peopleId,'land',land)%ways.length];
}
/** Walls, roofs and floors are of what the land gives, in its own courses, a shade nearer to what this people likes; woodwork, marks and cloth are the people's. */
const HINT=.22;
const mix=(a:string,b:string,k:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
export function landMaterials(own:CivMaterials,land:CivMaterials):CivMaterials{
 const of=(k:'wall'|'wall2'|'roof'|'ground',hint:number)=>({...land[k],hex:mix(land[k].hex,own[k].hex,hint)});
 return{...own,wall:of('wall',HINT),wall2:of('wall2',HINT),roof:of('roof',HINT*.6),ground:of('ground',0)};
}
const made=new WeakMap<CivSkin,Map<CivId,CivSkin>>();
/** The same people, building with what this land has. The same object every time for the same people and land. */
export function landSkin(skin:CivSkin|null,land:ProvinceKind|undefined):CivSkin|null{
 if(!skin?.grammar||!land)return skin;const way=landWay(skin.grammar,skin.id,land);if(way===skin.grammar)return skin;
 let l=made.get(skin);if(!l)made.set(skin,l=new Map());let s=l.get(way);
 if(!s){const {forms:_,...rest}=skin,home=CIVS[way];void _;s={...rest,id:`${skin.id.replace(/^civ:/,'of:')}@${way}`,mode:'remix',grammar:way,palette:landMaterials(skin.palette??CIVS[skin.grammar].materials,home.materials),roof:home.roof,granary:home.granary};l.set(way,s);}
 return s;
}
