import test from 'node:test';
import assert from 'node:assert/strict';
import {RuntimeProfile} from '../src/game/runtimeProfile.ts';
/** Just enough of a page to hold the panel. */
function page(){const made=[],el=()=>{const e={style:{},children:[],listeners:{},setAttribute(){},append(...x){this.children.push(...x);},addEventListener(k,f){this.listeners[k]=f;},remove(){this.gone=true;},textContent:''};made.push(e);return e;};
 const clip=[];Object.defineProperty(globalThis,'navigator',{configurable:true,value:{userAgent:'Mozilla/5.0 (Test)',clipboard:{writeText:async t=>{clip.push(t);}}}});
 Object.assign(globalThis,{document:{createElement:el,body:el(),hidden:false,querySelector:()=>null},innerWidth:1280,innerHeight:720,devicePixelRatio:2});return{made,clip};}
test('the hidden panel counts pictures, names the dearest work and the reason of a long wait, and leaves nothing behind',async()=>{
 const p=page(),real=globalThis.setInterval;let tick;globalThis.setInterval=f=>(tick=f,0);
 try{
  const {openSpeedPanel,closeSpeedPanel,toggleSpeedPanel}=await import('../src/ui/speedPanel.ts');let clock=0;const profile=new RuntimeProfile(()=>clock),render=()=>{};
  const engine={profile,awayReport:null,paceReport:{step:45,rest:9,panels:8,length:1/30},game:{state:{time:0,speed:16,paused:false,units:[{team:0,hp:1}],buildings:[]},world:{size:1040}},view:{render,frameWorkMs:12,quality:'med',renderReport:()=>({calls:700,triangles:1e6,renderScale:1}),renderer:{info:{programs:[1,2]},domElement:{width:1280,height:720},getContext:()=>({getExtension:()=>null})}}};
  openSpeedPanel(engine);const work=(what,ms)=>profile.measure(what,()=>{clock+=ms;});let at=0;const frame=ms=>{at+=ms;profile.frame(at);};
  frame(1);for(let i=0;i<50;i++){work('simulation',9);work('scene',3);frame(20);}work('interface',90);frame(120);engine.game.state.time=8;tick();
  const box=p.made.find(e=>e.children.length===2&&e.children[1].children.length===3),text=box.children[0].textContent;assert.match(text,/pictures a second/);assert.match(text,/World steps/);assert.ok(text.indexOf('World steps')<text.indexOf('People, buildings'));
  await box.children[1].children[0].onclick({stopPropagation(){}});await 0;assert.equal(p.clip.length,1);assert.match(p.clip[0],/120 ms {2}Panels 90 ms/);assert.match(p.clip[0],/Drawings 700/);assert.match(p.clip[0],/step 45\.0 ms/);console.log('pass '+JSON.stringify(p.clip[0]));
  toggleSpeedPanel(engine);assert.equal(box.gone,true);assert.equal(profile.watcher,undefined);assert.equal(engine.view.render,render);closeSpeedPanel();
 }finally{globalThis.setInterval=real;}
});
