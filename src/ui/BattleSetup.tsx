import {useCallback,useEffect,useRef,useState} from 'react';
import {Minus,PersonStanding,Play,Plus,RotateCcw,SlidersHorizontal,X} from 'lucide-react';
import type {Engine} from '../game/engine';
import {COMBAT_RANKS} from '../game/warfare';
import {GUNS,isGunKind} from '../game/guns';
import {isAirKind} from '../game/air/rules';
import {armySize,beginFight,enemyTeam,FIELD,kindName,kindStep,mostCraft,mostGuns,plainTune,reinforce,rosterOf,sendAway,usualEnemy,type FieldKind,type FieldSettings,type Place} from '../game/battleField';
import {ageOfArmies,armyOf,readyOf,TIMES} from '../game/battleTimes';
import {fieldSettings,openField,reopen,watchField} from '../game/battleOpen';
import {armyNow,Count,FightBar,Step,useNow} from './soldiers/FightBar';
import {artOf,TroopIcon} from './soldiers/troopArt';
import {GoalLine} from './soldiers/GoalLine';
import './BattleSetup.css';

const GROUNDS:[Place,string][]=[['field','Open field'],['forest','Forest ambush'],['pass','Mountain pass'],['bridge','Bridge'],['ford','River ford'],['hill','Take the hill'],['attack','Storm a town'],['defend','Defend the walls'],['land','Village raid']];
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
/** Where fresh people come up: behind their own side. */
function behind(engine:Engine,side:0|1){
 const r=rosterOf(engine.game),up=(side?r.theirs:r.mine).filter(u=>u.hp>0&&!u.rout),foes=(side?r.mine:r.theirs).filter(u=>u.hp>0),mid=(l:typeof up)=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length});
 const at=up.length?mid(up):side?{x:-75,z:6}:{x:-75,z:58},foe=foes.length?mid(foes):{x:at.x,z:at.z+(side?1:-1)},d=Math.hypot(at.x-foe.x,at.z-foe.z)||1;
 for(let k=16;k>=0;k-=4){const p={x:at.x+(at.x-foe.x)/d*k,z:at.z+(at.z-foe.z)/d*k};if(engine.game.walkable(p.x,p.z))return p;}
 return at;
}

/** Everything about the battle is changed on the battle itself: more or fewer of any troop on either side, how good they are, the time and the ground. Before the fight the ranks are drawn up anew; during it, fresh people come up from behind. */
export default function BattleSetup({engine}:{engine:Engine}){
 const [pick,setPick]=useState(last),[edit,setEdit]=useState(true),[side,setSide]=useState<0|1>(0),now=useRef(pick),done=useRef(false),first=useRef(true),later=useRef<ReturnType<typeof setTimeout>>(undefined);
 const view=useNow(()=>({begun:!!engine.game.fieldOnly&&rosterOf(engine.game)?.startedAt!==null,fp:!!engine.firstPerson?.active,picked:engine.game.selectedUnits().length>0,ordered:done.current||(done.current=!!engine.game.fieldOnly&&rosterOf(engine.game)?.startedAt!==null&&engine.game.selectedUnits().some(u=>u.order==='move'||u.order==='attack'||u.order==='attackmove'||!!u.assault)),own:armyNow(engine,0,[]).men,foe:armyNow(engine,1,[]).men,tiles:edit?armyNow(engine,side,kindsOf(now.current.sides[side])).tiles:[]}));
 const begun=!!view?.begun;
 useEffect(()=>{const t=setInterval(()=>watchField(engine,true),300);return()=>clearInterval(t);},[engine]);
 useEffect(()=>()=>clearTimeout(later.current),[]);
 const lay=useCallback((p:Pick,look:boolean)=>{clearTimeout(later.current);later.current=setTimeout(()=>{openField(engine,settingsOf(p),look);engine.game.state.paused=true;engine.pushHud();},look?0:140);},[engine]); // nothing moves before he says Fight
 useEffect(()=>{if(first.current){first.current=false;lay(now.current,true);}},[lay]);
 const keep=(p:Pick)=>{now.current=p;setPick(p);try{localStorage.setItem(KEEP,JSON.stringify(p));}catch{/* fine */}};
 const sideOf=(p:Pick,i:number,part:Partial<SideNow>):Pick=>({...p,sides:p.sides.map((s,j)=>j===i?{...s,...part}:s) as Pick['sides']});
 /** One more step of a kind, or one less. */
 const change=(i:0|1)=>(kind:FieldKind,by:1|-1)=>{
  const p=now.current,step=kindStep(kind)*by;
  if(rosterOf(engine.game)?.startedAt!=null){if(by>0){reinforce(engine.game,fieldSettings(),i,kind,step,behind(engine,i));reopen(engine);}else sendAway(engine.game,i,kind,-step);engine.pushHud();return;}
  const s=p.sides[i],old=s.n[kind]??0,crew=isGunKind(kind)?GUNS[kind].crew:isAirKind(kind)?.001:1,room=Math.floor((FIELD.most-armySize(armyOf(s.n,s.skill)))/crew),to=Math.max(0,Math.min(old+Math.min(step,room),isAirKind(kind)?mostCraft:isGunKind(kind)?mostGuns:FIELD.most)),n={...s.n,[kind]:to};
  if(!Object.values(n).some(v=>v!>0)||to===old)return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 /** So many of a kind, typed in. */
 const exact=(i:0|1)=>(kind:FieldKind,to:number)=>{
  to=Math.max(0,Math.round(to));
  if(rosterOf(engine.game)?.startedAt!=null){const by=to-(armyNow(engine,i,[]).tiles.find(t=>t.kind===kind)?.n??0);if(by>0){reinforce(engine.game,fieldSettings(),i,kind,by,behind(engine,i));reopen(engine);}else if(by<0)sendAway(engine.game,i,kind,-by);engine.pushHud();return;}
  const p=now.current,s=p.sides[i],crew=isGunKind(kind)?GUNS[kind].crew:isAirKind(kind)?.001:1,room=Math.floor((FIELD.most-armySize(armyOf({...s.n,[kind]:0},s.skill)))/crew),n={...s.n,[kind]:Math.min(to,room,isAirKind(kind)?mostCraft:isGunKind(kind)?mostGuns:FIELD.most)};
  if(!Object.values(n).some(v=>v!>0))return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 const anew=(p:Pick,look=true)=>{keep(p);lay(p,look);};
 const s=pick.sides[side],raiders=enemyTeam(pick.place)===FIELD.raiders;
 const hint=!begun?'':view&&!view.picked?'Click your soldiers, or drag a box round them':view&&!view.ordered?'Now click an enemy to attack, or the ground to move':'';
 if(view?.fp)return null;
 const fight=()=>{setEdit(false);beginFight(engine.game,fieldSettings());engine.pushHud();};
 return <div className="hw-battle">
  <div className="bs-bar bs-top"><button type="button" className="bs-word" aria-expanded={edit} onClick={()=>setEdit(!edit)}><SlidersHorizontal size={19}/>Setup</button>
   <button type="button" className="bs-word" onClick={()=>lay(now.current,true)}><RotateCcw size={18}/>Restart</button>
   <button type="button" className="bs-word" title="Fight as one of them (Y)" onClick={()=>engine.toggleFirstPerson()}><PersonStanding size={20}/>First person</button></div>
  {view&&<div className="bs-score" aria-label={`Yours ${view.own}, theirs ${view.foe}`}><b>{view.own}</b><b className="is-foe">{view.foe}</b></div>}
  <GoalLine engine={engine}/>
  {edit&&<aside className="bs-panel" aria-label="Setup">
   <button type="button" className="bs-x" aria-label="Close" onClick={()=>setEdit(false)}><X size={20}/></button>
   <label className="bs-field">Map<select value={pick.place} onChange={e=>anew({...now.current,place:e.target.value as Place})}>{GROUNDS.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
   <div className="bs-tabs" role="tablist">{(['Your army',raiders?'Raiders':'Enemy'] as const).map((n,i)=><button key={n} type="button" role="tab" aria-selected={side===i} className={i?'is-foe':undefined} onClick={()=>setSide(i as 0|1)}>{n}</button>)}</div>
   <label className="bs-field">Era<select value={s.time} onChange={e=>anew(sideOf(now.current,side,{time:Number(e.target.value),n:readyOf(Number(e.target.value))}))}>{TIMES.map((t,k)=><option key={t.name} value={k}>{t.name}</option>)}</select></label>
   <label className="bs-field">Skill<select value={s.skill} onChange={e=>{const next=sideOf(now.current,side,{skill:Number(e.target.value)});if(begun){keep(next);Object.assign(fieldSettings(),{armies:settingsOf(next).armies});}else anew(next,false);}}>{COMBAT_RANKS.map((r,k)=><option key={r} value={k}>{r}</option>)}</select></label>
   <div className="bs-list">{view?.tiles.map(t=><div key={t.kind} className="bs-kind"><TroopIcon art={artOf(t.kind)} size={24}/><span>{kindName(t.kind)}</span>
     <Step label={`Fewer: ${kindName(t.kind)}`} go={()=>change(side)(t.kind,-1)}><Minus size={18}/></Step><Count label={`How many: ${kindName(t.kind)}`} n={t.n} set={n=>exact(side)(t.kind,n)}/><Step label={`More: ${kindName(t.kind)}`} go={()=>change(side)(t.kind,1)}><Plus size={18}/></Step></div>)}</div>
   <select className="bs-add" aria-label="Add another troop" value="" onChange={e=>{if(e.target.value)change(side)(e.target.value as FieldKind,1);}}><option value="">Add from any era…</option>{TIMES.map(t=><optgroup key={t.name} label={t.name}>{t.kinds.map(k=><option key={k} value={k}>{kindName(k)}</option>)}</optgroup>)}</select>
  </aside>}
  <div className="bs-foot">
   {!begun&&<button type="button" className="bs-start" onClick={fight}><Play size={22} fill="currentColor"/>Fight</button>}
   {hint&&<p className="bs-hint" role="status">{hint}</p>}
   {begun&&<FightBar engine={engine}/>}
  </div>
 </div>;
}
