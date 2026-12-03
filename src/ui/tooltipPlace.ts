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
