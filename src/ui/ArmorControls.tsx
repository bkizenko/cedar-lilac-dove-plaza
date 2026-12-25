import type {ReactNode} from 'react';
import {Shield} from 'lucide-react';
import type {Engine} from '../game/engine';
import type {Unit} from '../game/types';
import {personName} from '../game/people';
import {ARMOR_RULES} from '../game/armor';
import type{EngineDispatchCommand}from'../game/engineDispatch';
import{useOwnerReadModels}from'./useOwnerReadModels';
import {GameTooltip} from './GameTooltip';
import {GameDisclosure} from './GameDisclosure';
/** Made only when the fold is open: a line for each of fifty people is dear. */
function Rows({list}:{list:()=>ReactNode}){return <>{list()}</>;}
export function ArmorControls({engine,people,run,button='rounded-md border border-bronze/40 px-2 py-1 text-xs disabled:opacity-50'}:{engine:Engine;people:Unit[];run:(command:EngineDispatchCommand)=>Promise<void>;button?:string}){
 const g=engine.game,owned=people.filter(u=>u.hp>0&&u.team===0&&!u.prisoner).slice(0,128),queries=owned.map(u=>({kind:'armor-choice' as const,unitId:u.id})),read=useOwnerReadModels(engine,queries);
 const rows=owned.map(u=>({u,...read({kind:'armor-choice',unitId:u.id})}));
 const ready=rows.filter(r=>r.model&&!r.model.wornArmorId&&!r.model.request);
 const waiting=rows.filter(r=>r.model?.request);
 const list=()=>rows.map(({u,model,issue:readIssue})=>{
  const worn=model?.wornArmorId===undefined?undefined:g.state.armor?.assets.find(a=>a.id===model.wornArmorId),available=model?.availableArmorId===undefined?undefined:g.state.armor?.assets.find(a=>a.id===model.availableArmorId),issue=readIssue||model?.issue;
  return <div key={u.id} className="flex flex-wrap items-center gap-2"><GameTooltip title={`${personName(u)} · ${worn?'Padded armor':'No armor'}`} description={`Up to ${Math.round(ARMOR_RULES.protection*100)}% combat protection, reduced by wear. ${Math.round((1-ARMOR_RULES.movementMultiplier)*100)}% slower on foot. Clothing remains separate.`}><span className="inline-flex items-center gap-1"><Shield className="size-3.5"/>{owned.length>1&&personName(u)}{worn?`${Math.round(worn.condition*100)}%`:'No armor'}</span></GameTooltip>
   {worn?<><progress aria-label="Armor condition" max={1} value={worn.condition} className="h-1.5 w-12 accent-bronze"/><button className={button} onClick={()=>run({kind:'unequip-armor',unitId:u.id})}>Put away</button></>
    :model?.request?<><span role="status">{model.request}</span><button className={button} onClick={()=>run({kind:'request-armor',unitIds:[u.id],cancel:true})}>Cancel armor request</button></>
    :available&&!issue?<button className={button} onClick={()=>run({kind:'equip-armor',unitId:u.id,armorId:available.id})}>Equip · {Math.round(available.condition*100)}%</button>
    :model?<GameTooltip title="Get armor" description={`Collect existing armor when free, or request sewing at a finished clothing shelter. Costs ${ARMOR_RULES.cloth} cloth and ${ARMOR_RULES.cordage} cordage only if new armor is made.`}><button className={button} onClick={()=>run({kind:'request-armor',unitIds:[u.id]})}>Get armor</button></GameTooltip>:null}
  </div>;
 });
 if(!owned.length)return null;
 return <section aria-label="Armor" className="space-y-1 text-xs">{owned.length>1?<><div className="flex flex-wrap items-center gap-2">
  <span className="inline-flex items-center gap-1"><Shield className="size-3.5"/>{rows.filter(r=>r.model?.wornArmorId!==undefined).length}/{owned.length} armored{waiting.length?` · ${waiting.length} requested`:''}</span>
  {ready.length>0&&<button className={button} onClick={()=>run({kind:'request-armor',unitIds:ready.map(r=>r.u.id)})}>Get armor for {ready.length}</button>}
  {waiting.length>0&&<button className={button} onClick={()=>run({kind:'request-armor',unitIds:waiting.map(r=>r.u.id),cancel:true})}>Cancel requests</button>}
 </div><GameDisclosure label="Individual armor"><Rows list={list}/></GameDisclosure></>:list()}</section>;
}
