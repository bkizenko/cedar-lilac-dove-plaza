/** Evidence the crafts of these ages are learned from (methods/insight.ts): what lies in one's ground, what one's wires carry, how hot and worn the land is, who has left the world. */
import {registerCounterReader} from '../extensions';
import {deposit} from '../ladder/ground';
import {gridOf} from '../ladder/power';
import {GRID} from './grid';
import {standing,stock} from './future';
import {heatOf} from './information/index';
import {wornOf} from './electric/index';
registerCounterReader('ground',(g,team,key)=>deposit(g,team,key)?1:0);
registerCounterReader('fuel',(g,team,key)=>key==='raw'?Math.floor(stock(g,team,'crudeOil')+stock(g,team,'coal')/4):0);
registerCounterReader('power',(g,team,key)=>key==='sun'?Math.floor(GRID.panelKw*Math.min(stock(g,team,'solarPanel'),GRID.panelsPerField*standing(g,team,'solarField').length)):key==='made'?Math.floor(gridOf(g,team).supply):0);
registerCounterReader('heat',(g,_team,key)=>key==='felt'?Math.round(heatOf(g)*100):0);
registerCounterReader('soil',(g,team,key)=>key==='worn'?Math.round(100*Math.max(0,...g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0).map(b=>wornOf(g,b)))):0);
registerCounterReader('worlds',(g,team,key)=>key==='sent'?(g.state.future?.voyages??[]).filter(v=>v.team===team).length+(g.state.future?.colonies??[]).filter(c=>c.team===team).length:0);
