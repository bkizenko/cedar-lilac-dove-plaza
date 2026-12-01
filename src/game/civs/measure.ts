/**
 * Reads VigourInputs from a live Game (no mutation). Not re-exported from civs/index.ts: it pulls in the rulers
 * and settlement modules. The pure part (vigour.ts, phase.ts) takes the plain inputs this returns.
 */
import type {Game} from '../sim';
import type {VigourInputs} from './vigour';
import {reserveSeconds} from '../settlement';
import {rulersEnabled,unrestOf,wearinessOf,livingPeople} from '../rulersRuntime';
import {legitimacyOf} from '../societyRuntime';
import type {CivRecord} from './schema';

export function measureVigourInputs(g:Game,team:number,rec?:Pick<CivRecord,'peakHalls'>):VigourInputs{
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)).length,on=rulersEnabled(g)&&!!g.state.rulers?.societies[String(team)];
 const pop=livingPeople(g,team),cap=Math.max(1,g.popCap(team));
 return {foodSeconds:reserveSeconds(g,team),housing:pop/cap,unrest:on?unrestOf(g,team)?.value??0:0,weariness:on?wearinessOf(g,team):0,
  legitimacy:on?legitimacyOf(g,team):60,halls,peakHalls:Math.max(halls,rec?.peakHalls??0),pop};
}
