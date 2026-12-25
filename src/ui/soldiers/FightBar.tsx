import {useEffect,useRef,useState} from 'react';
import {MoveHorizontal,MoveVertical,AlignJustify,ChevronsRight,Flame,Grip,Hand,Minus,Plus,Shield,Swords,Triangle,Undo2,Users,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import type {Unit} from '@/game/types';
import {nerveOf} from '@/game/battle';
import {playerCombatant} from '@/game/playerCombatSelection';
import {formationOf} from '@/game/combatDoctrine';
import type {FormationKind} from '@/game/formations';
import {gunCards} from '@/game/guns';
import {kindName,kindOfUnit,type FieldKind} from '@/game/battleField';
import {AIRCRAFT,craftOf,isAirKind,pickedCraft} from '@/game/air';
import {allPacked} from '@/game/company/pack';
import {Chiefs,readChiefs} from './Chiefs';
import {artOf,TroopIcon} from './troopArt';
import './fightBar.css';
type Tile={kind:FieldKind;n:number;on:boolean;health:number;nerve:number};
export type Army={tiles:Tile[];men:number;all:boolean};
/** One side by kinds: people by the head, guns by the piece. `shown` are the kinds that keep their place even when nobody is left of them. */
export function armyNow(engine:Pick<Engine,'game'>,side:0|1,shown:readonly FieldKind[]):Army{
 const g=engine.game,by=new Map<FieldKind,{ids:Set<number>;n:number;sel:number;hp:number;max:number;nerve:number}>();let men=0,sel=0;
 const at=(k:FieldKind)=>{let v=by.get(k);if(!v)by.set(k,v={ids:new Set(),n:0,sel:0,hp:0,max:0,nerve:0});return v;};for(const k of shown)at(k);
 for(const u of g.state.units){if(side?u.team===0||u.hp<=0||u.prisoner||!u.militia:!playerCombatant(u))continue;const kind=kindOfUnit(g,u);if(!kind)continue;
  const v=at(kind);men++;v.n++;if(u.gunId!==undefined)v.ids.add(u.gunId);v.hp+=u.hp;v.max+=u.maxHp;v.nerve+=u.rout?0:nerveOf(u);if(u.selected){v.sel++;sel++;}}
 for(const c of craftOf(g)){if((c.team===0)===!!side)continue;const v=at(c.kind);v.n++;v.hp+=c.hp;v.max+=AIRCRAFT[c.kind].hp;v.nerve+=1;if(c.picked)v.sel++;}
 return{men,all:men>0&&sel===men,tiles:[...by].map(([kind,v])=>({kind,n:v.ids.size||v.n,on:v.n>0&&v.sel===v.n,health:v.max?Math.round(v.hp/v.max*20)/20:0,nerve:v.n?Math.round(v.nerve/v.n*10)/10:1}))};
}
/** Held down, it goes on counting. */
function Step({label,go,children}:{label:string;go:()=>void;children:React.ReactNode}){
 const t=useRef<ReturnType<typeof setTimeout>>(undefined),act=useRef(go);act.current=go;const stop=()=>clearTimeout(t.current);useEffect(()=>stop,[]);
 const again=(ms:number)=>{t.current=setTimeout(()=>{act.current();again(110);},ms);};
 return <button type="button" className="fb-step" aria-label={label} onPointerDown={e=>{if(e.button)return;act.current();again(420);}} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act.current();}}}>{children}</button>;
}
/** The troops of one side. With `change` each has its own plus and minus, and the whole army too. */
export function Troops({army,side,pick,change,resize}:{army:Army;side:0|1;pick?:(kind?:FieldKind)=>void;change?:(kind:FieldKind,by:1|-1)=>void;resize?:(by:1|-1)=>void}){
 const whose=side?'Theirs':'Yours';
 return <div className={`fb-row fb-army ${side?'is-foe':'is-own'}${change?' is-edit':''}`} role="group" aria-label={whose}>
  <div className="fb-cell"><button type="button" className="fb-troop" aria-pressed={!side&&army.all} aria-label={`${whose}, everyone, ${army.men}`} title="Everyone" onClick={()=>pick?.()}><Users size={26}/><b>{army.men}</b></button>
   {change&&<><small>{whose}</small><span><Step label={`${whose}: smaller army`} go={()=>resize?.(-1)}><Minus size={18}/></Step><Step label={`${whose}: bigger army`} go={()=>resize?.(1)}><Plus size={18}/></Step></span></>}</div>
  {army.tiles.map(k=><div key={k.kind} className={'fb-cell'+(k.n?'':' is-none')}><button type="button" className={'fb-troop'+(k.nerve<.35?' is-shaken':'')} disabled={!k.n} aria-pressed={!side&&k.on} aria-label={`${kindName(k.kind)}, ${k.n}`} title={kindName(k.kind)} onClick={()=>pick?.(k.kind)}><TroopIcon art={artOf(k.kind)}/><b>{k.n}</b><i style={{transform:`scaleX(${k.health})`}}/></button>
   {change&&<><small>{kindName(k.kind)}</small><span><Step label={`Fewer: ${kindName(k.kind)}`} go={()=>change(k.kind,-1)}><Minus size={18}/></Step><Step label={`More: ${kindName(k.kind)}`} go={()=>change(k.kind,1)}><Plus size={18}/></Step></span></>}</div>)}
 </div>;
}
type Orders={packed:boolean;flying:number;picked:number;run:boolean;attack:boolean;back:boolean;shape:string;/** guns among the picked: may they shoot */fire:boolean|null;groups:{n:number;count:number;on:boolean}[];saved:boolean};
const SHAPES:[FormationKind,string,typeof Shield][]=[['line','Line · steady',AlignJustify],['wedge','Wedge · hits hardest',Triangle],['shieldWall','Shield wall · slow',Shield],['loose','Open order · fast',Grip]];
function ordersNow(engine:Engine):Orders{
 const g=engine.game,shapes=new Set<string>(),sel=new Set<number>();let attack=0,back=0;
 for(const u of g.state.units)if(u.selected&&playerCombatant(u)){sel.add(u.id);if(u.assault||u.order==='attack')attack++;if(u.withdraw)back++;shapes.add(formationOf(g,u)?.kind??'');}
 const picked=sel.size,cards=g.state.guns&&picked?gunCards(g,g.selectedUnits()):[],groups=engine.soldierGroups().map(q=>({n:q.n,count:q.ids.length,on:q.ids.length===picked&&q.ids.every(i=>sel.has(i))}));
 return{packed:picked>0&&allPacked(g,g.selectedUnits().filter(playerCombatant)),flying:pickedCraft(g).length,picked,groups,saved:groups.some(q=>q.on),run:engine.runOrders,attack:engine.attackMoveArmed||picked>0&&attack>picked/2,back:picked>0&&back===picked,shape:shapes.size===1?[...shapes][0]:'',fire:cards.length?cards.some(c=>!c.quiet):null};
}
/** Reads something of the running game a few times a second. */
export function useNow<T>(look:()=>T,ms=150):T|null{
 const [v,setV]=useState<T|null>(null),f=useRef(look);f.current=look;
 useEffect(()=>{const go=()=>{const next=f.current();setV(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};go();const id=setInterval(go,ms);return()=>clearInterval(id);},[ms]);
 return v;
}
/** The army and its orders in one row at the foot of the screen. A troop is picked by its picture, by a box or by a click; what is picked can be told what to do and kept as a group. */
export function FightBar({engine,shown=[],change,resize}:{engine:Engine;shown?:readonly FieldKind[];change?:(kind:FieldKind,by:1|-1)=>void;resize?:(by:1|-1)=>void}){
 const v=useNow(()=>({army:armyNow(engine,0,change?shown:[]),orders:ordersNow(engine),chiefs:readChiefs(engine.game),fp:!!engine.firstPerson?.active}));
 if(!v||v.fp||!v.army.men&&!change)return null;const {army,orders:o}=v,g=engine.game;
 const pick=(kind?:FieldKind)=>isAirKind(kind)?engine.pickCraft(kind):engine.pickSoldiers(g.state.units.filter((u:Unit)=>playerCombatant(u)&&(!kind||kindOfUnit(g,u)===kind)).map(u=>u.id));
 const say=(word:string,label:string,on:boolean,Icon:typeof Shield,go:()=>void,cls?:string)=><button key={label} type="button" className={'fb-do'+(cls?' '+cls:'')} aria-pressed={on} aria-label={label} title={label} onClick={go}><Icon size={24}/><small>{word}</small></button>;
 return <div className="fb" role="toolbar" aria-label="Army">
  <Chiefs engine={engine} list={v.chiefs}/>
  <Troops army={army} side={0} pick={pick} change={change} resize={resize}/>
  {(o.picked>0||o.flying>0||o.groups.length>0)&&<div className="fb-row">
   {o.groups.map(q=><span key={q.n} className="fb-group"><button type="button" className="fb-do" aria-pressed={q.on} aria-label={`Group ${q.n}, ${q.count}`} title={`Group ${q.n} · key ${q.n}`} onClick={()=>engine.pickSoldiers(engine.soldierGroups().find(k=>k.n===q.n)?.ids??[])}><b>{q.n}</b><small>{q.count}</small></button>{q.on&&<button type="button" className="fb-drop" aria-label={`Dissolve group ${q.n}`} onClick={()=>engine.dropGroup(q.n)}><X size={13}/></button>}</span>)}
   {o.picked>0&&!o.saved&&o.groups.length<9&&say('Group','Keep these as a group',false,Plus,()=>engine.saveGroup())}
   {o.flying>0&&o.picked===0&&<>{say('Attack','Attack',false,Swords,()=>engine.tellCraft('free'),'is-attack')}{say('Return','Come home',false,Undo2,()=>engine.tellCraft('stop'))}</>}
   {o.picked>0&&<><span className="fb-gap"/>
    {say('Attack','Attack',o.attack,Swords,()=>engine.attack(),'is-attack')}{say('Stop','Stop',false,Hand,()=>engine.halt())}{say('Run','Run',o.run,ChevronsRight,()=>engine.toggleRun())}{say('Retreat','Fall back',o.back,Undo2,()=>engine.fallBack())}
    {o.fire!==null&&say(o.fire?'Hold':'Fire',o.fire?'Guns: hold fire':'Guns: fire',o.fire,Flame,()=>void engine.dispatch({kind:'guns',unitIds:g.selectedUnits().filter(u=>u.gunId!==undefined).map(u=>u.id),order:o.fire?'hold':'free'}).then(()=>engine.pushHud()))}
    <span className="fb-gap"/>{SHAPES.map(([k,label,I])=>say(label.split(' ·')[0],label,o.shape===k,I,()=>engine.formUp(k)))}
    {o.packed?say('Line up','Press on the ground and drag the way they shall look',engine.lineArmed,MoveHorizontal,()=>engine.toggleUnfold()):say('March','One column, faster on the way',false,MoveVertical,()=>engine.packUp())}</>}
  </div>}
 </div>;
}
