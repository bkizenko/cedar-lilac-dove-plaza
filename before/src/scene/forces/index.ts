/** F8: the forces scene (claude/DESIGN-forces-layer.md, F7 visuals section). One object the world view creates only when state.forces exists:
 *  stress states on buildings, ghost overlays, the route-grade overlay, the stress map and sound cues. Everything is opt-in:
 *  `sync` draws nothing and plays nothing when the game has no state.forces. Total draw calls (all layers): at most 5 stress meshes,
 *  5 ghost meshes, 1 route mesh, 1 stress-map mesh. No save fields. */
import * as THREE from "three";
import type {Game} from "../../game/sim";
import {forcesEnabled} from "../../game/forces/index";
import {StressLayer} from "./stressLayer";
import {GhostOverlayLayer} from "./ghostLayer";
import {RouteGradeLayer,StressMapLayer} from "./overlayLayers";
import {newCueMemory,nextCues,CUE_SFX,type CueMemory} from "./forcesCues";
import type {GhostInput} from "./forcesVisuals";
export type SceneSfx=(kind:'creak'|'thunder'|'clash',x:number,z:number,id:number)=>void;
export type ForcesOverlayKind='stress'|'routes';
export class ForcesScene{
 private stress:StressLayer;private ghost:GhostOverlayLayer;private routes:RouteGradeLayer;private map:StressMapLayer;
 private overlay={stress:false,routes:false};private cues:CueMemory=newCueMemory();private lastCue=-1e9;private lastState:object|null=null;
 private sfx:SceneSfx|null;
 constructor(scene:THREE.Scene,sfx:SceneSfx|null=null){this.sfx=sfx;this.stress=new StressLayer(scene);this.ghost=new GhostOverlayLayer(scene);this.routes=new RouteGradeLayer(scene);this.map=new StressMapLayer(scene);}
 /** Once per frame. `listener` is where the camera looks (gale cues play there). */
 sync(g:Game,listener:{x:number;z:number},nowMs:number=performance.now()){
  if(!forcesEnabled(g.state)){this.hideAll();return;}
  if(this.lastState!==g.state){this.lastState=g.state;this.cues=newCueMemory();} // a new game or a loaded save: record silently
  this.stress.sync(g,nowMs);this.routes.sync(g,this.overlay.routes,nowMs);this.map.sync(g,this.overlay.stress,nowMs);
  if(this.sfx&&nowMs-this.lastCue>=500&&!g.state.paused){this.lastCue=nowMs;for(const c of nextCues(this.cues,g,listener))for(const k of CUE_SFX[c.kind])this.sfx(k,c.x,c.z,c.id);}
 }
 /** The placement ghost's overlays (null clears). Safe to call every pointer move: the plan is cached by placement. */
 setGhost(g:Game,input:GhostInput|null){if(!input||!forcesEnabled(g.state)){this.ghost.clear();return null;}return this.ghost.set(g,input);}
 setOverlay(kind:ForcesOverlayKind,on:boolean){this.overlay[kind]=on;}
 overlays(){return{...this.overlay};}
 private hideAll(){this.stress.clear();this.ghost.clear();this.routes.clear();this.map.clear();}
 stats(){return{...this.stress.stats(),ghostDrawCalls:this.ghost.drawCalls(),routes:this.routes.count(),pins:this.map.count()};}
 dispose(){this.stress.dispose();this.ghost.dispose();this.routes.dispose();this.map.dispose();}
}
export * from "./forcesVisuals";
