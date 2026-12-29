import {useCallback,useEffect,useRef,useState} from 'react';
import {Pause,PersonStanding,Play,RotateCcw,SlidersHorizontal} from 'lucide-react';
import type {Engine} from '../game/engine';
import {COMBAT_RANKS} from '../game/warfare';
import {GUNS,isGunKind} from '../game/guns';
import {isAirKind} from '../game/air/rules';
import {armySize,heads,isShipKind,mostShips,beginFight,enemyTeam,FIELD,kindName,kindStep,mostCraft,mostGuns,plainTune,reinforce,rosterOf,sendAway,usualEnemy,type FieldKind,type FieldSettings,type Place} from '../game/battleField';
import {ageOfArmies,armyOf,readyOf,TIMES} from '../game/battleTimes';
import {fieldSettings,openField,reopen,watchField} from '../game/battleOpen';
import {armyNow,Count,FightBar,useNow} from './soldiers/FightBar';
import {BATTLE_SPEEDS} from '../game/simulationSpeed';
import {GoalLine} from './soldiers/GoalLine';
import {SpeedTest,type SpeedCase} from './soldiers/SpeedTest';
import './BattleSetup.css';

const GROUNDS:[Place,string][]=[['field','Open field'],['forest','Forest ambush'],['pass','Mountain pass'],['bridge','Bridge'],['ford','River ford'],['hill','Take the hill'],['attack','Storm a town'],['defend','Defend the walls'],['land','Village raid'],['beach','Beach landing'],['desert','Desert wagons'],['street','Village streets'],['night','Night rescue'],['sea','Open sea']];
type Count=Partial<Record<FieldKind,number>>;
type SideNow={time:number;n:Count;skill:number;/** goes in the armour of its time */armor?:boolean};
type Pick={place:Place;sides:[SideNow,SideNow]};
const KEEP='hearthwild:battle-sides',ready=(time:number,skill=2):SideNow=>({time,n:readyOf(time),skill}),plain=():Pick=>({place:'field',sides:[ready(0),ready(0)]});
const ALL=[...new Set(TIMES.flatMap(t=>[...t.kinds,...t.ships]))],atSea=(p:Pick)=>p.place==='sea',kindsIn=(t:typeof TIMES[number],sea:boolean)=>sea?t.ships:t.kinds;
function last():Pick{
 try{const p=JSON.parse(localStorage.getItem(KEEP)??'null') as Pick|null;if(p&&GROUNDS.some(g=>g[0]===p.place)&&p.sides?.length===2&&p.sides.every(s=>TIMES[s.time]&&s.n&&Object.entries(s.n).every(([k,n])=>ALL.includes(k as FieldKind)&&Number.isFinite(n))&&Object.values(s.n).some(n=>n!>0)&&COMBAT_RANKS[s.skill]))return p;}catch{/* a page that keeps nothing */}
 return plain();
}
const settingsOf=(p:Pick):FieldSettings=>{const armies=p.sides.map(s=>armyOf(s.n,s.skill,s.armor===false?undefined:s.time)) as FieldSettings['armies'];return{...fieldSettings(),place:p.place,enemy:usualEnemy(p.place),armies,age:Math.max(ageOfArmies(armies),...p.sides.map(s=>TIMES[s.time].age??0)),tune:plainTune()};};
const same=(place:Place,mine:SideNow,theirs:SideNow)=>()=>settingsOf({place,sides:[mine,theirs]});
/** Never changed, so that two machines, or two versions, can be laid side by side. */
const SPEED:SpeedCase[]=[{name:'Open field',set:same('field',{time:1,skill:2,n:{pikeman:60,swordsman:40,archer:40,lancer:20}},{time:1,skill:2,n:{pikeman:60,swordsman:40,archer:40,lancer:20}})},{name:'Town assault',set:same('attack',{time:1,skill:2,n:{swordsman:90,pikeman:50,archer:60,trebuchet:2,ram:1}},{time:1,skill:2,n:{swordsman:50,archer:60,pikeman:20}})},{name:'Sea battle',set:same('sea',{time:4,skill:2,n:readyOf(4,true)},{time:4,skill:2,n:readyOf(4,true)})}];
const kindsOf=(s:SideNow,sea=false)=>[...new Set([...kindsIn(TIMES[s.time],sea),...(Object.keys(s.n) as FieldKind[]).filter(k=>s.n[k]!>0)])];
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
 const view=useNow(()=>({paused:engine.game.state.paused,speed:engine.game.state.speed,begun:!!engine.game.fieldOnly&&rosterOf(engine.game)?.startedAt!==null,fp:!!engine.firstPerson?.active,picked:engine.game.selectedUnits().length>0,ordered:done.current||(done.current=!!engine.game.fieldOnly&&rosterOf(engine.game)?.startedAt!==null&&engine.game.selectedUnits().some(u=>u.order==='move'||u.order==='attack'||u.order==='attackmove'||!!u.assault)),own:armyNow(engine,0,[]).men,foe:armyNow(engine,1,[]).men,tiles:edit?([0,1] as const).map(i=>armyNow(engine,i,kindsOf(now.current.sides[i],atSea(now.current))).tiles):[]}));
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
  const s=p.sides[i],old=s.n[kind]??0,crew=isAirKind(kind)?.001:heads(kind),room=Math.floor((FIELD.most-armySize(armyOf(s.n,s.skill)))/crew),to=Math.max(0,Math.min(old+Math.min(step,room),isAirKind(kind)?mostCraft:isShipKind(kind)?mostShips:isGunKind(kind)?mostGuns:FIELD.most)),n={...s.n,[kind]:to};
  if(!Object.values(n).some(v=>v!>0)||to===old)return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 /** So many of a kind, typed in. */
 const exact=(i:0|1)=>(kind:FieldKind,to:number)=>{
  to=Math.max(0,Math.round(to));
  if(rosterOf(engine.game)?.startedAt!=null){const by=to-(armyNow(engine,i,[]).tiles.find(t=>t.kind===kind)?.n??0);if(by>0){reinforce(engine.game,fieldSettings(),i,kind,by,behind(engine,i));reopen(engine);}else if(by<0)sendAway(engine.game,i,kind,-by);engine.pushHud();return;}
  const p=now.current,s=p.sides[i],crew=isAirKind(kind)?.001:heads(kind),room=Math.floor((FIELD.most-armySize(armyOf({...s.n,[kind]:0},s.skill)))/crew),n={...s.n,[kind]:Math.min(to,room,isAirKind(kind)?mostCraft:isShipKind(kind)?mostShips:isGunKind(kind)?mostGuns:FIELD.most)};
  if(!Object.values(n).some(v=>v!>0))return;const next=sideOf(p,i,{n});keep(next);lay(next,false);
 };
 const anew=(p:Pick,look=true)=>{keep(p);lay(p,look);};
 const raiders=enemyTeam(pick.place)===FIELD.raiders;
 const hint=!begun?'Set up both armies, then press Start':view&&!view.picked?engine.game.fieldSea?'Click your ships, or drag a box round them':'Click your soldiers, or drag a box round them':view&&!view.ordered?engine.game.fieldSea?'Click an enemy ship to attack, or the water to sail':'Click an enemy to attack, or the ground to move':'';
 if(view?.fp)return null;
 const fight=()=>{setEdit(false);beginFight(engine.game,fieldSettings());/* a fleet waits for its orders with all ships picked: the bar is there at once */if(engine.game.fieldSea)engine.pickSoldiers(engine.game.state.units.filter(u=>u.team===0&&u.hp>0&&u.boat).map(u=>u.id));engine.pushHud();};
 const panel=(i:0|1)=>{const s=pick.sides[i];return <aside key={i} className={'bs-panel'+(i?' is-foe':'')} aria-label={i?'Enemy':'You'}>
  <h2>{i?raiders?'Raiders':'Enemy':'You'}</h2>
  <div className="bs-two"><label>Era<select value={s.time} onChange={e=>anew(sideOf(now.current,i,{time:Number(e.target.value),n:readyOf(Number(e.target.value),atSea(now.current))}))}>{TIMES.map((t,k)=><option key={t.name} value={k}>{t.name}</option>)}</select></label>
   <label>Skill<select value={s.skill} onChange={e=>{const next=sideOf(now.current,i,{skill:Number(e.target.value)});if(begun){keep(next);Object.assign(fieldSettings(),{armies:settingsOf(next).armies});}else anew(next,false);}}>{COMBAT_RANKS.map((r,k)=><option key={r} value={k}>{r}</option>)}</select></label></div>
  {!atSea(pick)&&!(i&&raiders)&&<label className="bs-check"><input type="checkbox" checked={s.armor!==false} disabled={begun} onChange={e=>anew(sideOf(now.current,i,{armor:e.target.checked}),false)}/>Armor</label>}
  {view?.tiles[i]?.map(t=><label key={t.kind} className="bs-kind"><span>{kindName(t.kind)}</span><Count label={`${i?'Enemy':'You'}: ${kindName(t.kind)}`} n={t.n} set={n=>exact(i)(t.kind,n)}/></label>)}
  <select aria-label="Add another troop" value="" onChange={e=>{if(e.target.value)change(i)(e.target.value as FieldKind,1);}}><option value="">Add troops…</option>{TIMES.map(t=><optgroup key={t.name} label={t.name}>{kindsIn(t,atSea(pick)).map(k=><option key={k} value={k}>{kindName(k)}</option>)}</optgroup>)}</select>
 </aside>;};
 return <div className="hw-battle">
  {view&&<div className="bs-score"><b>You {view.own}</b><b className="is-foe">{view.foe} Enemy</b>{hint&&<p role="status">{hint}</p>}</div>}
  {begun&&<GoalLine engine={engine}/>}
  {edit&&<>{panel(0)}{panel(1)}</>}
  <div className="bs-foot">
   {begun&&<FightBar engine={engine}/>}
   <div className="bs-bar">
    {!begun&&<button type="button" className="is-main" onClick={fight}><Play size={17} fill="currentColor"/>Start</button>}
    {begun&&<><button type="button" aria-label={view?.paused?'Go on':'Pause'} title="Pause (P)" aria-pressed={!!view?.paused} onClick={()=>engine.setPaused(!engine.game.state.paused)}>{view?.paused?<Play size={17}/>:<Pause size={17}/>}</button>
     <span className="bs-speed" role="group" aria-label="Speed">{BATTLE_SPEEDS.map(s=><button key={s} type="button" aria-label={`Speed ${s}`} aria-pressed={!view?.paused&&view?.speed===s} onClick={()=>engine.setSpeed(s)}>{s===.5?'½':s}×</button>)}</span></>}
    <button type="button" className={begun?'is-main':undefined} onClick={()=>{setEdit(true);lay(now.current,true);}}><RotateCcw size={17}/>Again</button>
    <button type="button" aria-pressed={edit} onClick={()=>setEdit(!edit)}><SlidersHorizontal size={17}/>{edit?'Hide armies':'Armies'}</button>
    <select aria-label="Map" value={pick.place} onChange={e=>{const place=e.target.value as Place,p=now.current,swap=(place==='sea')!==atSea(p);anew({...p,place,...(swap?{sides:p.sides.map(s=>({...s,n:readyOf(s.time,place==='sea')})) as Pick['sides']}:{})});}}>{GROUNDS.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>
    <button type="button" title="Fight as one of them (Y)" onClick={()=>engine.toggleFirstPerson()}><PersonStanding size={18}/>First person</button>
    {edit&&<SpeedTest engine={engine} cases={SPEED} onOver={()=>lay(now.current,true)}/>}
   </div>
  </div>
 </div>;
}
