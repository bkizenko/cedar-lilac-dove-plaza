// Picture of building models through the game's own layer and shader, in a headless browser on this machine.
// node scripts/diagnostics/building-stage.mjs <plan.json> <out.jpg>   (plan as in building-sheet.mjs, plus pitch, yaw, dist, at, tier, night, snow)
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {rolldown} from 'rolldown';import {chromium} from 'playwright-core';
const root=fileURLToPath(new URL('../../',import.meta.url)),plan=readFileSync(process.argv[2],'utf8'),out=process.argv[3],dir=mkdtempSync(join(tmpdir(),'stage-'));
const b=await rolldown({input:join(root,'scripts/diagnostics/building-stage.ts'),resolve:{alias:{'@':join(root,'src')}},platform:'browser',logLevel:'silent'});await b.write({file:join(dir,'s.js'),format:'iife'});await b.close();
writeFileSync(join(dir,'i.html'),`<script>window.PLAN=${plan}</script><body></body><script src="s.js"></script>`);
const p=JSON.parse(plan),br=await chromium.launch({executablePath:process.env.CHROME??'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files','--disable-background-networking','--no-first-run']});
try{const page=await br.newPage({viewport:{width:p.w??1600,height:p.h??1000}});page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,1800));});page.on('pageerror',e=>console.log('ERR',e.message));
 await page.goto('file://'+join(dir,'i.html'),{waitUntil:'commit',timeout:180000});await page.waitForFunction(()=>window.DONE,null,{timeout:180000});console.log(JSON.stringify(await page.evaluate(()=>window.DONE)));await page.screenshot({path:out,type:'jpeg',quality:88});}
finally{await br.close();rmSync(dir,{recursive:true,force:true});}
