import type {Unit} from './types';
import type {RaiderScreenBox} from './raiderSelection';

type Projection=(x:number,y:number,z:number)=>{x:number;y:number;behind?:boolean};

/** Only a living visible-on-map owned fighter participates in player army picks. */
export function playerCombatant(u:Unit){
 return u.team===0&&u.hp>0&&!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard'&&
  (u.militia||u.type!=='worker'&&u.type!=='leader');
}

function inBox(u:Unit,box:RaiderScreenBox,project:Projection){
 const p=project(u.x,u.y+.6,u.z);
 return !p.behind&&p.x>=box.minx&&p.x<=box.maxx&&p.y>=box.miny&&p.y<=box.maxy;
}

/** Return null to fall through to existing worker, animal and raider inspection gestures. */
export function boxPlayerCombatants(units:readonly Unit[],box:RaiderScreenBox,project:Projection,additive=false):number[]|null{
 const fighters=units.filter(playerCombatant);
 const boxed=new Set(fighters.filter(u=>inBox(u,box,project)).map(u=>u.id));
 if(!boxed.size)return null;
 return fighters.filter(u=>boxed.has(u.id)||additive&&u.selected).map(u=>u.id);
}

/** All spearmen are spearmen, called up yesterday or serving for years. Of villagers, those under arms and those at work are two kinds. */
const sameKind=(a:Unit,b:Unit)=>a.type===b.type&&(a.type!=='worker'||!!a.militia===!!b.militia);
export function sameKindOnScreen(units:readonly Unit[],clicked:Unit,box:RaiderScreenBox,project:Projection):number[]{
 const selectable=(u:Unit)=>u.team===0&&u.hp>0&&!u.prisoner&&!u.shelterId&&u.boat?.phase!=='aboard';
 if(!selectable(clicked)||!inBox(clicked,box,project))return [];
 return units.filter(u=>selectable(u)&&sameKind(u,clicked)&&inBox(u,box,project)).map(u=>u.id);
}
