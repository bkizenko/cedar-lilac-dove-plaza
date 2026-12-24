import type {HallHearth} from '../../game/settlements/hearthCap';
import {plural} from '../../game/plural';

type Hall = Pick<HallHearth,'capacity'|'residents'|'housing'>;
/** The growth gate uses each hall separately. An overfull capital doesn't spend a distant town's empty places. */
export function populationReadout(pop:number,beds:number,halls:readonly Hall[]=[]){
 const capacity=halls.length?halls.reduce((n,h)=>n+h.capacity,0):beds;
 const room=halls.reduce((n,h)=>n+Math.max(0,h.capacity-h.residents),0);
 const full=(beds>0&&pop>=beds)||(halls.length>0&&room===0);
 const limited=halls.some(h=>h.housing>h.capacity);
 const people=plural(pop,'person','people');
 const tip=halls.length?[
  people+' · '+plural(capacity,'place')+' across '+plural(halls.length,'hall')+' · '+plural(beds,'bed')+'.',
  room===0?'Every hall is full.':full?'All beds are in use.':plural(room,'place')+' open.',
  limited?'Local hall limits leave '+plural(Math.max(0,beds-capacity),'bed')+' unavailable.':full?'Build houses to make room.':'',
  'Village → Work → Expansion'
 ].filter(Boolean).join(' '):people+' · '+plural(beds,'bed')+'.'+(full?' Housing is full.':'');
 return {value:pop+'/'+capacity,fill:capacity>0?Math.max(0,Math.min(1,pop/capacity)):null,full,tip};
}
