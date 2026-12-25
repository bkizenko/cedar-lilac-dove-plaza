import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {ShaderWarmth,WARMTH_RULES} from '../src/scene/shaderWarmth.ts';
const fake=()=>{const drawn=[],props=new Map(),r={renderBufferDirect:(c,s,g,m)=>drawn.push(m),properties:{get:m=>props.get(m)??props.set(m,{}).get(m)},getRenderTarget:()=>null,setRenderTarget(){},compile:o=>{r.properties.get(o.material).currentProgram={isReady:()=>o.ready};}};return{r,drawn};};
test('a new look waits for its shader, an old one never leaves the picture, and nothing waits for ever',()=>{
 const {r,drawn}=fake(),world={},w=new ShaderWarmth(r,world),thing=()=>{const o={material:{},ready:false};return o;},a=thing(),b=thing(),never=thing();
 const picture=(...things)=>{drawn.length=0;w.begin();for(const t of things)r.renderBufferDirect(null,world,null,t.material,t,null);w.end(world,null,null);return drawn.length;};
 assert.equal(picture(a),1);assert.equal(picture(a,b),1);assert.equal(picture(a,b),1);b.ready=true;assert.equal(picture(a,b),2);assert.equal(w.pending,0);
 let n=0;while(picture(a,b,never)<3)n++;assert.ok(n<=WARMTH_RULES.longestWaitPictures);
 const other=thing();r.renderBufferDirect(null,{},null,other.material,other,null);assert.equal(drawn.at(-1),other.material,'another scene is never held back');
 w.whole();const c=thing();assert.equal(picture(a,c),2,'whole again after the surface was lost');
});
const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
test('in a browser the game is not stopped for a new shader, and the picture ends the same',{skip:chrome?false:'no Chrome here'},async()=>{
 const file=join(mkdtempSync(join(tmpdir(),'warm-')),'page.js');execFileSync('node_modules/.bin/rolldown',['scripts/pages/shader-warmth.ts','--format','iife','--file',file],{stdio:'pipe'});
 const {chromium}=await import('playwright'),browser=await chromium.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']});
 try{const run=async warm=>{const page=await browser.newPage();await page.setContent('<body></body>');await page.addScriptTag({content:readFileSync(file,'utf8')});return page.evaluate(x=>window.run(x),warm);};
  const old=await run(false),now=await run(true);console.log('pass '+JSON.stringify({old,now}));
  assert.equal(now.error,0);assert.equal(now.kept,true);assert.ok(now.firstShown>=1);assert.equal(now.pending,0);assert.equal(now.waits,0);assert.equal(now.sum,old.sum);
  const change=async ahead=>{const page=await browser.newPage();await page.setContent('<body></body>');await page.addScriptTag({content:readFileSync(file,'utf8')});return page.evaluate(x=>window.change(x),ahead);},sudden=await change(false),ahead=await change(true);console.log('pass '+JSON.stringify({sudden,ahead}));
  assert.equal(ahead.error,0);assert.ok(sudden.atChange>=6);assert.equal(ahead.atChange,0,'every shader was there when the way of drawing changed');assert.equal(ahead.sum,sudden.sum);
 }finally{await browser.close();}
});
