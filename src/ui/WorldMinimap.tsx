import {useEffect,useMemo,useRef,useState,type PointerEvent,type ReactNode} from 'react';
import {bindMapPinch,wheelZoomFactor} from '../game/cameraInput';
import {ChevronLeft,ChevronRight,Plus,Minus} from 'lucide-react';
import {cycleHall,hallAtPointer,mapHalls,nearestHall,type MapHall} from './mapSettlements';
import './mapSettlements.css';
import type { Engine } from '@/game/engine';
import type { HudSnapshot } from '@/game/types';
import {expeditionPicker} from './expeditionPicker';
import {describeDestination} from '@/game/expeditionOrder';
import {MINIMAP_RULES,sampleMinimapTerrain,paintMinimapFog,worldToMinimapViewport,minimapViewportToWorld,minimapViewport,minimapViewRectangle,type MapPoint,type MinimapViewport} from './minimapModel';
const SIZE=MINIMAP_RULES.pixels;
/** North is negative world Z. Unknown terrain and unknown settlements stay hidden. */
export function WorldMinimap({hud,engine,overlay,collapse}:{hud:HudSnapshot;engine:Engine|null;overlay?:(viewport:MinimapViewport)=>ReactNode;collapse?:ReactNode}){
 const halls=useMemo(()=>engine?mapHalls(engine.game):[],[engine,hud]);
 const [hover,setHover]=useState<number>();
 const [zoom,setZoom]=useState(1),[center,setCenter]=useState<MapPoint>({x:0,z:0});
 const worldSize=engine?.game.world.size??1,viewport=minimapViewport(worldSize,zoom,center);
 const zoomMap=(factor:number)=>{
  if(!engine)return;
  if(zoom===1&&factor<1)setCenter({x:engine.view.look.x,z:engine.view.look.z});
  setZoom(previous=>Math.max(1,Math.min(32,previous/factor)));
 };
 const zoomMapRef=useRef(zoomMap);zoomMapRef.current=zoomMap;
 const near=engine?nearestHall(halls,engine.view.look):-1;
 const hovered=halls.findIndex(h=>h.id===hover),index=hovered>=0?hovered:near,current=halls[index];
 const legend='Gold: occupied. Grey: empty. Amber dashed: residents away or settling. Open circle: building. The house marks the focused town.';
 const focus=(hall?:MapHall)=>{
  if(!engine||!hall)return;
  if(engine.firstPerson?.active)engine.exitFirstPerson();
  engine.focusMinimap(hall.x,hall.z);setCenter({x:hall.x,z:hall.z});engine.pushHud();
 };
 const cycle=(step:-1|0|1)=>{
  if(!engine)return;
  setHover(undefined);
  focus(cycleHall(mapHalls(engine.game),engine.view.look,step));
 };
 const latest=useRef(hud);latest.current=hud;
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  if(!engine||!canvas.current)return;const ctx=canvas.current.getContext('2d');if(!ctx)return;
  // Reuse the canvas pixel buffer; terrain/fog still refresh at the same2Hz.
  const pixels=ctx.createImageData(SIZE,SIZE);
  const draw=()=>{
   // Read the current game here: a restored/reset world can replace it while the
   // same engine and minimap component remain mounted.
   const g=engine.game,hud=latest.current,terrain=sampleMinimapTerrain(g,performance.now(),SIZE,viewport),map=terrain.size;
   paintMinimapFog(g,terrain,pixels.data);
   ctx.putImageData(pixels,0,0);
   const point=(x:number,z:number,color:string,r:number)=>{const p=worldToMinimapViewport(x,z,viewport);ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();};
   for(const c of hud.camps||[])if(c.known)point(c.x,c.z,c.alive?c.color:'#82786b',3);
   const home=g.campOf(0);
   if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'&&b.hp>0))point(home.x,home.z,'#f7d48b',3);
   const picked=expeditionPicker.target;
   if(picked){const h=worldToMinimapViewport(home.x,home.z,viewport),q=worldToMinimapViewport(picked.x,picked.z,viewport),ok=describeDestination(g,picked.x,picked.z).ok,col=ok?'#f7d48b':'#e0674f';
    ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(h.x,h.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(q.x,q.y,5,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(q.x-7,q.y);ctx.lineTo(q.x+7,q.y);ctx.moveTo(q.x,q.y-7);ctx.lineTo(q.x,q.y+7);ctx.stroke();}
   const view=engine.view,rect=minimapViewRectangle(view.look,map,view.dist,view.camera.getEffectiveFOV?.()??view.camera.fov,view.camera.aspect,SIZE,viewport);
   ctx.strokeStyle='rgba(227, 215, 193, 0.45)';ctx.lineWidth=1;
   ctx.strokeRect(rect.x,rect.y,rect.width,rect.height);
  };
  const measuredDraw=()=>engine.profile.measure('map',draw);measuredDraw();const timer=setInterval(measuredDraw,MINIMAP_RULES.terrainRefreshMilliseconds);return()=>clearInterval(timer);
 },[engine,viewport.x,viewport.z,viewport.span]);
 // This map owns its own zoom. Normal HUD scrolling elsewhere
 // remains native. A passive React wheel listener cannot stop browser pinch.
 useEffect(()=>{
  const el=canvas.current;if(!engine||!el)return;
  const handleWheel=(e:WheelEvent)=>{
   if(!e.deltaY)return;
   e.preventDefault();e.stopPropagation();
   zoomMapRef.current(wheelZoomFactor(e));
  };
  el.addEventListener('wheel',handleWheel,{passive:false});
  const unbind=bindMapPinch(el,factor=>zoomMapRef.current(factor));
  return()=>{unbind();el.removeEventListener('wheel',handleWheel);};
 },[engine]);
 // The map turns with the camera, so up on the map is always up on the screen.
 const [turn,setTurn]=useState(0),turnRef=useRef(0);
 useEffect(()=>{
  if(!engine)return;
  const follow=()=>{const yaw=engine.firstPerson?.active?0:engine.view.yaw;if(Math.abs(yaw-turnRef.current)<.01)return;turnRef.current=yaw;setTurn(yaw);
   const frame=canvas.current?.closest<HTMLElement>('.hw-map-frame')??canvas.current?.parentElement;frame?.style.setProperty('--map-turn',yaw.toFixed(3)+'rad');};
  follow();const timer=setInterval(follow,90);return()=>clearInterval(timer);
 },[engine]);
 /** A step on the screen as a step on the unturned map. */
 const unturn=(x:number,y:number)=>{const c=Math.cos(turnRef.current),s=Math.sin(turnRef.current);return{x:x*c+y*s,y:y*c-x*s};};
 const turned=(x:number,y:number)=>{const c=Math.cos(turn),s=Math.sin(turn),dx=x-50,dy=y-50;return{x:50+dx*c-dy*s,y:50+dx*s+dy*c};};
 const pointAt=(e:PointerEvent<HTMLCanvasElement>)=>{
  const r=e.currentTarget.getBoundingClientRect(),w=e.currentTarget.offsetWidth||r.width,h=e.currentTarget.offsetHeight||r.height;
  const d=unturn(e.clientX-(r.left+r.width/2),e.clientY-(r.top+r.height/2));
  const p=minimapViewportToWorld((d.x/w+.5)*SIZE,(d.y/h+.5)*SIZE,viewport);
  return {p,hall:halls[hallAtPointer(halls,p,viewport.span,w)]};
 };
 const picking=useRef(false),mapPan=useRef<{x:number;y:number;center:MapPoint}|null>(null);
 const pan=(e:PointerEvent<HTMLCanvasElement>,start=false)=>{
  if(!engine)return;
  const {p,hall}=pointAt(e);
  if(start){picking.current=expeditionPicker.armed;mapPan.current=e.shiftKey&&!picking.current?{x:e.clientX,y:e.clientY,center:{x:viewport.x,z:viewport.z}}:null;}
  if(mapPan.current){
   const w=e.currentTarget.offsetWidth||1,h=e.currentTarget.offsetHeight||1,m=mapPan.current,d=unturn(e.clientX-m.x,e.clientY-m.y);
   setCenter(minimapViewport(worldSize,zoom,{x:m.center.x-d.x*viewport.span/w,z:m.center.z-d.y*viewport.span/h}));return;
  }
  if(picking.current){if(start)expeditionPicker.pick(p.x,p.z);return;}
  if(start&&hall){if(engine.firstPerson?.active)engine.exitFirstPerson();engine.focusMinimap(hall.x,hall.z);engine.pushHud();}else engine.focusMinimap(p.x,p.z);
 };
 const map=<div className="world-minimap"><canvas ref={canvas} width={SIZE} height={SIZE} role="button" tabIndex={0}
  aria-label="World map, turned the way you are looking. Drag to move camera. Shift drag pans the map. Muted square marks the approximate view centre and zoom. Arrow keys move the camera. Home returns to your village. Page Up and Page Down zoom the map. Brackets cycle settlements."
  onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);pan(e,true);}}
  onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))pan(e);else if(engine)setHover(pointAt(e).hall?.id);}}
  onPointerUp={()=>{mapPan.current=null;}} onPointerCancel={()=>{mapPan.current=null;}}
  onPointerLeave={()=>setHover(undefined)}
  onKeyDown={e=>{if(!engine)return;const map=engine.game.world.size,step=viewport.span/30,p=engine.view.look,dirs:Record<string,[number,number]>={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
   if((e.key==='PageUp'||e.key==='PageDown')&&!e.altKey&&!e.metaKey&&!e.ctrlKey){e.preventDefault();e.stopPropagation();zoomMap(e.key==='PageUp'?2/3:1.5);}
   else if(halls.length&&(e.key==='['||e.key===']')){e.preventDefault();e.stopPropagation();cycle(e.key==='['?-1:1);}
   else if(e.key==='Home'){e.preventDefault();e.stopPropagation();const home=engine.game.campOf(0);engine.focusMinimap(home.x,home.z);setCenter({x:home.x,z:home.z});}
   else if(dirs[e.key]){e.preventDefault();e.stopPropagation();const[sx,sz]=dirs[e.key],{x,y:z}=unturn(sx,sz);const q={x:Math.max(-map/2,Math.min(map/2,p.x+x)),z:Math.max(-map/2,Math.min(map/2,p.z+z))};engine.focusMinimap(q.x,q.z);setCenter(q);}
  }}/><span className="world-minimap-north" aria-hidden="true" style={{left:`${50+45*Math.sin(turn)}%`,top:`${50-45*Math.cos(turn)}%`}}>N</span>
  {engine&&<div role="group" aria-label="Map zoom" className="map-camera-zoom">
   <button type="button" aria-label="Zoom out" title="Zoom out · Page Down" disabled={zoom<=1} onClick={()=>zoomMap(1.5)}><Minus size={19}/></button>
   <button type="button" aria-label="Zoom in" title="Zoom in · Page Up" disabled={zoom>=32} onClick={()=>zoomMap(2/3)}><Plus size={19}/></button>
  </div>}
  {engine&&halls.map((h,i)=>{
   const p=((q:{x:number;y:number})=>turned(q.x,q.y))(worldToMinimapViewport(h.x,h.z,viewport,100));
   if(Math.hypot(p.x-50,p.y-50)>50)return null;
   const focused=i===hovered||(hovered<0&&i===near&&Math.hypot(h.x-engine.view.look.x,h.z-engine.view.look.z)<24);
   if(!focused)return <span key={h.id} className={'map-town-dot is-'+h.life} aria-hidden="true"
     style={{left:'clamp(3px, '+p.x+'%, 100% - 3px)',top:'clamp(3px, '+p.y+'%, 100% - 3px)'}}/>;
   return <svg key={h.id} viewBox="0 0 16 16" className={'map-hall-marker'+(i===near?' is-near':'')} aria-hidden="true"
    style={{left:`clamp(7px, ${p.x}%, 100% - 7px)`,top:`clamp(7px, ${p.y}%, 100% - 7px)`}}>
    <path d="M1 7 8 1l7 6-2 1v6H3V8Z" fill={h.life==='occupied'?'#ffe493':h.life==='settling'?'#9b7440':h.life==='empty'?'#a4a198':'#332117'} stroke="#28190b" strokeLinejoin="round" strokeWidth="2"/>
    {h.built?<path d="M6 14V9h4v5" fill="#443018"/>:<path d="M2 7 8 2l6 5M4 8v5h8V8" stroke="#ffefd0" strokeWidth="1.7" fill="none"/>}
   </svg>;
  })}
 </div>;
 return <>
  {overlay?<div className="hw-map-frame">{!current&&collapse}{map}{overlay(viewport)}</div>:map}
  {current&&<div className="map-hall-switch" role="group" aria-label={'Your settlements. '+legend}>
   {halls.length>1&&<button type="button" aria-label="Previous settlement" title="Previous settlement · [ on map" onClick={()=>cycle(-1)}><ChevronLeft size={21}/></button>}
   <button type="button" className="map-hall-label" aria-live="polite" title={current.name+'. '+legend} aria-label={`Centre on ${current.name}, ${current.kind}, ${current.life}, ${current.local} local residents, ${index+1} of ${halls.length}`} onClick={()=>cycle(0)}>
    <b>{current.kind} {index+1}/{halls.length}</b><small>{current.name}</small>
   </button>
   {halls.length>1&&<button type="button" aria-label="Next settlement" title="Next settlement · ] on map" onClick={()=>cycle(1)}><ChevronRight size={21}/></button>}
   {collapse}
  </div>}
 </>;
}
