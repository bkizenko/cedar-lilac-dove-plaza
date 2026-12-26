/** SHIPS FROM THE OLD WORLD. A town on another world may send for goods. They are paid at home, out of what the old world had in store when its people left, and taken from there when somebody comes back to look.
 *  One ship at a time, and it takes as long as the way is far. The first is sent off with the settlers and comes after them. */
import type {Game} from '../../sim';
import type {GameState} from '../../types';
import {registerStateSanitizer,registerTickHook} from '../../extensions';
import {receiveFood} from '../../pantry';
import {yearSecondsOf} from '../../calendarPacing';
import {registerCardNote} from '../hooks';
import {registerChoices} from '../choices';
import {itemsOf,stock} from '../future';
import {afloatKind} from './ground';

export type Ship={due:number;goods:Record<string,number>};
export const SHIPS={/** seconds, whatever the distance */least:300,most:1200,/** what flies it */fuel:{rocket:1,motorFuel:4} as Readonly<Record<string,number>>,load:{steel:10,airTank:3,microchip:1,food:80} as Readonly<Record<string,number>>,
 /** where there is nothing to dig */cloud:{stone:60,iron:40} as Readonly<Record<string,number>>,/** where the ground holds hardly any iron */bare:{iron:40} as Readonly<Record<string,number>>,/** far from the Sun */dark:{fuelRod:2} as Readonly<Record<string,number>>,/** meals here for one of the loads that colonies are counted in */meals:6} as const;
const RAW=new Set(['stone','iron','copper','wood','food']);
const NAMES:Record<string,string>={steel:'parts',airTank:'nitrogen tanks',microchip:'chips',fuelRod:'fuel rods',motorFuel:'motor fuel',rocket:'rocket'};
export const loadFor=(g:Game):Record<string,number>=>({...SHIPS.load,...(afloatKind(g.state.away?.kind)?SHIPS.cloud:(g.tribe(0).iron||0)<20?SHIPS.bare:{}),...((g.state.away?.sky?.a??1)>2.2?SHIPS.dark:{})});
/** What the old world has to spare, written down at the moment of leaving. */
export function homeStock(home:Pick<GameState,'tribes'>):Record<string,number>{const t=home.tribes[0],it=(t.items??{}) as Record<string,number>,out:Record<string,number>={};for(const k of ['steel','airTank','microchip','fuelRod','rocket','motorFuel'])out[k]=Math.floor(it[k]??0);for(const k of ['stone','iron','food'] as const)out[k]=Math.floor(t[k]||0);return out;}
export function shipIssue(g:Game):string|null{
 const a=g.state.away;if(!a)return 'Only from another world';if(a.ship)return 'A ship is on its way';const s=a.home.stock;if(!s)return 'The old world cannot be asked before somebody has been home';
 for(const[k,n]of Object.entries({...loadFor(g),...SHIPS.fuel}))if((s[k]??0)<n)return `The old world has too few ${NAMES[k]??k}`;return null;
}
export const shipTime=(g:Game)=>{const a=g.state.away?.sky?.a??1.5,trip=Math.abs(a-1)<.01?.08:.5*((1+a)/2)**1.5;return Math.round(Math.max(SHIPS.least,Math.min(SHIPS.most,trip*yearSecondsOf(g.state))));};
export function sendFor(g:Game):boolean{
 if(shipIssue(g))return false;const a=g.state.away!,goods=loadFor(g),s=a.home.stock!,spent=a.home.spent??={};for(const[k,n]of Object.entries({...goods,...SHIPS.fuel})){s[k]-=n;spent[k]=(spent[k]??0)+n;}
 a.ship={due:g.state.time+shipTime(g),goods};return true;
}
function arrive(g:Game){const a=g.state.away!,ship=a.ship!,t=g.tribe(0),it=itemsOf(g,0);delete a.ship;for(const[k,n]of Object.entries(ship.goods))if(k==='food')receiveFood(g,0,n*SHIPS.meals,'provisions');else if(RAW.has(k))(t as unknown as Record<string,number>)[k]=((t as unknown as Record<string,number>)[k]||0)+n;else it[k]=(it[k]??0)+n;
 a.town.mood=Math.min(1,a.town.mood+.05);g.banner('A ship from the old world has set down',6);}
/** Take from the old world's stores what was sent. Raw save data: nothing goes below nothing. */
export function settleShips(home:Pick<GameState,'tribes'>,spent:Readonly<Record<string,number>>|undefined){
 if(!spent)return;const t=home.tribes[0] as unknown as Record<string,number>&{items?:Record<string,number>;foodLots?:Record<string,number>};
 for(const[k,n]of Object.entries(spent)){if(!(n>0))continue;if(k==='food'){const had=t.food||0,left=Math.max(0,had-n);if(t.foodLots&&had>0)for(const l of Object.keys(t.foodLots))t.foodLots[l]*=left/had;t.food=left;}else if(RAW.has(k))t[k]=Math.max(0,(t[k]||0)-n);else if(t.items?.[k])t.items[k]=Math.max(0,t.items[k]-n);}
}
const at=new WeakMap<Game,number>();
registerTickHook('away:ships',g=>{
 const a=g.state.away;if(!a)return;const now=g.state.time;if(a.ship&&now>=a.ship.due)arrive(g);const n=at.get(g)??0;if(now<n&&n-now<=20)return;at.set(g,now+20);
 if(g.state.autoWorkEnabled&&!a.ship&&(stock(g,0,'steel')<8||a.town.nitrogen+4*stock(g,0,'airTank')<4||(g.tribe(0).iron||0)<10||afloatKind(a.kind)&&(g.tribe(0).stone||0)<50))sendFor(g);
});
registerCardNote('away:ship',(g,b)=>{const s=b.type==='townhall'&&b.team===0?g.state.away?.ship:undefined;return s?`A ship comes in ${Math.max(0,Math.round(s.due-g.state.time))}s`:null;});
registerChoices('ship',{list:(g,b)=>b.type==='townhall'&&g.state.away&&!g.state.away.ship?[{answer:'send',label:`Send to the old world for ${Object.entries(loadFor(g)).map(([k,n])=>`${n} ${NAMES[k]??k}`).join(', ')}`,blocked:shipIssue(g)}]:[],
 run:g=>{const why=shipIssue(g);return why?{ok:false,reason:why}:{ok:sendFor(g),reason:`It will be here in ${shipTime(g)}s`};}});
const nums=(o:unknown)=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.entries(o).filter(([k,v])=>/^[a-zA-Z]{2,20}$/.test(k)&&typeof v==='number'&&Number.isFinite(v)&&v>=0).slice(0,24)) as Record<string,number>:undefined;
registerStateSanitizer('away:ships',s=>{const a=s.away;if(!a?.home)return;if(a.ship!==undefined){const goods=nums(a.ship?.goods);if(!goods||!Number.isFinite(a.ship!.due))delete a.ship;else a.ship={due:a.ship!.due,goods};}for(const k of ['stock','spent'] as const)if(a.home[k]!==undefined){const v=nums(a.home[k]);if(v)a.home[k]=v;else delete a.home[k];}});
