import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import * as THREE from 'three';
import {skipDarkLamps} from '../src/scene/lampLight.ts';
test('only the lamps are skipped, and an unknown shader is left alone',()=>{const c=THREE.ShaderChunk.lights_fragment_begin,s=skipDarkLamps(c);assert.equal(s.split('if ( directLight.visible ) {').length,2);assert.ok(s.indexOf('if ( directLight.visible ) {')<s.indexOf('NUM_SPOT_LIGHTS'));assert.equal(skipDarkLamps('void main(){}'),'void main(){}');});
const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
test('a field by day and by lamplight looks the same',{skip:chrome?false:'no Chrome here'},async()=>{
 const file=join(mkdtempSync(join(tmpdir(),'lamp-')),'page.js');execFileSync('node_modules/.bin/rolldown',['scripts/pages/lamp-light.ts','--format','iife','--file',file],{stdio:'pipe'});
 const {chromium}=await import('playwright'),browser=await chromium.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']});
 try{const page=await browser.newPage();await page.setContent('<body></body>');await page.addScriptTag({content:readFileSync(file,'utf8')});
  const r=await page.evaluate(()=>window.compare(480,270,6));console.log('pass '+JSON.stringify(r));for(const x of r){assert.equal(x.error,0);assert.ok(x.light>40);assert.ok(x.most<=1,JSON.stringify(x));}
 }finally{await browser.close();}
});
