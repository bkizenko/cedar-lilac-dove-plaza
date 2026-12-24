/**
 * Camera input gating. The world camera owns wheel/trackpad/touch gestures only when they start on the world canvas (or on empty
 * page chrome). Anything inside the interface (Hearth `.hw`, classic HUD panels, dialogs, lists, form controls) scrolls itself and
 * never zooms or rotates the camera.
 */
export const UI_EVENT_SELECTOR='.hw,.hud-panel,.hud,dialog,[role=dialog],[role=menu],[role=listbox],[role=tablist],[data-ui],input,select,textarea,button,a,summary,[contenteditable=true]';
type Closest={closest?:(s:string)=>unknown}|null|undefined;
/** True when the event target is inside interface chrome, so the camera must ignore it. */
export function eventInsideUi(target:unknown):boolean{
 const t=target as Closest;
 return !!t&&typeof t.closest==='function'&&!!t.closest(UI_EVENT_SELECTOR);
}
/**
 * Zoom multiplier for one wheel event. Proportional to the delta so a trackpad (many tiny pixel deltas) and a mouse wheel
 * (one 100 px or 3 line step) both feel steady; clamped so one event never jumps far. Positive deltaY zooms out.
 */
export function wheelZoomFactor(e:{deltaY:number;deltaMode?:number;ctrlKey?:boolean}):number{
 const px=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);
 if(!Number.isFinite(px)||px===0)return 1;
 // Chromium and Firefox report a trackpad pinch as tiny Ctrl+wheel deltas.
 if(e.ctrlKey)return Math.exp(Math.max(-.20,Math.min(.20,px/160)));
 return Math.exp(Math.max(-1,Math.min(1,px/100))*0.065);
}

/** Camera input follows visible wall time independently of the simulation's
 * catch-up budget. A stalled tab cannot spend seconds of travel on resume. */
export function cameraFrameSeconds(timestamp:number,last:number):number{
 if(!Number.isFinite(timestamp)||!Number.isFinite(last))return 0;
 return last?Math.max(0,Math.min(.25,(timestamp-last)/1000)):.016;
}

export function panMetresPerSecond(distance:number){
 return Math.max(18,.82*distance);
}

export function zoomKeyDirection(code:string){
 return code==='PageUp'||code==='Digit9'?-1:code==='PageDown'||code==='Digit0'?1:0;
}

/** Preserve the same travel rate on a diagonal and leave walk controls alone. */
export function mapKeyMotion(keys:ReadonlySet<string>,pan:{x:number;z:number},dt:number){
 const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 const z=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
 const scale=(keys.has('ShiftLeft')||keys.has('ShiftRight')?2:1)*(x&&z?Math.SQRT1_2:1);
 pan.x=x*scale;pan.z=z*scale;
 const zoom=Number(keys.has('PageDown')||keys.has('Digit0'))-Number(keys.has('PageUp')||keys.has('Digit9'));
 return {yaw:(Number(keys.has('KeyQ'))-Number(keys.has('KeyE')))*.9*dt,zoom:zoom?Math.exp(zoom*1.1*dt):1};
}

/** Safari desktop uses cumulative GestureEvent.scale instead of Ctrl+wheel.
 * Listen on the world only. Never interfere with a pinch begun in a panel. */
export function bindMapPinch(canvas:HTMLElement,zoom:(factor:number)=>void){
 let previous=0;
 const start=(event:Event)=>{event.preventDefault();previous=1;};
 const change=(event:Event)=>{
  if(!previous)return;
  event.preventDefault();
  const scale=(event as Event&{scale:number}).scale;
  if(!Number.isFinite(scale)||scale<=0)return;
  zoom(Math.pow(previous/scale,.78));previous=scale;
 };
 const end=()=>{previous=0;};
 canvas.addEventListener('gesturestart',start,{passive:false});
 canvas.addEventListener('gesturechange',change,{passive:false});
 canvas.addEventListener('gestureend',end);
 return ()=>{
  canvas.removeEventListener('gesturestart',start);
  canvas.removeEventListener('gesturechange',change);
  canvas.removeEventListener('gestureend',end);
 };
}

/** The camera takes a wheel/touch gesture only when it lands on the world canvas itself, or on bare page (body/html). Every other
 * element, including HUD classes this selector has never heard of, keeps its own scrolling. */
export function cameraOwnsWheel(target:unknown,canvas:unknown):boolean{
 if(!target)return false;
 if(target===canvas)return !eventInsideUi(target);
 const t=target as {tagName?:string};
 const tag=(t.tagName||'').toUpperCase();
 return (tag==='BODY'||tag==='HTML')&&!eventInsideUi(target);
}
