/** UI6 / BT12-3: where the docked meeting card sits. Pure geometry (EncounterDialog feeds it the measured rects of the HUD controls), so
 *  scripts/ui6-bt12-layout.test.mjs can run it against the rects BT12 measured at 1024x768 and 1440x900.
 *  Tier 1 obstacles (Pause/speed, Build/Village/Ages/Council/People dock, Explorers, Map/minimap, Alerts and notes, rail, handle dock, tray, placement strip)
 *  are never covered. Tier 2 (the Selected card, the Next card, an open handle panel) are avoided and only covered when nothing else fits. */
export type Rect={x:number;y:number;w:number;h:number};
export type Obstacle=Rect&{tier:1|2;id?:string};
export type Size={w:number;h:number};
export type Placement=Rect&{ok:boolean;tier2:number};
export const MEET={top:92,edge:12,gap:6,widths:[380,320,264,240],minH:176,maxH:420,tall:600} as const;
/** UI9 / BT19-5: the top-right HUD (clock, then Pause/speed under it) can be taller than MEET.top (92) at 1024x768; the card's fallback spot (nothing free) sat at 92 over their right side. */
export const TOP_HUD_SELECTOR='.hw-time,.hw-speed';
/** The least y the card may start at: MEET.top, or just under the lowest top-right HUD control (rects whose right half lies in the right half of the view and that start above the card's default top + 120). */
export function meetingTop(view:{w:number;h:number},hud:readonly Rect[]):number{
 let t:number=MEET.top;for(const r of hud)if(r.w>0&&r.h>0&&r.x+r.w>view.w/2&&r.y<MEET.top+120)t=Math.max(t,Math.ceil(r.y+r.h+MEET.gap));
 return Math.min(t,Math.max(MEET.top,view.h-MEET.edge-MEET.minH));
}
export const rectHit=(a:Rect,b:Rect)=>{const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);return w>0&&h>0?w*h:0;};
const grow=(o:Rect,g:number):Rect=>({x:o.x-g,y:o.y-g,w:o.w+2*g,h:o.h+2*g});
/** The candidate sizes for a card whose natural height at each width is `natural(w)`: widest first, then shorter (the replies stay pinned and the speech scrolls). */
/** UI7 / BT13-4: the shrinkable regions of the card (the speech, or an open sub-panel) and the least height each keeps; the CSS min-heights in leaderScreen.css must match. */
export const SHRINK:{css:string;min:number}[]=[{css:'.ls-talk',min:72},{css:'.ls-sub',min:140}];
/** The least card height that still shows every non-shrinkable part (header, replies, padding) plus each shrinkable region at its minimum, from MEASURED heights:
 *  `total` is the card's natural height, `regions` the natural heights of its shrinkable regions. A card shorter than this would clip the replies. */
export function fixedHeight(total:number,regions:readonly {h:number;min:number}[]):number{
 let t=total;for(const r of regions)t-=Math.max(0,r.h-Math.min(r.h,r.min));return Math.ceil(t);
}
/** UI8 / BT14-2,3: `maxH` is the tallest the card may be (EncounterDialog passes what the viewport has room for, up to MEET.tall), so a narrow candidate whose replies need more than 420 px is not clipped.
 *  The candidate sizes for a card whose natural height at each width is `natural(w)` and whose least reply-safe height is `floor(w)` (measured; defaults to MEET.minH):
 *  widest first, then shorter, but NEVER below the floor, so the replies are not cut off (the speech scrolls instead). */
export function meetingSizes(vw:number,natural:(w:number)=>number,floor?:(w:number)=>number,maxH:number=MEET.maxH):Size[]{
 const out:Size[]=[];
 for(const w0 of MEET.widths){const w=Math.min(w0,vw-2*MEET.edge),n=Math.min(maxH,Math.ceil(natural(w))),f=Math.min(n,Math.max(floor?Math.ceil(floor(w)):MEET.minH,floor?0:MEET.minH));
  for(const h of [n,Math.min(n,260),Math.min(n,220),f].map(v=>Math.max(f,v)))if(!out.some(s=>s.w===w&&s.h===h))out.push({w,h});}
 return out;
}
function candidates(view:{w:number;h:number},obs:readonly Obstacle[],s:Size,top:number=MEET.top){
 const {edge,gap}=MEET,xs=new Set<number>([view.w-edge-s.w,edge]),ys=new Set<number>([top,view.h-edge-s.h]);
 for(const o of obs){xs.add(o.x-gap-s.w);xs.add(o.x+o.w+gap);ys.add(o.y+o.h+gap);ys.add(o.y-gap-s.h);}
 const okX=[...xs].filter(x=>x>=edge&&x+s.w<=view.w-edge),okY=[...ys].filter(y=>y>=top&&y+s.h<=view.h-edge);
 return {okX,okY};
}
/** Best rect for the card: the first size (widest, tallest) that clears every obstacle, nearest the top-right anchor; a previous rect that is still clean is kept. */
export function placeMeeting(view:{w:number;h:number},obs:readonly Obstacle[],sizes:readonly Size[],keep?:Rect|null,top:number=MEET.top):Placement{
 const g=MEET.gap,t1=obs.filter(o=>o.tier===1&&o.w>0&&o.h>0).map(o=>grow(o,g)),t2=obs.filter(o=>o.tier===2&&o.w>0&&o.h>0).map(o=>grow(o,g));
 const clean=(r:Rect)=>!t1.some(o=>rectHit(r,o))&&!t2.some(o=>rectHit(r,o));
 const inView=(r:Rect)=>r.x>=MEET.edge&&r.y>=top&&r.x+r.w<=view.w-MEET.edge&&r.y+r.h<=view.h-MEET.edge;
 if(keep&&sizes.length&&keep.w===sizes[0].w&&keep.h>=sizes[0].h&&inView(keep)&&clean(keep))return {...keep,ok:true,tier2:0};
 const dist=(r:Rect,s:Size)=>Math.abs(r.y-top)+Math.abs(r.x-(view.w-MEET.edge-s.w));
 for(const s of sizes){
  const {okX,okY}=candidates(view,obs,s,top);let best:Rect|null=null,bd=Infinity;
  for(const x of okX)for(const y of okY){const r={x,y,w:s.w,h:s.h};if(!clean(r))continue;const d=dist(r,s);if(d<bd){bd=d;best=r;}}
  if(best)return {...best,ok:true,tier2:0};
 }
 // Nothing is free: allow covering tier 2 cards (least area first), never tier 1.
 const pick:{best:Placement|null}={best:null};let ba=Infinity,bd=Infinity;
 for(const s of sizes){
  const {okX,okY}=candidates(view,obs,s,top);
  for(const x of okX)for(const y of okY){const r={x,y,w:s.w,h:s.h};if(t1.some(o=>rectHit(r,o)))continue;const a=t2.reduce((n,o)=>n+rectHit(r,o),0),d=dist(r,s);
   if(a<ba||(a===ba&&d<bd)){ba=a;bd=d;pick.best={...r,ok:true,tier2:a};}}
  if(pick.best&&pick.best.tier2===0)break;
 }
 if(pick.best)return pick.best;
 const s=sizes[sizes.length-1]??{w:MEET.widths[MEET.widths.length-1],h:MEET.minH};
 return {x:view.w-MEET.edge-s.w,y:top,w:s.w,h:Math.max(Math.min(s.h,view.h-MEET.edge-top),Math.min(s.h,MEET.minH)),ok:false,tier2:0};
}
/** DOM selectors for the obstacle tiers (EncounterDialog reads their rects). */
export const OBSTACLE_SELECTORS:{tier:1|2;css:string}[]=[
 {tier:1,css:'.hw-res,.hw-time,.hw-speed,.hw-rail,.hw-dock,.hw-place,.hw-tray,.hw-map-wrap,.hw-map,[data-meet-floor],.hw-notes,.hw-paused,.hw-flag,.hw-dock-handle'},
 {tier:2,css:'.hw-sel,.hw-goals,.hw-hint,.hw-dock-panel'},
];
