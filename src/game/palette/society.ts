/** ERA-TRUE LOOK, the game-side reader: one society's real state -> PaletteFacts -> allowance. Read-only: never writes game state, so
 *  the renderer may call it for any team at any time without touching the simulation. Applies to EVERY society (rule 1): the
 *  player, rivals, civs, daughter settlements and raiders all go through `societyPalette(g, team)`. */
import type {Game} from '../sim';
import {FORMS,PIGMENTS,type Clause} from './pigments';
import {BASELINE,colourPrestige,coloursShownLine,paletteFor,type PaletteAllowance,type PaletteFacts} from './rules';
import {methodDef} from '../methods/defs';
import {methodsOn,methodWorking,teamTracked} from '../methods/state';

const TABLE_METHODS:string[]=[...new Set([...PIGMENTS,...FORMS].flatMap(r=>r.earn.flat()).filter((c):c is Extract<Clause,{method:string}>=>'method' in c).map(c=>c.method))];
const TABLE_ITEMS:string[]=[...new Set([...PIGMENTS,...FORMS].flatMap(r=>r.earn.flat()).filter((c):c is Extract<Clause,{item:string}>=>'item' in c).map(c=>c.item))];
const TABLE_RECIPES:string[]=[...new Set([...PIGMENTS,...FORMS].flatMap(r=>r.earn.flat()).filter((c):c is Extract<Clause,{practice:string}>=>'practice' in c).map(c=>c.practice))];

/** The facts the table reads for one society. A society the methods system does not track (raiders, and every society of a classic
 *  game or an old save) has no finer state than its age, so its rows fall back to their legacy age gates. */
export function societyPaletteFacts(g:Game,team:number):PaletteFacts{
 const t=g.tribe(team);if(!t)return {age:0,systems:{methods:false,ladderC:false,ladderD:false},items:{},practice:{},methods:[],hangings:[]};
 const tracked=methodsOn(g)&&(team===0||teamTracked(g,team)),items:Record<string,number>={},practice:Record<string,number>={};
 const stock=t.items as Record<string,number>|undefined,pp=t.productionPractice as Record<string,{batches?:number}>|undefined;
 for(const k of TABLE_ITEMS){const v=stock?.[k];if(typeof v==='number'&&v>0)items[k]=v;}
 for(const k of TABLE_RECIPES){const v=pp?.[k]?.batches;if(typeof v==='number'&&v>0)practice[k]=v;}
 const methods=tracked?TABLE_METHODS.filter(id=>!!methodDef(id)&&methodWorking(g,team,id)):[];
 const hung=team===0?((g.state as unknown as {ladderCWorks?:{hangings?:{cloth:string}[]}}).ladderCWorks?.hangings??[]).map(h=>h.cloth):[];
 return {age:t.age||0,systems:{methods:tracked,ladderC:tracked&&g.state.ladderC===1,ladderD:tracked&&g.state.ladderD===1},items,practice,methods,hangings:[...new Set(hung)]};
}
/** Which pigments and forms `team` may use now. */
export function societyPalette(g:Game,team:number):PaletteAllowance{return g.tribe(team)?paletteFor(societyPaletteFacts(g,team)):BASELINE;}

const seen=new WeakMap<object,Map<number,{t:number;a:PaletteAllowance}>>();
/** societyPalette for per-frame callers (the renderer): re-read at most every few sim seconds per team, and the same object is returned while
 *  the allowance is unchanged, so callers may compare by identity or by `key`. */
export function societyPaletteCached(g:Game,team:number,everySeconds=3):PaletteAllowance{
 let m=seen.get(g.state);if(!m){m=new Map();seen.set(g.state,m);}
 const hit=m.get(team),now=g.state.time;if(hit&&now>=hit.t&&now-hit.t<everySeconds)return hit.a;
 const a=societyPalette(g,team),same=hit&&hit.a.key===a.key?hit.a:a;m.set(team,{t:now,a:same});return same;
}
/** Colours feed prestige only in games created with the colours option (state.colours 1, set by New game). Absent = no row, so
 *  classic seeded games and old saves keep their prestige numbers exactly. The LOOK is not gated: every game is drawn era-true. */
export const coloursOn=(g:Pick<Game,'state'>)=>(g.state as {colours?:1}).colours===1;
/** Prestige rows for the colours a society shows (null when the option is off). */
export function coloursPrestige(g:Game,team:number){return coloursOn(g)?colourPrestige(societyPalette(g,team)):null;}
/** One line for the Legacy panel: 'Colours shown: ochre, charcoal, woad blue'. */
export const coloursLine=(g:Game,team:number)=>coloursShownLine(societyPalette(g,team));
