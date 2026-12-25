import * as THREE from 'three';
/** A look that was never drawn before (the first kiln, the first ship, the first fire) needs its shader built by the graphics chip. Asked to draw it at once, the browser stops the whole game until the shader is done.
 * Here such a thing is left out of the picture for the moment its shader takes to build beside the game, and drawn as soon as it is there. Things already on the screen are never taken away. */
export const WARMTH_RULES={/** After this many pictures it is drawn, ready or not. */longestWaitPictures:90,/** New looks started in one picture; the rest follow in the next. */startsPerPicture:6};
interface Program{isReady():boolean}
type Direct=(camera:THREE.Camera,scene:THREE.Scene|null,geometry:THREE.BufferGeometry,material:THREE.Material,object:THREE.Object3D,group:unknown)=>void;
type Inside=Omit<THREE.WebGLRenderer,'renderBufferDirect'|'properties'>&{renderBufferDirect:Direct;properties:{get(m:THREE.Material):{currentProgram?:Program}}};
export class ShaderWarmth{
 /** Has a picture been drawn yet? */get running(){return this.on;}
 private known=new WeakSet<THREE.Material>();
 private waiting=new Map<THREE.Material,{object:THREE.Object3D;since:number;started:boolean}>();
 private picture=0;private on=false;private draw:Direct;private own:Direct;private r:Inside;
 /** Only the world itself waits; the passes that finish the picture, and small pictures of other scenes, are always drawn. */
 constructor(renderer:THREE.WebGLRenderer,world:THREE.Scene){
  this.r=renderer as unknown as Inside;this.draw=this.r.renderBufferDirect;
  this.own=(camera,scene,geometry,material,object,group)=>{if(scene!==world||this.mayDraw(material,object))this.draw.call(this.r,camera,scene,geometry,material,object,group);};
  this.r.renderBufferDirect=this.own;
 }
 /** Looks whose shader is being built now. */
 get pending(){return this.waiting.size;}
 private mayDraw(material:THREE.Material,object:THREE.Object3D):boolean{
  if(this.known.has(material))return true;
  if(!this.on){this.known.add(material);return true;}
  const w=this.waiting.get(material);
  if(!w){this.waiting.set(material,{object,since:this.picture,started:false});return false;}
  w.object=object;
  if(this.picture-w.since<WARMTH_RULES.longestWaitPictures&&!(w.started&&(this.r.properties.get(material) as {currentProgram?:{isReady():boolean}}).currentProgram?.isReady()))return false;
  this.waiting.delete(material);this.known.add(material);return true;
 }
 /** Around the drawing of the scene. The first picture is drawn whole, as it always was. */
 begin(){this.picture++;}
 /** After the picture: start the shaders it asked for, for the target the scene is drawn into (display colours are part of the shader when it is drawn straight to the screen). */
 end(scene:THREE.Scene,camera:THREE.Camera,target:THREE.WebGLRenderTarget|null){
  this.on=true;if(!this.waiting.size)return;let left=WARMTH_RULES.startsPerPicture;const before=this.r.getRenderTarget();
  try{for(const [material,w] of this.waiting){
   if(w.started){if(this.picture-w.since>WARMTH_RULES.longestWaitPictures*4)this.waiting.delete(material);continue;}
   if(left--<=0)break;this.r.setRenderTarget(target);this.compileOne(w.object,camera,scene);w.started=true;
  }}finally{this.r.setRenderTarget(before);}
 }
 private plan:{todo:THREE.Object3D[];built:Program[];target:THREE.WebGLRenderTarget|null;since:number}|null=null;
 /** Before the whole world is drawn in another way (straight to the screen, or through the finishing pass) every shader is needed anew. They are built while the old way goes on; `prepared` says when to change over. */
 prepare(scene:THREE.Scene,target:THREE.WebGLRenderTarget|null){
  const seen=new Set<string>(),todo:THREE.Object3D[]=[];
  scene.traverseVisible(o=>{const m=(o as THREE.Mesh).material;if(!m||!(o as THREE.Mesh).geometry)return;const key=(Array.isArray(m)?m:[m]).map(x=>x.uuid).join()+((o as THREE.InstancedMesh).isInstancedMesh?'i':'')+((o as THREE.SkinnedMesh).isSkinnedMesh?'s':'')+(o.receiveShadow?'r':'');if(!seen.has(key)){seen.add(key);todo.push(o);}});
  this.plan={todo,built:[],target,since:this.picture};
 }
 /** Once a picture: a few more shaders are started. True when they are all there, or have taken too long. */
 prepared(scene:THREE.Scene,camera:THREE.Camera):boolean{
  const p=this.plan;if(!p)return true;const before=this.r.getRenderTarget();
  try{if(p.todo.length)this.r.setRenderTarget(p.target);for(let left=WARMTH_RULES.startsPerPicture;left>0&&p.todo.length;left--){const o=p.todo.pop()!;for(const m of this.compileOne(o,camera,scene)){const x=this.r.properties.get(m).currentProgram;if(x)p.built.push(x);}}}
  finally{this.r.setRenderTarget(before);}
  if(p.todo.length)return false;
  if(this.picture-p.since<WARMTH_RULES.longestWaitPictures*2&&!p.built.every(x=>x.isReady()))return false;
  p.target?.dispose();this.plan=null;return true;
 }
 /** three.js prepares a thing and everything under it; here only the thing itself is wanted. */
 private compileOne(o:THREE.Object3D,camera:THREE.Camera,scene:THREE.Scene):Iterable<THREE.Material>{const under=o.children;o.children=[];try{return this.r.compile(o,camera,scene);}finally{o.children=under;}}
 /** The next picture is drawn whole again: after the drawing surface was lost. */
 whole(){this.on=false;this.waiting.clear();this.plan=null;}
 /** The way of drawing changed: looks still being built are started again for the new way. */
 again(){for(const w of this.waiting.values())w.started=false;}
 dispose(){this.waiting.clear();this.plan=null;if(this.r.renderBufferDirect===this.own)this.r.renderBufferDirect=this.draw;}
}
