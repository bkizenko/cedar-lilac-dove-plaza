import {useState} from 'react';
import type {Engine} from '../game/engine';
import {adornIssue,ADORN_RULES,ADORN_D_RULES,ladderCOn,ladderDOn,type AdornTarget} from '../game/ladder/adorn';
import {liveWonders} from '../game/wonderRules';
import {wonderLabel} from '../game/wonderDefs';
import type {BldType} from '../game/types';

const button='min-h-9 rounded border border-bronze/40 px-2 py-1 text-xs text-left disabled:opacity-60';

/** One adorn button. Refusals are shown as a visible line under the button (not only a tooltip), so a disabled control always says why. */
function AdornButton({engine,a,label,cost,onDone}:{engine:Engine;a:AdornTarget;label:string;cost:string;onDone:(note:string)=>void}){
 const [busy,setBusy]=useState(false),issue=adornIssue(engine.game,a);
 const go=async()=>{
  if(busy||engine.disposed)return;setBusy(true);
  try{const r=await engine.dispatch({kind:'adorn',adorn:a});onDone(r.reason);engine.pushHud();}catch{onDone('The village was not changed.');}finally{setBusy(false);}
 };
 return <li className="flex flex-col gap-0.5">
  <button type="button" className={button} disabled={busy||issue!==null} aria-disabled={issue!==null} title={issue??cost} onClick={()=>void go()}>{label} <span className="text-parchment-dim">· {cost}</span></button>
  {issue&&<span className="text-parchment-dim" data-testid="adorn-reason">{issue}</span>}
 </li>;
}

const HANG_NAME={blueCloth:'woad-blue',purpleCloth:'Tyrian purple'} as const;
const FACE:Partial<Record<BldType,string>>={townhall:'town hall',temple:'temple',university:'university'};

/** Building card section: marble facing and glazing for a temple, town hall or university; hangings, tapestry and the charter for a town hall. Hidden in worlds without ladder C or D. */
export function BuildingAdornPanel({engine,buildingId,type}:{engine:Engine;buildingId:number;type:BldType}){
 const [note,setNote]=useState('');
 const g=engine.game,c=ladderCOn(g),d=ladderDOn(g),facing=ADORN_RULES.facing[type],glazing=ADORN_D_RULES.glazing[type],hall=type==='townhall';
 if(!(c&&facing)&&!(d&&glazing)&&!(hall&&(c||d)))return null;
 const t=(a:AdornTarget,label:string,cost:string)=><AdornButton key={label} engine={engine} a={a} label={label} cost={cost} onDone={setNote}/>;
 return <section className="flex flex-col gap-1 text-xs" aria-label="Adorn this building">
  <h5 className="font-semibold">Adorn the {FACE[type]??'building'}</h5>
  <ul className="flex flex-col gap-1">
   {c&&facing&&t({target:'building',id:buildingId},'Face in marble',`${facing.slabs} marble slabs, +${facing.points} prestige`)}
   {d&&glazing&&t({target:'glazing',id:buildingId},'Glaze the windows',`${glazing.panes} glass panes, +${glazing.points} prestige`)}
   {c&&hall&&(['blueCloth','purpleCloth'] as const).map(k=>t({target:'hanging',id:buildingId,cloth:k},`Hang ${HANG_NAME[k]} cloth`,`${ADORN_RULES.hanging[k].cloth} bolts, +${ADORN_RULES.hanging[k].points} prestige`))}
   {d&&hall&&t({target:'tapestry',id:buildingId},'Hang a broadcloth tapestry',`${ADORN_D_RULES.tapestry.broadcloth} broadcloth, +${ADORN_D_RULES.tapestry.points} prestige`)}
   {d&&hall&&t({target:'charter'},'Seal a charter',`${ADORN_D_RULES.charter.ink} ink and ${ADORN_D_RULES.charter.paper} paper, +${ADORN_D_RULES.charter.points} prestige`)}
  </ul>
  {note&&<p role="status" className="text-parchment-dim">{note}</p>}
 </section>;
}

/** Council ruler card: robe the ruler in purple and blue cloth (ladder C worlds). */
export function RegaliaPanel({engine}:{engine:Engine}){
 const [note,setNote]=useState('');
 if(!ladderCOn(engine.game))return null;
 const R=ADORN_RULES.regalia;
 return <section className="flex flex-col gap-1 text-xs" aria-label="Regalia"><ul><AdornButton engine={engine} a={{target:'regalia'}} label="Robe the ruler" cost={`${R.purpleCloth} purple and ${R.blueCloth} blue cloth, +${R.points} prestige`} onDone={setNote}/></ul>{note&&<p role="status" className="text-parchment-dim">{note}</p>}</section>;
}

/** Wonders screen: face each finished wonder of yours in marble. */
export function WonderFacingPanel({engine}:{engine:Engine}){
 const [note,setNote]=useState('');
 const g=engine.game;if(!ladderCOn(g))return null;
 const mine=liveWonders(g).filter(r=>r.team===0&&!r.project&&r.done!==undefined);
 return <section className="flex flex-col gap-1 text-xs" aria-label="Marble facing for wonders"><h4 className="font-semibold">Marble facing</h4>
  {mine.length===0?<p className="text-parchment-dim">No finished wonder to face yet. Facing a finished wonder takes {ADORN_RULES.wonder.slabs} marble slabs.</p>
   :<ul className="flex flex-col gap-1">{mine.map(r=><AdornButton key={r.id} engine={engine} a={{target:'wonder',id:r.id}} label={`Face ${wonderLabel(r.family)} in marble`} cost={`${ADORN_RULES.wonder.slabs} marble slabs, +${ADORN_RULES.wonder.points} prestige`} onDone={setNote}/>)}</ul>}
  {note&&<p role="status" className="text-parchment-dim">{note}</p>}
 </section>;
}
