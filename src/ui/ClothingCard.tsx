import {isClothingShelter} from '../game/workplaceTypes';
import {useState} from 'react';
import {Shirt} from 'lucide-react';
import type {Engine} from '../game/engine';
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import {availableInput} from '../game/buildingStores';
import {GARMENT_WARMTH,ITEM_NAMES,PRODUCTION_RECIPES,type ItemKind,type ProductionRecipe} from '../game/production';
import {textileRecipeIssue,type GarmentKind} from '../game/textiles';
import {hideReserveIssue} from '../game/clothingGuide';
import {FIBRE_RULES} from '../game/fibre';
import {isDependent} from '../game/settlement';
import {wardrobeTarget} from '../game/wardrobeTarget';
import {personName} from '../game/people';
import {useLifecycleAction} from './useLifecycleAction';

const garments=[
 ['lightClothes','Light tunic','Hot days',['sewFibreClothes','sewLightClothes']],
 ['skinClothes','Hide tunic','Cool days',['sewHideClothes','sewSkinClothes']],
 ['leatherClothes','Leather clothes','Chilly days',['sewLeatherClothes']],
 ['woolCoat','Wool coat','Cold weather',['sewWoolCoat','sewFeltCoat']],
 ['hideCoat','Lined hide coat','Deep cold',['sewHideCoat']],
] as const satisfies readonly (readonly [GarmentKind,string,string,readonly ProductionRecipe[]])[];
const hint:Partial<Record<ItemKind,string>>={
 rawHide:'Hunt or slaughter for hides',driedSkin:'Clean hides at the butcher, then dry them on a rack',
 leather:'Tan cleaned hides with bark tannin',woolCloth:'Wash, spin and weave sheep fleece',felt:'Wash sheep fleece and work it into felt',
 cordage:'Twist plant fibre into cordage',cloth:'Spin plant fibre, then weave the yarn',
};
type Availability={id:ProductionRecipe;issue?:string|null};
export function clothingRows(g:Game,tailor?:Building,availability?:readonly Availability[]){
 const stock=g.tribe(0).items??{},sites=tailor?[tailor]:g.state.buildings.filter(b=>isClothingShelter(b.type)&&b.team===0&&b.hp>0&&g.finished(b));
 const known=g.state.fibre?.patches.some(p=>p.knownTeams.includes(0)&&p.remaining>=FIBRE_RULES.batch&&g.state.trees.some(t=>t.id===p.treeId&&t.amount>=FIBRE_RULES.standingWoodPerBatch));
 return garments.map(([kind,name,use,recipes])=>{
  const paths=recipes.map(recipe=>{
   const inputs=Object.entries(PRODUCTION_RECIPES[recipe].inputs) as [ItemKind,number][];
   const text=inputs.map(([key,n])=>n+' '+ITEM_NAMES[key]).join(' + ');
   const rows=(sites.length?sites:[undefined]).map(site=>inputs.map(([key,need])=>({key,need,have:site?availableInput(g,site,key):stock[key]??0})));
   const missing=(row:typeof rows[number])=>row.reduce((n,x)=>n+Math.max(0,x.need-x.have),0);
   const best=rows.sort((a,b)=>missing(a)-missing(b))[0],short=best.find(m=>m.have<m.need);
   const reserve=recipe==='sewHideCoat'&&hideReserveIssue(g,0,recipe);
   const issue=!sites.length?'Finish a clothing shelter':reserve?'Save scarce hides for tunics':
    short?(short.key==='plantFibre'?(known?'Gather fibre from a surveyed tree':'Survey living trees for fibre'):hint[short.key]??'Collect '+ITEM_NAMES[short.key])+
      ' · '+Math.floor(short.have)+'/'+short.need+' '+ITEM_NAMES[short.key]:
    textileRecipeIssue(g,0,recipe)??availability?.find(a=>a.id===recipe)?.issue??null;
   return{text,issue,short:missing(best)};
  });
  const best=paths.find(p=>!p.issue)??paths.find(p=>!p.short)??paths[0];
  return{kind,name,use,warmth:GARMENT_WARMTH[kind],count:stock[kind]??0,cost:paths.map(p=>p.text).join(' or '),issue:best.issue};
 });
}
export function ClothingCard({engine,tailor,availability,withWardrobeAction=false}:{engine:Engine;tailor?:Building;availability?:readonly Availability[];withWardrobeAction?:boolean}){
 const g=engine.game,action=useLifecycleAction(engine),[feedback,setFeedback]=useState('');
 const rows=clothingRows(g,tailor,availability),items=g.tribe(0).items??{};
 const adults=g.state.units.filter(u=>u.hp>0&&u.team===0&&!u.prisoner&&!isDependent(g,u));
 const scout=adults.find(u=>u.selected)??adults.find(u=>u.type==='worker')??adults[0];
 const epoch=engine.dispatchEpoch,automatic=g.state.keepWardrobe===true,target=withWardrobeAction?wardrobeTarget(g):undefined;
 function toggle(){
  if(engine.disposed||engine.dispatchEpoch!==epoch)return;
  void action.run(()=>engine.dispatch({kind:'outfit-village',enabled:!automatic,standing:true},{selectedUnitIds:[]},{notice:false}),result=>{
   if(result.epoch!==engine.dispatchEpoch)return;
   setFeedback(result.accepted?'':result.reason);
   engine.pushHud();
  });
 }
 function survey(){
  if(!scout||engine.disposed||engine.dispatchEpoch!==epoch)return;
  void action.run(()=>engine.dispatch({kind:'survey-fibre',unitId:scout.id}),result=>{
   if(result.epoch!==engine.dispatchEpoch)return;
   setFeedback(result.accepted?'Fibre found. A worker can gather inner bark here.':'No new patch here. Explore farther into the woods.');
   engine.pushHud();
  });
 }
 return <details className="hw-card text-xs" aria-label="Clothing">
  <summary className="min-h-11 cursor-pointer py-3"><Shirt size={18} className="mx-1 inline" aria-hidden="true"/>
   <strong>{withWardrobeAction?'Clothing':'Warmth & materials'}</strong> · {rows.reduce((n,r)=>n+r.count,0)} in store
  </summary>
  {target&&<div className="flex flex-wrap items-center gap-2">
   <button className="min-h-11 rounded border border-bronze/40 px-3" type="button" aria-pressed={automatic}
    disabled={action.busy||!!g.state.ended} onClick={toggle}>{automatic?'Stop automatic clothing':'Keep everyone clothed'}</button>
   <small>{target.missingWarm||target.missingLight?`Still needed · ${target.missingWarm} warm · ${target.missingLight} light`:'Enough warm and light outfits for all'}</small>
  </div>}
  <p className="text-parchment-dim">Warmth when new and dry</p>
  <ul>{rows.map(row=><li key={row.kind} className="border-b border-parchment/10 py-2">
   <div className="flex flex-wrap justify-between gap-x-2"><strong>{row.name} · {row.count} stored</strong><span>+{row.warmth}°C · {row.use}</span></div>
   <div>{row.cost}</div>
   <small className="text-parchment-dim">{row.issue??'Materials ready'}</small>
  </li>)}</ul>
  <p className="mt-2">{items.plantFibre??0} plant fibre · {items.rawHide??0} raw hides · {items.driedSkin??0} dried skins · {items.rawWool??0} fleece</p>
  <p className="text-parchment-dim">Plant fibre comes from inner bark. Survey within {FIBRE_RULES.surveyRadius} m of living trees.</p>
  {scout&&<button className="min-h-11 rounded border border-bronze/40 px-3" type="button" disabled={action.busy||!!g.state.ended} onClick={survey}>Survey fibre near {personName(scout)}</button>}
  {(feedback||action.error)&&<p role="status">{action.error||feedback}</p>}
 </details>;
}
