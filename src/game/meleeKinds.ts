/** Two makes of old weapons. A long spear reaches past the first rank and is slow and clumsy up close; a curved sword cuts faster, lighter, and slides off armour.
 * Who has them: every second spearman of a people that knows how to stand in a phalanx, and the swordsmen and riders of peoples who forge curved blades. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {registerStateSanitizer,registerTickHook,resolveGate} from './extensions';
import {skinOfTeam} from './skinState';
import {wornArmor} from './armor';
export type Make='long'|'curved';
export const MELEE_KINDS=['longSpear','curvedSword'] as const;
export type MeleeFieldKind=typeof MELEE_KINDS[number];
export const MELEE:Record<MeleeFieldKind,{name:string;says:string;age:number;body:'spearman'|'swordsman';make:Make}>={
 longSpear:{name:'Long spear',says:'Reaches past the first rank. Slow, clumsy up close.',age:2,body:'spearman',make:'long'},
 curvedSword:{name:'Curved sword',says:'Cuts fast. Weak against armour.',age:2,body:'swordsman',make:'curved'},
};
export const MAKE_RULES={/** metres more */reach:1.2,longBlow:1.18,longPace:1.08,/** nearer than this a long spear is in its owner's way */close:1.3,closeBlow:.75,curvedPace:.8,curvedBlow:.92,curvedOnArmour:.72,every:3} as const;
const R=MAKE_RULES;
export const isMeleeKind=(k:string):k is MeleeFieldKind=>(MELEE_KINDS as readonly string[]).includes(k);
export const makeReach=(u:Unit)=>u.make==='long'&&u.range<8?R.reach:0;
export const makePace=(u:Unit)=>u.range>=8?1:u.make==='long'?R.longPace:u.make==='curved'?R.curvedPace:1;
export function makeBlow(g:Game,u:Unit,t:Unit|Building):number{
 if(!u.make||u.range>=8)return 1;if(u.make==='long')return t.kind==='unit'&&Math.hypot(t.x-u.x,t.z-u.z)<R.close?R.closeBlow:R.longBlow;
 return R.curvedBlow*(t.kind==='unit'&&wornArmor(g,t)?R.curvedOnArmour:1);
}
/** Peoples whose smiths curve the blade: the same ones it is drawn curved for (scene/itemStyle.ts). */
export const curves=(g:Game,team:number)=>/steppan|sandrill|vedara/.test(skinOfTeam(g.state,team)?.id??'');
const looked=new WeakMap<Game,number>();
registerTickHook('melee-makes',g=>{
 if(g.fieldOnly)return;const last=looked.get(g);if(last!==undefined&&g.state.time>=last&&g.state.time-last<R.every)return;looked.set(g,g.state.time);const know=new Map<number,{long:boolean;curved:boolean}>();
 for(const u of g.state.units){
  if(u.type!=='spearman'&&u.type!=='swordsman'&&u.type!=='cavalry'){if(u.make)delete u.make;continue;}
  let k=know.get(u.team);if(!k){const age=g.tribe(u.team)?.age??0,gate=u.team===3?'no':resolveGate(g,u.team,'unit:hoplite');know.set(u.team,k={long:gate===undefined?age>=2:gate===null,curved:age>=2&&curves(g,u.team)});}
  const make:Make|undefined=u.type==='spearman'?k.long&&u.id%2?'long':undefined:k.curved&&!(u.type==='cavalry'&&u.horse==='lancer')?'curved':undefined;if(u.make!==make){if(make)u.make=make;else delete u.make;}
 }
});
registerStateSanitizer('melee-makes',s=>{for(const u of s.units??[])if(u?.make!==undefined&&u.make!=='long'&&u.make!=='curved')delete u.make;});
