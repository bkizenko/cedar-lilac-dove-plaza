import {useState} from 'react';
import type {Engine} from '../../game/engine';
import {useOwnerReadModels} from '../useOwnerReadModels';
import {attentionInbox} from '../council/attentionInbox';
import {disputeChip} from '../council/disputeChip';
import {peaceOfferIssue} from '@/game/peace';
const QC={kind:'rulers-council'} as const;
const dismissed=new Set<string>();
/** Compact dispute/feud/unrest chip under the Hearth top strip. Tap opens the council at the right tab; the x hides these events until a new one arises. Glyph and word carry the meaning, never colour alone. */
export function DisputeChip({engine,onOpen}:{engine:Engine;onOpen:(tab:'neighbours'|'ruler')=>void}){
 const council=useOwnerReadModels(engine,[QC])(QC).model?.council,[,bump]=useState(0);
 const chip=disputeChip(attentionInbox(council),dismissed);if(!chip)return null;
 return <div className="hw-dispute" data-tone={chip.tone} data-dispute-chip="1" role="status">
  <button type="button" className="hw-dispute-main" title={chip.text} onClick={()=>onOpen(chip.tab)}><span aria-hidden="true" className="hw-dispute-glyph">{chip.glyph}</span><span className="hw-dispute-word">{chip.war?'At odds · at war':`${chip.tone==='danger'?'Urgent':'Watch'} · ${chip.label}`}</span></button>
  {chip.war&&chip.team!==undefined&&(()=>{
   // BT3: the button only printed a refusal when no messenger could go. Offer it when one can; say 'Messenger sent' while one travels; otherwise hide it (the chip still opens Neighbours, which says why).
   const issue=peaceOfferIssue(engine.game,chip.team!);if(issue&&!/already on the way/.test(issue))return null;
   return <button type="button" className="hw-dispute-act" disabled={!!issue} title={issue??'Send a messenger offering peace'} onClick={()=>{void engine.dispatch({kind:'propose-peace',team:chip.team!},undefined,{notice:true});bump(n=>n+1);}}>{issue?'Messenger sent':'Offer peace'}</button>;})()}
  <button type="button" className="hw-dispute-x" aria-label="Hide these disputes" onClick={()=>{chip.keys.forEach(k=>dismissed.add(k));bump(n=>n+1);}}>×</button>
 </div>;
}
