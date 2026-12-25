// node scripts/diagnostics/people-sheet/sheet.mjs <cells.mjs> <out.jpg>: cells.mjs default-exports {cells, cols, w, h} (or an array of them, one picture each)
import {rolldown} from 'rolldown';import {chromium} from 'playwright-core';import {pathToFileURL} from 'node:url';import {resolve,dirname} from 'node:path';import {writeFileSync,mkdirSync} from 'node:fs';
const here=dirname(new URL(import.meta.url).pathname),[spec,out]=process.argv.slice(2),dir='/tmp/people-sheet';mkdirSync(dir,{recursive:true});
const b=await rolldown({input:resolve(here,process.env.PAGE??'page.ts'),platform:'browser',resolve:{alias:{'@':resolve(here,'../../../src')}},logLevel:'silent'});await b.write({file:dir+'/page.js',format:'esm'});
writeFileSync(dir+'/i.html','<!doctype html><body><script type="module" src="page.js"></script>');
const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const p=await br.newPage({viewport:{width:1600,height:1200}});p.on('pageerror',e=>console.log('ERR',e.message.slice(0,1500)));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,1800));});
await p.goto(pathToFileURL(dir+'/i.html').href);await p.waitForFunction(()=>window.ready,null,{timeout:60000});
const d=(await import(pathToFileURL(resolve(spec)).href)).default,list=Array.isArray(d)?d:[d];let i=0;
for(const s of list){const t=Date.now(),url=await p.evaluate(s=>{window.sheet(s.cells,s.cols,s.w,s.h);return document.querySelector('canvas').toDataURL('image/jpeg',.88);},s);const f=list.length>1?out.replace(/\.jpg$/,`-${++i}.jpg`):out;writeFileSync(f,Buffer.from(url.split(',')[1],'base64'));console.log(f,Date.now()-t+'ms');}
if(process.env.COUNTS)console.log(JSON.stringify(await p.evaluate(()=>window.counts())));
await br.close();
