#!/usr/bin/env node
// Contact sheets of the game's buildings. usage: node tools/render-preview/revamp.mjs jobs.mjs outdir   (jobs.mjs: export default [{name, ...opts of revamp-entry.ts}])
import {createRequire} from 'node:module';import {execFileSync} from 'node:child_process';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),[jobsFile,out='out']=process.argv.slice(2);
const tools='/opt/npm-tools/node_modules/',esbuild=[root+'/node_modules/.bin/esbuild',tools+'.bin/esbuild'].find(f=>fs.existsSync(f)),js=path.join(os.tmpdir(),'revamp-'+process.pid+'.js');
execFileSync(esbuild,['tools/render-preview/revamp-entry.ts','--bundle','--format=esm','--outfile='+js,'--alias:@=./src','--log-level=error'],{cwd:root,stdio:'inherit'});
let pw;for(const b of [root+'/',tools])try{pw=createRequire(b+'x.js')('playwright');break;}catch{}
const code=fs.readFileSync(js),server=http.createServer((q,r)=>{r.writeHead(200,{'content-type':q.url==='/a.js'?'text/javascript':'text/html'});r.end(q.url==='/a.js'?code:'<canvas id=c></canvas><script type=module src=/a.js></script>');});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const exe='/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',browser=await pw.chromium.launch({...(fs.existsSync(exe)?{executablePath:exe}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update','--disable-sync','--disable-extensions','--disable-default-apps','--disable-features=OptimizationHints,MediaRouter','--gaia-url=http://127.0.0.1:9']});
fs.mkdirSync(out,{recursive:true});const only=process.argv[4];
try{for(const j of (await import(pathToFileURL(path.resolve(jobsFile)).href)).default){if(only&&!j.name.includes(only))continue;const page=await browser.newPage();page.on('console',m=>{if(['error','warning'].includes(m.type()))console.error('[page]',m.text().slice(0,1800));});page.on('pageerror',e=>console.error('[err]',e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.hwReady,null,{timeout:120000});page.setDefaultTimeout(300000);const t=Date.now(),res=await page.evaluate(o=>window.hwSheet(o),{width:1600,height:1000,fov:24,yaw:.5,pitch:.6,dist:90,...j});
 fs.writeFileSync(path.join(out,j.name+'.jpg'),Buffer.from(res.url.split(',')[1],'base64'));console.log(j.name,JSON.stringify(res.st),((Date.now()-t)/1000).toFixed(1)+'s');await page.close();}}finally{await browser.close();server.close();fs.rmSync(js,{force:true});}
