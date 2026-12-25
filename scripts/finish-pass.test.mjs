import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {gradeBody} from '../src/scene/finishPass.ts';
import {PAINTER_GRADE_SHADER} from '../src/scene/painterAtmosphere.ts';
test('the joined pass takes its grade from the one shader that defines it',()=>{const b=gradeBody();assert.ok(PAINTER_GRADE_SHADER.fragmentShader.includes(b)&&/uSat/.test(b)&&/uVignette/.test(b)&&!/texture2D/.test(b));});
const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
test('one finishing pass draws the same picture as the four it replaces',{skip:chrome?false:'no Chrome here'},async()=>{
 const file=join(mkdtempSync(join(tmpdir(),'finish-')),'page.js');execFileSync('node_modules/.bin/rolldown',['scripts/pages/finish-pass.ts','--format','iife','--file',file],{stdio:'pipe'});
 const {chromium}=await import('playwright'),browser=await chromium.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']});
 try{const page=await browser.newPage();await page.setContent('<body></body>');await page.addScriptTag({content:readFileSync(file,'utf8')});
  for(const tone of [7,6]){const r=await page.evaluate(t=>window.compare(320,180,t,1),tone);assert.equal(r.error,0);assert.ok(r.light>20,'something was drawn');assert.ok(r.most<=3&&r.mean<.5,JSON.stringify(r));}
 }finally{await browser.close();}
});
