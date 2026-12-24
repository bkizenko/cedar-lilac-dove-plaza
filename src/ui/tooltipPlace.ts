/** UI5 / BT10-8: where a hover tip goes. Pure. Above its anchor when it fits there, else below, always clamped inside the viewport so a tall tip
 *  (the First Needs chips sit near the top of the screen) is never cut off at either edge. `height` is the measured tip height (0 before it is measured). */
export type TipPlace={left:number;top:number;above:boolean};
export const TIP_W=280,TIP_MARGIN=8,TIP_GAP=8;
export function placeTip(anchor:{left:number;top:number;bottom:number;width:number},height:number,view:{w:number;h:number}):TipPlace{
 const left=Math.max(12,Math.min(view.w-TIP_W-12,anchor.left+anchor.width/2-TIP_W/2));
 const roomAbove=anchor.top-TIP_GAP-TIP_MARGIN,roomBelow=view.h-anchor.bottom-TIP_GAP-TIP_MARGIN;
 const above=height>0?(height<=roomAbove||roomAbove>=roomBelow&&height>roomBelow):anchor.top>150;
 if(above)return{left,above:true,top:Math.max(TIP_MARGIN+height,anchor.top-TIP_GAP)};
 return{left,above:false,top:Math.max(TIP_MARGIN,Math.min(anchor.bottom+TIP_GAP,view.h-TIP_MARGIN-height))};
}

type Bounds = {left:number;right:number;top:number;bottom:number};

/** Keep the clock row and stocks visible. Try the nearest free horizontal
 * slot under the row before moving down past a notification or panel. */
export function placeClockTip(
 anchor:Bounds, row:Bounds, tip:{width:number;height:number},
 view:{w:number;h:number}, obstacles:readonly Bounds[],
):TipPlace|null {
 const {width,height}=tip, maxLeft=view.w-width-12, maxTop=view.h-height-TIP_MARGIN;
 if(maxLeft<12)return null;
 const center=Math.max(12,Math.min(maxLeft,(anchor.left+anchor.right-width)/2));
 const first=row.bottom+TIP_GAP;
 const tops=[first,...obstacles.map(r=>r.bottom+TIP_GAP).filter(y=>y>first)].sort((a,b)=>a-b);
 for(const top of tops){
  if(top>maxTop)break;
  const blocked=obstacles.filter(r=>r.top<top+height+TIP_GAP&&r.bottom+TIP_GAP>top);
  const slots=[center];
  for(const r of blocked)slots.push(r.left-TIP_GAP-width,r.right+TIP_GAP);
  slots.sort((a,b)=>Math.abs(a-center)-Math.abs(b-center));
  for(const left of slots){
   if(left<12||left>maxLeft)continue;
   if(blocked.every(r=>left+width+TIP_GAP<=r.left||left>=r.right+TIP_GAP))
    return {left,top,above:false};
  }
 }
 return null;
}
