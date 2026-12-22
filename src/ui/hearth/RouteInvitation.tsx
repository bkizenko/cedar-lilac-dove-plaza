import type {Engine} from '@/game/engine';
import type {RouteOffer} from '@/game/types';
import {ageHas} from '@/game/ageBenefits';
import {RES_NAME} from './icons';

/** The invitation is independent of the selected one-off trade partner. */
export function RouteInvitation({offer,engine}:{offer:RouteOffer|null;engine:Engine}){
 if(!offer)return null;
 // tickRoutes counts down between trips only after the carrier is back.
 const seconds=Math.round(offer.interval*(ageHas(engine.game.state,2,'econ')?.72:1)*100)/100;
 return <section className="hw-card" aria-label="Trade route offer">
  <h3>Trade route with {offer.rival}</h3>
  <p>Send <b>{offer.giveAmt} {RES_NAME[offer.give].toLowerCase()}</b> for <b>{offer.getAmt} {RES_NAME[offer.get].toLowerCase()}</b> per trip.</p>
  <p className="hw-sub">After each return, wait {seconds} game seconds before the next trip. Caravans wait for spare goods and a free carrier.</p>
  <div className="flex flex-wrap gap-2">
   <button type="button" className="hw-primary" onClick={()=>engine.acceptRoute()}>Accept route</button>
   <button type="button" className="hw-ctl-s" onClick={()=>engine.declineRoute()}>Decline</button>
  </div>
 </section>;
}
