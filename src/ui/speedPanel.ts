import type {Engine} from '../game/engine';
import type {RuntimeStage} from '../game/runtimeProfile';
/** A hidden panel that says how fast the game runs here and what costs the most: F8 (fn and F8 on a Mac), or ?fps=1 in the address. "Copy" puts the last half minute on the clipboard as text. It holds no names, no save
 * and nothing about the player; nothing is sent anywhere. It costs nothing while it is closed. */
export const SPEED_PANEL_RULES=Object.freeze({/** seconds kept */keep:30,/** a picture later than this is a hitch */hitchMs:50,hitches:6});
type Second={at:number;pictures:number;gaps:number[];world:number;work:number;outside:number;gpu:number;gpuPictures:number;stages:Partial<Record<RuntimeStage,number>>;steps:number};
const NAMES:Record<RuntimeStage,string>={simulation:'World steps',scene:'People, buildings, trees',draw:'Sending the drawing',interface:'Panels',save:'Saving',map:'Small map'};
const n=(x:number,d=1)=>Number.isFinite(x)?x.toFixed(d):'?';
export class SpeedPanel{
 private box:HTMLElement;private text:HTMLElement;private seconds:Second[]=[];private now!:Second;private hitches:{ms:number;what:string}[]=[];private frame:Partial<Record<RuntimeStage,number>>={};private worldAt=0;private stepsAt=0;private shaders=0;private shadersAt=0;
 private timer:{ext:{TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number};waiting:WebGLQuery[]}|null=null;private undo:(()=>void)[]=[];private e:Engine;private of:unknown=null;
 constructor(e:Engine){
  this.e=e;const box=this.box=document.createElement('div');box.setAttribute('role','region');box.setAttribute('aria-label','How fast the game runs');
  box.style.cssText='position:fixed;right:12px;top:148px;z-index:9999;width:270px;padding:10px 12px;background:#16120eee;color:#efe6d4;font:12px/1.45 ui-monospace,Menlo,monospace;border:1px solid #6b5a41;border-radius:8px;white-space:pre-wrap;user-select:text';
  this.text=document.createElement('div');const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;margin-top:8px';
  const button=(label:string,run:(b:HTMLButtonElement)=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:32px;padding:0 12px;background:#3a2f22;color:inherit;border:1px solid #6b5a41;border-radius:6px;cursor:pointer;font:inherit';b.onclick=ev=>{ev.stopPropagation();run(b);};row.append(b);return b;};
  button('Copy',b=>void this.copy(b));button('Start again',()=>this.clear());button('Close',()=>this.close());
  for(const kind of ['pointerdown','pointerup','click','wheel'])box.addEventListener(kind,ev=>ev.stopPropagation());
  box.append(this.text,row);document.body.append(box);this.clear();this.watchChip();
  e.profile.watcher=(what,ms)=>this.note(what,ms);const tick=setInterval(()=>this.second(),1000);this.undo.push(()=>clearInterval(tick),()=>{e.profile.watcher=undefined;});
 }
 private fresh():Second{return{at:performance.now(),pictures:0,gaps:[],world:0,work:0,outside:0,gpu:0,gpuPictures:0,stages:{},steps:0};}
 private clear(){this.of=this.e.game;this.seconds=[];this.hitches=[];this.frame={};this.now=this.fresh();this.worldAt=this.e.game.state.time;this.shadersAt=this.shaders=this.e.view.renderer.info.programs?.length??0;this.text.textContent='Measuring …';}
 private note(what:RuntimeStage|'frame',ms:number){
  if(what!=='frame'){this.now.stages[what]=(this.now.stages[what]??0)+ms;this.frame[what]=(this.frame[what]??0)+ms;return;}
  // A new picture begins; `ms` is the time since the last one, and `frame` holds what that one did.
  if(!(ms>0)||document.hidden){this.frame={};return;}const work=this.e.view.frameWorkMs??0;this.now.pictures++;this.now.gaps.push(ms);this.now.work+=work;this.now.outside+=Math.max(0,ms-work);
  if(ms>SPEED_PANEL_RULES.hitchMs){const top=Object.entries(this.frame).sort((a,b)=>b[1]-a[1])[0],made=(this.e.view.renderer.info.programs?.length??0)-this.shaders,own=top&&top[1]>ms*.3?`${NAMES[top[0] as RuntimeStage]} ${n(top[1],0)} ms`:`the browser or the graphics chip, our own work ${n(work,0)} ms`;
   this.hitches.push({ms,what:own+(made>0?`, ${made} new shaders`:'')});this.hitches.sort((a,b)=>b.ms-a.ms);this.hitches.length=Math.min(this.hitches.length,SPEED_PANEL_RULES.hitches);}
  this.shaders=this.e.view.renderer.info.programs?.length??0;this.frame={};
 }
 /** What the graphics chip itself needs, where the browser tells. */
 private watchChip(){
  const view=this.e.view,gl=view.renderer.getContext() as WebGL2RenderingContext,ext=gl.getExtension?.('EXT_disjoint_timer_query_webgl2') as {TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number}|null;if(!ext||!gl.createQuery)return;
  const t=this.timer={ext,waiting:[] as WebGLQuery[]},own=Object.prototype.hasOwnProperty.call(view,'render'),draw=view.render;
  view.render=(...a:Parameters<typeof draw>)=>{const q=t.waiting.length<8?gl.createQuery():null;if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);try{draw.apply(view,a);}finally{if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);t.waiting.push(q);}}
   while(t.waiting.length&&gl.getQueryParameter(t.waiting[0],gl.QUERY_RESULT_AVAILABLE)){const done=t.waiting.shift()!;if(!gl.getParameter(ext.GPU_DISJOINT_EXT)){this.now.gpu+=(gl.getQueryParameter(done,gl.QUERY_RESULT) as number)/1e6;this.now.gpuPictures++;}gl.deleteQuery(done);}};
  this.undo.push(()=>{if(own)view.render=draw;else delete (view as {render?:unknown}).render;for(const q of t.waiting)gl.deleteQuery(q);});
 }
 private second(){
  if(document.hidden){this.now=this.fresh();return;}if(this.of!==this.e.game){this.clear();return;}const g=this.e.game,s=this.now;s.world=Math.max(0,g.state.time-this.worldAt);this.worldAt=g.state.time;const wall=(performance.now()-s.at)/1000;s.pictures/=wall;s.world/=wall;s.at=wall;
  this.seconds.push(s);if(this.seconds.length>SPEED_PANEL_RULES.keep)this.seconds.shift();this.now=this.fresh();this.text.textContent=this.report(false);
 }
 private report(whole:boolean):string{
  const S=this.seconds,g=this.e.game,v=this.e.view,sum=(f:(s:Second)=>number)=>S.reduce((a,s)=>a+f(s),0),wall=sum(s=>s.at)||1,gaps=S.flatMap(s=>s.gaps).sort((a,b)=>a-b),q=(f:number)=>gaps[Math.min(gaps.length-1,Math.floor(gaps.length*f))]??0,pictures=gaps.length||1,gpu=sum(s=>s.gpuPictures);
  const stages=(Object.keys(NAMES) as RuntimeStage[]).map(k=>[k,sum(s=>s.stages[k]??0)/pictures] as const).filter(x=>x[1]>.04).sort((a,b)=>b[1]-a[1]),r=v.renderReport(),a=this.e.awayReport,mine=g.state.units.filter(u=>u.team===0&&u.hp>0).length;
  const lines=[`${n(pictures/wall)} pictures a second`,`World ${g.state.paused?'paused':`${n(sum(s=>s.world*s.at)/wall)} of ${g.state.speed}x`}`,`Between pictures: usual ${n(q(.5),0)}, late ${n(q(.95),0)}, worst ${n(q(1),0)} ms`,'','For each picture, ms:',...stages.map(([k,x])=>`  ${n(x).padStart(5)}  ${NAMES[k]}`),`  ${n(sum(s=>s.work)/pictures).padStart(5)}  all our work on the page`,...(gpu?[`  ${n(sum(s=>s.gpu)/gpu).padStart(5)}  graphics chip`]:[]),
   ...(a?['',`World beside the page: ${a.failed?'came home, '+a.failed.slice(0,120):a.ready?`${n(a.stepMs)} ms a step`:'opening'}`]:[]),
   ...(this.hitches.length?['','Longest waits:',...this.hitches.map(h=>`  ${n(h.ms,0).padStart(5)} ms  ${h.what}`)]:[])];
  if(!whole)return [...lines.slice(0,3),...stages.slice(0,3).map(([k,x])=>`${n(x)} ms  ${NAMES[k]}`),...(gpu?[`${n(sum(s=>s.gpu)/gpu)} ms  Graphics chip`]:[])].join('\n');
  const gl=v.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info'),chip=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):'unknown',stamp=(document.querySelector('meta[name="hearthwild-build"]') as HTMLMetaElement|null)?.content;
  return [`Hearthwild speed, ${g.fieldOnly?'battle page':'village'}, ${n(wall,0)} s`,...lines,'',`People ${g.state.units.length} (mine ${mine}), buildings ${g.state.buildings.length}, map ${g.world.size} m`,`Graphics ${v.quality}, sharpness ${n(r.renderScale,2)}, ${v.renderer.domElement.width}x${v.renderer.domElement.height}, window ${innerWidth}x${innerHeight} at ${devicePixelRatio}`,`Drawings ${r.calls}, triangles ${r.triangles}, shaders ${this.shaders} (${this.shaders-this.shadersAt} new)`,`Pacing: step ${n(this.e.paceReport.step)} ms, rest ${n(this.e.paceReport.rest)} ms, panels ${n(this.e.paceReport.panels)} ms, a step covers ${n(this.e.paceReport.length*1000,0)} ms`,`Chip: ${chip}`,`Browser: ${navigator.userAgent.replace(/^Mozilla\/5\.0 /,'')}`,...(stamp?[`Build ${stamp}`]:[]),'',`Each second: ${S.map(s=>Math.round(s.pictures)).join(' ')}`].join('\n');
 }
 private async copy(b:HTMLButtonElement){
  const text=this.report(true);let ok=false;try{await navigator.clipboard.writeText(text);ok=true;}catch{const t=document.createElement('textarea');t.value=text;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();try{ok=document.execCommand('copy');}catch{/* shown below */}t.remove();}
  if(ok){b.textContent='Copied';setTimeout(()=>{b.textContent='Copy';},1500);}else this.text.textContent=text;
 }
 close(){for(const f of this.undo)f();this.undo=[];this.box.remove();if(open?.panel===this)open=null;}
}
let open:{panel:SpeedPanel}|null=null;
export function toggleSpeedPanel(e:Engine){if(open)open.panel.close();else open={panel:new SpeedPanel(e)};}
export function openSpeedPanel(e:Engine){open?.panel.close();open={panel:new SpeedPanel(e)};}
export function closeSpeedPanel(){open?.panel.close();}
