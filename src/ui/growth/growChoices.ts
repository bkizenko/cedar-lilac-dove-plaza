/** What a building can become, for the top of its card: up, wide, deep, a better home, stone walls. Reads only; the orders are the game's own. */
import type {Game} from '../../game/sim';
import type {Building} from '../../game/types';
import {growKinds,growOption,growShort,type GrowKind} from '../../game/biggerTaller';
import {housingPlanIssue,housingQuote} from '../../game/housing';
import {MASONRY_RULES,facingIssue} from '../../game/masonry';
import {campBuildingIssue} from '../../game/stoneStages';
export type GrowChoice={way:GrowKind|'home'|'face';label:string;/** in the order the stores name them */cost:{kind:'wood'|'stone'|'seeds'|'dressed'|'lime';n:number;short:boolean}[];/** the first gain, in a word or two */gain:string;/** null: press and it is done; missing goods are fetched */why:string|null};
const LABEL:Record<GrowKind,string>={taller:'Taller',wider:'Wider',deeper:'Deeper'};
/** The rules' own refusals, said to somebody who has never read a rule. */
export const plainWhy=(b:Pick<Building,'type'>,why:string)=>/face (it|this house) in stone/i.test(why)?'Needs stone walls first':/newer (local )?building techniques/i.test(why)?b.type==='house'?'From the Bronze Age':'In a later age':/bear no more/i.test(why)?'As tall as it gets':/existing building work/i.test(why)?'Finish the work on it first':/foundation must remain dry/i.test(why)?'The ground is too wet':why;
export function growChoices(g:Game,b:Building):GrowChoice[]{
 const t=g.tribe(b.team),out:GrowChoice[]=[];
 if(b.type==='hut'&&!b.tier&&!campBuildingIssue(g,'house',b.team)){const q=housingQuote(),issue=housingPlanIssue(g,b);
  out.push({way:'home',label:'Timber home',cost:q.wood?[{kind:'wood',n:q.wood,short:t.wood<q.wood}]:[],gain:'can grow taller',why:issue?plainWhy(b,issue):null});}
 let walls=false;
 for(const kind of ['taller','wider','deeper'] as const){if(!growKinds(g,b).includes(kind))continue;const o=growOption(g,b,kind,b.team),lack=o.why===null?growShort(g,o,b.team):[];
  if(o.why&&/face (it|this house) in stone/i.test(o.why))walls=true;
  out.push({way:kind,label:LABEL[kind],why:o.why===null?null:plainWhy(b,o.why),gain:o.why===null?o.gain.split(', ')[0]:'',cost:o.why!==null?[]:o.cost.seeds?[{kind:'seeds',n:o.cost.seeds,short:(t.seeds||0)<o.cost.seeds}]:(['wood','stone'] as const).filter(k=>o.cost[k]>0).map(k=>({kind:k,n:o.cost[k],short:lack.some(l=>l.kind===k)}))});}
 // stone walls are offered where they are what stands between this building and the next floor
 if(walls&&!b.faced&&MASONRY_RULES.faceable.includes(b.type)){const issue=facingIssue(g,b.team,b.id),items=t.items??{},goods=!!issue&&/^Need /.test(issue);
  out.push({way:'face',label:'Stone walls',gain:'then taller',why:issue&&!goods?plainWhy(b,issue):null,cost:[{kind:'dressed',n:MASONRY_RULES.faceDressed,short:(items.dressedStone||0)<MASONRY_RULES.faceDressed},{kind:'lime',n:MASONRY_RULES.faceLime,short:(items.lime||0)<MASONRY_RULES.faceLime}]});}
 return out;
}
