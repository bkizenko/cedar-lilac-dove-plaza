import {useEffect,useState} from 'react';
import type {Engine} from '@/game/engine';
import type {UnitType} from '@/game/types';
import {UNITS} from '@/game/constants';
import {playerCombatant} from '@/game/playerCombatSelection';
import './fightOverlay.css';
const listen=(run:()=>void,ms:number)=>{const id=setInterval(run,ms);return ()=>clearInterval(id);};
/** The kinds of soldier now picked, with counts, at the foot of the screen. Click one to keep just that kind. */
export function PickedKinds({engine}:{engine:Engine|null}){
 const [kinds,setKinds]=useState<[UnitType,number][]>([]);
 useEffect(()=>engine?listen(()=>{
  const n=new Map<UnitType,number>();for(const u of engine.game.selectedUnits())if(playerCombatant(u))n.set(u.type,(n.get(u.type)??0)+1);
  const next=n.size>1?[...n].sort((a,b)=>b[1]-a[1]):[];
  setKinds(old=>old.join()===next.join()?old:next);
 },200):undefined,[engine]);
 if(!engine||!kinds.length)return null;
 return <div className="hw-picked" role="group" aria-label="Picked soldiers">{kinds.map(([type,n])=>
  <button key={type} type="button" title="Keep only these" onClick={()=>engine.keepKind(type)}><b>{n}</b>{UNITS[type].name}</button>)}</div>;
}
/** One red line by the map when our people or buildings are being struck somewhere out of sight. Click to go there. */
export function UnderAttack({engine}:{engine:Engine|null}){
 const [spot,setSpot]=useState<{x:number;z:number}|null>(null);
 useEffect(()=>{
  if(!engine)return;
  let was=new Map<number,number>(),last:{x:number;z:number;at:number}|null=null,game=engine.game,time=-1;
  return listen(()=>{
   const g=engine.game,s=g.state,now=new Map<number,number>();
   if(g!==game||s.time<time){game=g;was=new Map();last=null;}
   time=s.time;
   for(const b of [...s.units,...s.buildings]){
    if(b.team!==0||b.hp<=0)continue;now.set(b.id,b.hp);const old=was.get(b.id);
    // A blow takes a bite; cold, thirst and age only nibble.
    if(old!==undefined&&old-b.hp>1.5&&s.units.some(e=>e.team!==0&&e.hp>0&&e.order==='attack'&&Math.hypot(e.x-b.x,e.z-b.z)<e.range+4&&g.isFoe(0,e.team)&&g.visibleAt(e.x,e.z)))last={x:b.x,z:b.z,at:s.time};
   }
   was=now;
   const look=engine.view.look,on=last&&s.time-last.at<12&&Math.hypot(last.x-look.x,last.z-look.z)>32?last:null;
   setSpot(old=>!on?null:old&&Math.hypot(old.x-on.x,old.z-on.z)<4?old:{x:on.x,z:on.z});
  },500);
 },[engine]);
 if(!engine||!spot)return null;
 return <button type="button" className="hw-under-attack" onClick={()=>engine.lookAt(spot.x,spot.z)}>Under attack</button>;
}
