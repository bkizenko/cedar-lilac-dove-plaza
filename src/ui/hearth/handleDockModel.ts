/** Pure layout model for the shared handle dock (HandleDock.tsx). The CSS in handleDock.css uses the same numbers;
 *  scripts/handle-dock-layout.test.mjs keeps the two in step and asserts no rects overlap at desktop and phone sizes. */
export type Rect={x:number;y:number;w:number;h:number};
export const DOCK={
 left:{desktop:84,phone:74},
 top:164,topPhone:190,gap:6,handleH:48,
 /** Room kept clear at the bottom for the action dock and the selection card. */
 bottomReserve:{desktop:120,phone:140},
 panelMinH:160,
 panelMaxW:380,
 rightMargin:{desktop:100,phone:84},
 phoneMaxWidth:720,
 /** The one stacking level for every dock handle and panel (above the world cards at 6, below scrims at 40). */
 z:25,
 handleChrome:{padX:12,icon:24,gap:6,badge:28,char:9},
} as const;
export type HandleSpec={id:string;label:string;badge?:number};
/** Estimated handle width: padding + icon + label text + badge. Generous on purpose so the test fails before the screen does. */
export const handleWidth=(h:HandleSpec)=>{const c=DOCK.handleChrome;return 2*c.padX+c.icon+c.gap+Math.ceil(h.label.length*c.char)+(h.badge&&h.badge>0?c.badge+c.gap:0);};
export const isPhone=(viewportW:number)=>viewportW<=DOCK.phoneMaxWidth;
export type DockLayout={phone:boolean;rects:{id:string;rect:Rect}[];panel:Rect|null;moreMenu:boolean;bottom:number};
/** Where everything sits. Desktop: a wrapping row of handles with the open panel under it. Phone: one "More" button; its menu (a column of handles) or the open panel sits under it, never both. */
export function dockLayout(viewport:{w:number;h:number},handles:readonly HandleSpec[],state:{openId?:string|null;moreMenu?:boolean}={}):DockLayout{
 const phone=isPhone(viewport.w),left=phone?DOCK.left.phone:DOCK.left.desktop,x0=left,top=phone?DOCK.topPhone:DOCK.top;
 const reserve=phone?DOCK.bottomReserve.phone:DOCK.bottomReserve.desktop;
 const maxW=Math.min(DOCK.panelMaxW,viewport.w-(phone?DOCK.rightMargin.phone:DOCK.rightMargin.desktop)-(phone?0:0));
 const rects:{id:string;rect:Rect}[]=[];let y=top,bottom=top;
 if(!handles.length)return{phone,rects,panel:null,moreMenu:false,bottom};
 const open=state.openId&&handles.some(h=>h.id===state.openId)?state.openId:null;
 if(phone){
  const more:Rect={x:x0,y,w:Math.min(maxW,DOCK.handleChrome.padX*2+DOCK.handleChrome.icon+DOCK.handleChrome.gap+4*DOCK.handleChrome.char+DOCK.handleChrome.badge+DOCK.handleChrome.gap),h:DOCK.handleH};
  rects.push({id:'more',rect:more});y+=DOCK.handleH+DOCK.gap;bottom=more.y+more.h;
  if(state.moreMenu&&!open){for(const h of handles){const r:Rect={x:x0,y,w:Math.min(maxW,handleWidth(h)),h:DOCK.handleH};rects.push({id:h.id,rect:r});y+=DOCK.handleH+DOCK.gap;bottom=r.y+r.h;}return{phone,rects,panel:null,moreMenu:true,bottom};}
 }else{
  let x=x0,rowY=y;
  for(const h of handles){const w=handleWidth(h);if(x>x0&&x+w>x0+maxW){x=x0;rowY+=DOCK.handleH+DOCK.gap;}
   rects.push({id:h.id,rect:{x,y:rowY,w,h:DOCK.handleH}});x+=w+DOCK.gap;}
  bottom=rowY+DOCK.handleH;y=bottom+DOCK.gap;
 }
 let panel:Rect|null=null;
 if(open){const avail=viewport.h-reserve-y;panel={x:x0,y,w:maxW,h:Math.max(DOCK.panelMinH,Math.min(520,avail))};bottom=panel.y+panel.h;}
 return{phone,rects,panel,moreMenu:false,bottom};
}
export const overlaps=(a:Rect,b:Rect)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
/** Every pair of rects in a layout that overlaps (empty when the layout is clean). */
export function overlapsIn(l:DockLayout,obstacles:{id:string;rect:Rect}[]=[]):string[]{
 const all=[...l.rects,...(l.panel?[{id:'panel',rect:l.panel}]:[]),...obstacles],bad:string[]=[];
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)if(overlaps(all[i].rect,all[j].rect))bad.push(`${all[i].id} x ${all[j].id}`);
 return bad;
}
