/** The HUD dock contract (docs/DESIGN-PRINCIPLES.md rules 11 to 14). Pure, no React, no DOM.
 *  Four fixed docks hold every always-visible control; nothing floats over the world:
 *    stores (top left)   : resources, society flag, the village command rail hanging under it
 *    clock  (top right)  : time, speed, sound, menu, Test lab (when switched on), with Alerts and News attached under it
 *    main   (bottom mid) : Build, Village, Ages, Council, Wonders, Realm (the eight panel handles), Tips, the tutorial chip
 *    map    (bottom right): Map, Journeys (Explorers + Expeditions), Trader, Home
 *  plus two reserved slots that belong to the main bar: the status line above it and the selection card to its left.
 *  docks.css uses the same numbers; scripts/hud-docks-layout.test.mjs keeps the two in step and asserts that no dock rectangles overlap. */
import type {Rect} from './handleDockModel';
export type {Rect};

/** The one scale for dock controls: two button heights, one icon size, one radius, one spacing unit. */
export const HUD={
 edge:12,gap:8,ctl:52,ctlS:44,icon:24,radius:12,pad:6,
 /** The rail hangs under the stores dock; panels and the selection card start right of it. */
 railW:64,railTop:92,panelLeft:88,
 stores:{h:60,flag:220,cell:118,cells:{wide:7,compact:3},more:52},
 clock:{timeH:60,/** pause, four speeds, minimise, three sound buttons and their minimise, menu */buttons:11,notesW:350,notesMin:96},
 main:{tiles:6,tileWide:88,statusH:44,
  /** At and above this width the tiles carry their words; under it they are icon tiles with a tooltip. */
  labelsFrom:1640,
  /** Under this width the bar may wrap to a second row. */
  oneRowFrom:1280},
 sel:{min:360,max:480,/** viewport width minus this is the selection column, clamped to min..max */shave:912},
 map:{w:300,wShort:240,shortBelow:800,strip:44,overlays:52,neighMax:72},
 /** Mid screens (761 to 1100) lift the map dock above the main bar; phones use a different, stacked layout. */
 desktopFrom:1101,
 /** The open panel column (Realm panels, the tutorial card): left of the centre, under the stores dock. */
 column:{top:164,w:380,split:.56},
} as const;

export type DockId='stores'|'clock'|'main'|'map';
export type DockDef={id:DockId;label:string;where:string;/** every control whose home is this dock */holds:readonly string[]};
/** Rule 13: a new feature adds a line to `holds` of an existing dock (or goes inside a panel); it never adds a dock. */
export const DOCKS:readonly DockDef[]=[
 {id:'stores',label:'Stores',where:'top left',holds:['Society flag','Winter food','Resources','More resources','Auto work','Workload','Mark trees','Recall','Defense horn','Walk','Explore']},
 {id:'clock',label:'Clock',where:'top right',holds:['Clock','Age','Pause','Speed','Sound','Test lab','Menu','Paused','Alerts','News']},
 {id:'main',label:'Actions',where:'bottom centre',holds:['Build','Village','Ages','Council','Wonders','Realm','Tips','Tutorial','Status line','Selected']},
 {id:'map',label:'Map',where:'bottom right',holds:['Map','Journeys','Trader','Home','Map layers','Neighbours']},
];

/** The panels behind the one Realm entry, in menu order. A panel that is not listed lands in Notices. */
export type RealmGroup='realm'|'affairs'|'war'|'notices';
export const REALM_GROUPS:readonly {id:RealmGroup;label:string;panels:readonly string[]}[]=[
 {id:'realm',label:'Realm',panels:['realm','halls','peoples','legacy']},
 {id:'affairs',label:'Abroad',panels:['quests','neighbours']},
 {id:'war',label:'War',panels:['forces','siege']},
 {id:'notices',label:'Notices',panels:['party','year','recap']},
];
export const realmGroupOf=(panel:string):RealmGroup=>REALM_GROUPS.find(g=>g.panels.includes(panel))?.id??'notices';

export type HudState={/** minimap shown (false: the map dock is only its strip) */minimap?:boolean;/** tutorial minimised to its chip in the main bar */tutorialChip?:boolean;
 /** the selection card is up */selection?:boolean;/** Test lab switched on in the menu */testLab?:boolean;/** neighbour rows under the minimap */neighbours?:boolean;
 /** the Journeys tab is open in the map dock (it takes the minimap's place) */journeys?:boolean;/** a Realm panel or the tutorial card is open in the left column */column?:boolean};
export type HudRect={id:string;dock:DockId;rect:Rect};

export const selWidth=(vw:number)=>Math.max(HUD.sel.min,Math.min(HUD.sel.max,vw-HUD.sel.shave));
export const mapWidth=(vh:number)=>vh<HUD.map.shortBelow?HUD.map.wShort:HUD.map.w;
/** Height of the map dock: its tab strip, and under it either the minimap card or the Journeys panel (same budget). */
export function mapDockHeight(vh:number,s:HudState={}):number{
 const body=s.minimap===false&&!s.journeys?0:HUD.gap+mapWidth(vh)+HUD.map.overlays+HUD.gap+(s.neighbours||s.journeys?HUD.gap+HUD.map.neighMax:0);
 return HUD.map.strip+body;
}
/** The tallest the map dock can be at this height; Alerts and News stop above it. */
export const mapDockReserve=(vh:number)=>HUD.edge+mapDockHeight(vh,{minimap:true,neighbours:true})+HUD.gap;
/** Width of the main bar. Six tiles, then the small controls: Tips, the tutorial chip when shown, minimise. */
export function mainBarWidth(vw:number,s:HudState={}):number{
 const tile=vw>=HUD.main.labelsFrom?HUD.main.tileWide:HUD.ctl,small=2+(s.tutorialChip?1:0),n=HUD.main.tiles+small;
 return HUD.main.tiles*tile+small*HUD.ctlS+(n-1)*(HUD.gap/2)+2*HUD.pad;
}
const clockWidth=(s:HudState)=>(HUD.clock.buttons+(s.testLab?1:0))*HUD.ctl+(HUD.clock.buttons-1+(s.testLab?1:0))*HUD.pad+2*HUD.pad;

/** Every dock rectangle at a desktop viewport (1101 px and wider). Each id is `<dock>` or `<dock>.<part>`. */
export function hudDockRects(v:{w:number;h:number},s:HudState={}):HudRect[]{
 const out:HudRect[]=[],E=HUD.edge,G=HUD.gap;
 const add=(id:string,dock:DockId,x:number,y:number,w:number,h:number)=>out.push({id,dock,rect:{x,y,w,h}});
 // clock (top right) with Alerts and News attached
 const cw=clockWidth(s),ch=HUD.clock.timeH+G+HUD.ctl+2*HUD.pad,cx=v.w-E-cw;
 add('clock','clock',cx,E,cw,ch);
 const reserve=mapDockReserve(v.h),notesTop=E+ch+G,notesH=Math.max(HUD.clock.notesMin,v.h-notesTop-reserve);
 add('clock.notes','clock',v.w-E-HUD.clock.notesW,notesTop,HUD.clock.notesW,notesH);
 // stores (top left): the bar shrinks (cells scroll, a More popover holds the rest) instead of running under the clock
 const cells=v.w>1500?HUD.stores.cells.wide:HUD.stores.cells.compact,wantStores=HUD.ctl+HUD.stores.flag+cells*HUD.stores.cell+(v.w>1500?0:HUD.stores.more)+3*G;
 add('stores','stores',E,E,Math.min(wantStores,cx-G-E-G),HUD.stores.h);
 const railH=8*HUD.ctl+7*HUD.pad+2*HUD.pad;
 add('stores.rail','stores',E,HUD.railTop,HUD.railW,Math.min(railH,v.h-HUD.railTop-E));
 // map (bottom right)
 const mw=mapWidth(v.h),mh=mapDockHeight(v.h,{minimap:s.minimap!==false,neighbours:s.neighbours,journeys:s.journeys});
 add('map','map',v.w-E-mw,v.h-E-mh,mw,mh);
 // main (bottom centre): the bar and the status line share the column between the selection card and the map dock
 const sw=selWidth(v.w),colX=HUD.panelLeft+sw+E,colW=v.w-E-mw-E-colX,bw=mainBarWidth(v.w,s);
 const rows=bw>colW?2:1,barW=Math.min(bw,colW),barH=rows*HUD.ctl+(rows-1)*(G/2)+2*HUD.pad,barX=colX+(colW-barW)/2,barY=v.h-E-barH;
 add('main','main',barX,barY,barW,barH);
 add('main.status','main',barX,barY-G-HUD.main.statusH,barW,HUD.main.statusH);
 const colTop=HUD.column.top,splitY=Math.round(v.h*HUD.column.split);
 if(s.selection){const top=s.column?splitY+E:HUD.railTop;add('main.selection','main',HUD.panelLeft,top,sw,v.h-E-top);}
 if(s.column)add('main.column','main',HUD.panelLeft,colTop,HUD.column.w,Math.max(160,(s.selection?splitY:v.h-E-barH-G-HUD.main.statusH-G)-colTop));
 return out;
}
export const rectsOverlap=(a:Rect,b:Rect)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
/** Every pair of dock rectangles that overlap, and any that leave the viewport (empty when the layout is clean). */
export function hudOverlaps(v:{w:number;h:number},s:HudState={}):string[]{
 const r=hudDockRects(v,s),bad:string[]=[];
 for(const a of r)if(a.rect.x<0||a.rect.y<0||a.rect.x+a.rect.w>v.w||a.rect.y+a.rect.h>v.h||a.rect.w<=0||a.rect.h<=0)bad.push(`${a.id} leaves the screen`);
 for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++)if(rectsOverlap(r[i].rect,r[j].rect))bad.push(`${r[i].id} x ${r[j].id}`);
 return bad;
}
