/** The sea, once a step: harbours grow, weather tries the boats lying in them, fleets and pirates act. Everything here keeps its own slow clock. */
import type {Game} from '../sim';
import {boatClass} from '../boatClasses';
import {planHarbours} from './planner';
import {tickSeaWar} from './war';
import {tickLandings} from './landings';
import {tickNavy} from './navy';
import './cards';
import {tickPonds} from './ponds';
import {tickPirates} from './pirates';
import {dockAt,harbourOf} from './harbour';
const STORM={seconds:10,/** share of a hull lost in a minute of storm at a wholly open landing */perMinute:.035}as const;
const storms=new WeakMap<object,number>();
/** Boats tied up at an open landing are beaten by the waves; behind a point or a breakwater they lie quiet. */
function harbourStorm(g:Game){
 if(g.state.weather!=='storm'){storms.delete(g.state);return;}const next=storms.get(g.state)??g.state.time;if(g.state.time<next)return;storms.set(g.state,g.state.time+STORM.seconds);
 for(const b of g.state.boats??[]){if(b.hp<=0||b.captain!==undefined)continue;const d=dockAt(g,b,b.team);if(!d)continue;const max=boatClass(b).maxHp;b.hp=Math.max(max*.15,b.hp-max*STORM.perMinute*STORM.seconds/60*(1-harbourOf(g,d).shelter));}
}
export function tickSea(g:Game,dt:number){if(!(dt>0))return;planHarbours(g);harbourStorm(g);tickSeaWar(g);tickPirates(g);tickNavy(g);tickLandings(g);tickPonds(g);}
