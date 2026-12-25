import {useCallback,useEffect,useRef,useState} from 'react';
import {Castle,Mountain,PersonStanding,Play,RotateCcw,Sailboat,Shield,SlidersHorizontal,Tent,Trees,Waves} from 'lucide-react';
import type {Engine} from '../game/engine';
import {COMBAT_RANKS} from '../game/warfare';
import {GUNS,isGunKind} from '../game/guns';
import {isAirKind} from '../game/air/rules';
import {armySize,beginFight,enemyTeam,FIELD,kindName,kindStep,mostCraft,mostGuns,plainTune,reinforce,rosterOf,sendAway,usualEnemy,type FieldKind,type FieldSettings,type Place} from '../game/battleField';
import {ageOfArmies,armyOf,readyOf,TIMES} from '../game/battleTimes';
import {fieldSettings,openField,reopen,watchField} from '../game/battleOpen';
import {armyNow,FightBar,Troops,useNow} from './soldiers/FightBar';
import './BattleSetup.css';

const GROUNDS:[Place,string,typeof Trees][]=[['field','Field',Trees],['ford','River',Waves],['hill','Hill',Mountain],['attack','Storm',Castle],['defend','Defend',Shield],['land','Raid',Tent],['boat','Ships',Sailboat]];
type Count=Partial<Record<FieldKind,number>>;
type SideNow={time:number;n:Count;skill:number};
type Pick={place:Place;sides:[SideNow,SideNow]};
const KEEP='hearthwild:battle-sides',ready=(time:number,skill=2):SideNow=>({time,n:readyOf(time),skill}),plain=():Pick=>({place:'field',sides:[ready(0),ready(0)]});
const ALL=[...new Set(TIMES.flatMap(t=>t.kinds))];
function last():Pick{
 try{const p=JSON.parse(localStorage.getItem(KEEP)??'null') as Pick|null;if(p&&GROUNDS.some(g=>g[0]===p.place)&&p.sides?.length===2&&p.sides.every(s=>TIMES[s.time]&&s.n&&Object.entries(s.n).every(([k,n])=>ALL.includes(k as FieldKind)&&Number.isFinite(n))&&Object.values(s.n).some(n=>n!>0)&&COMBAT_RANKS[s.skill]))return p;}catch{/* a page that keeps nothing */}
 return plain();
}
const settingsOf=(p:Pick):FieldSettings=>{const armies=p.sides.map(s=>armyOf(s.n,s.skill)) as FieldSettings['armies'];return{...fieldSettings(),place:p.place,enemy:usualEnemy(p.place),armies,age:ageOfArmies(armies),tune:plainTune()};};
const kindsOf=(s:SideNow)=>[...new Set([...TIMES[s.time].kinds,...(Object.keys(s.n) as FieldKind[]).filter(k=>s.n[k]!>0)])];
/** Draw the field anew without moving the player's eye. */
function redraw(e:Engine){const v=e.view,look=v.look.clone(),{dist,pitch,yaw}=v;v.rebuild(e.game);v.look.copy(look);v.dist=dist;v.pitch=pitch;v.yaw=yaw;}
/** Where fresh people come up: behind their own side. */
function behind(engine:Engine,side:0|1){
 const r=rosterOf(engine.game),up=(side?r.theirs:r.mine).filter(u=>u.hp>0&&!u.rout),foes=(side?r.mine:r.theirs).filter(u=>u.hp>0),mid=(l:typeof up)=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length});
 const at=up.length?mid(up):side?{x:-75,z:6}:{x:-75,z:58},foe=foes.length?mid(foes):{x:at.x,z:at.z+(side?1:-1)},d=Math.hypot(at.x-foe.x,at.z-foe.z)||1;
 for(let k=16;k>=0;k-=4){const p={x:at.x+(at.x-foe.x)/d*k,z:at.z+(at.z-foe.z)/d*k};if(engine.game.walkable(p.x,p.z))return p;}
 return at;
}

/** Everything about the battle is changed on the battle itself: more or fewer of any troop on either side, how good they are, the time and the ground. Before the fight the ranks are drawn up anew; during it, fresh people come up from behind. */
export default function BattleSetup({engine}:{engine:Engine}){
 const [pick,setPick]=useState(last),[edit,setEdit]=useState(true),now=useRef(pick),done=useRef(false),first=useRef(true),later=useRef<ReturnType<typeof setTimeout>>(undefined);
 const view=useNow(()=>({begun:!!engine.game.fieldOnly&&rosterOf(engine.game)?.startedAt!==null,fp:!!engine.firstPerson?.active,picked:engine.game.selectedUnits().length>0,ordered:done.current||(done.current=!!engine.game.fieldOnly&&rosterOf(engine.game)?.startedAt!==null&&engine.game.selectedUnits().some(u=>u.order==='move'||u.order==='attack'||u.order==='attackmove'||!!u.assault)),foe:armyNow(engine,1,edit?kindsOf(now.current.sides[1]):[])}));
 const begun=!!view?.begun;
 useEffect(()=>{const t=setInterval(()=>watchField(engine,true),300);return()=>clearInterval(t);},[engine]);
 useEffect(()=>()=>clearTimeout(later.current),[]);
 const lay=useCallback((p:Pick,look:boolean)=>{clearTimeout(later.current);later.current=setTimeout(()=>openField(engine,settingsOf(p),look),look?0:140);},[engine]);
 useEffect(()=>{if(first.current){first.current=false;lay(now.current,true);}},[lay]);
 const keep=(p:Pick)=>{now.current=p;setPick(p);try{localStorage.setItem(KEEP,JSON.stringify(p));}catch{/* fine */}};
 const sideOf=(p:Pick,i:number,part:Partial<SideNow>):Pick=>({...p,sides:p.sides.map((s,j)=>j===i?{...s,...part}:s) as Pick['sides']});
 /** One more step of a kind, or one less. */
 const change=(i:0|1)=>(kind:FieldKind,by:1|-1)=>{
  const p=now.current,step=kindStep(kind)*by;
  if(rosterOf(engine.game)?.startedAt!=null){if(by>0){reinforce(engine.game,fieldSettings(),i,kind,step,behind(engine,i));reopen(engine);}else sendAway(engine.game,i,kind,-step);redraw(engine);engine.pushHud();return;}
  const s=p.sides[i],old=s.n[kind]??0,crew=isGunKind(kind)?GUNS[kind].crew:isAirKind(kind)?.001:1,room=Math.floor((FIELD.most-armySize(armyOf(s.n,s.skill)))/crew),to=Math.max(0,Math.min(old+Math.min(step,room),isAirKind(kind)?mostCraft:isGunKind(kind)?mostGuns:FIELD.most)),n={...s.n,[kind]:to};
  if(!Object.values(n).some(v=>v!>0)||to===old)return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 /** The whole army a quarter bigger or smaller. */
 const resize=(i:0|1)=>(by:1|-1)=>{
  const p=now.current;
  if(rosterOf(engine.game)?.startedAt!=null){for(const t of armyNow(engine,i,[]).tiles){const c=Math.max(1,Math.round(t.n/4));if(by>0)reinforce(engine.game,fieldSettings(),i,t.kind,c,behind(engine,i));else if(t.n>c)sendAway(engine.game,i,t.kind,c);}reopen(engine);redraw(engine);engine.pushHud();return;}
  const s=p.sides[i],n=Object.fromEntries((Object.keys(s.n) as FieldKind[]).filter(k=>s.n[k]!>0).map(k=>{const v=s.n[k]!,to=by>0?v+Math.max(1,Math.round(v/4)):Math.max(1,v-Math.max(1,Math.round(v/5)));return[k,isGunKind(k)?Math.min(to,mostGuns):isAirKind(k)?Math.min(to,mostCraft):to];})) as Count;
  if(armySize(armyOf(n,s.skill))>FIELD.most)return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 const anew=(p:Pick,look=true)=>{keep(p);lay(p,look);};
 /** Who they are, in words: the time their troops come from, how good they are, and any other troop on top. */
 const who=(i:0|1)=>{const s=pick.sides[i],name=i?'Enemy army':'Your army';return <div className={'bs-who'+(i?' is-foe':'')} role="group" aria-label={name}><b>{name}</b>
  <label>Era<select value={s.time} onChange={e=>anew(sideOf(now.current,i,{time:Number(e.target.value),n:readyOf(Number(e.target.value))}))}>{TIMES.map((t,k)=><option key={t.name} value={k}>{t.name}</option>)}</select></label>
  <label>Skill<select value={s.skill} onChange={e=>{const next=sideOf(now.current,i,{skill:Number(e.target.value)});if(begun){keep(next);Object.assign(fieldSettings(),{armies:settingsOf(next).armies});}else anew(next,false);}}>{COMBAT_RANKS.map((r,k)=><option key={r} value={k}>{r}</option>)}</select></label>
  <label>Add<select value="" onChange={e=>{if(e.target.value)change(i)(e.target.value as FieldKind,1);}}><option value="">Any troop</option>{TIMES.map(t=><optgroup key={t.name} label={t.name}>{t.kinds.map(k=><option key={k} value={k}>{kindName(k)}</option>)}</optgroup>)}</select></label></div>;};
 const hint=!begun?'Press + and − to change either army. Then press Fight.':view&&!view.picked?'Click your soldiers, or drag a box round them':view&&!view.ordered?'Now click an enemy to attack, or the ground to move':'';
 if(view?.fp)return null;
 return <div className={'hw-battle'+(edit?' is-edit':'')}>
  <div className="bs-top">
   <div className="bs-bar"><button type="button" aria-pressed={edit} aria-label="Change the battle" title="Change the battle" onClick={()=>setEdit(!edit)}><SlidersHorizontal size={22}/></button>
    <button type="button" aria-label="Again" title="Again" onClick={()=>lay(now.current,true)}><RotateCcw size={21}/></button>
    <button type="button" aria-label="Fight as one of them" title="Fight as one of them (Y)" onClick={()=>engine.toggleFirstPerson()}><PersonStanding size={25}/></button></div>
  </div>
  {edit&&<div className="bs-bar bs-grounds" role="radiogroup" aria-label="Ground">{GROUNDS.map(([k,n,I])=><button key={k} type="button" role="radio" aria-checked={pick.place===k} onClick={()=>anew({...now.current,place:k})}><I size={24}/>{n}</button>)}</div>}
  {view&&<div className="fb fb-foe">{edit&&enemyTeam(pick.place)!==FIELD.raiders&&who(1)}<Troops army={view.foe} side={1} change={edit?change(1):undefined} resize={edit?resize(1):undefined}/></div>}
  <div className="bs-foot">
   {hint&&<p className="bs-hint" role="status">{hint}</p>}
   {(edit||!begun)&&<div className="bs-line">{edit&&who(0)}{!begun&&<button type="button" className="bs-start" onClick={()=>{setEdit(false);beginFight(engine.game,fieldSettings());engine.pushHud();}}><Play size={22} fill="currentColor"/>Fight</button>}</div>}
   <FightBar engine={engine} shown={kindsOf(pick.sides[0])} change={edit?change(0):undefined} resize={edit?resize(0):undefined}/>
  </div>
 </div>;
}
