import {build} from 'vite';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
mkdirSync('.play',{recursive:true});
const dir=mkdtempSync('.play/goods-')+'/';
try{
writeFileSync(dir+'table.js',`
import {fixture,offer} from '../../scripts/helpers/deals-fixture.mjs';
import {answer,propose,facts} from '../../src/game/deals/index';
import {visitorAI,acceptVisitorTrade} from '../../src/game/visitors';
const result=[];
for(const [from,to] of [[0,1],[1,0],[1,2]]){
 const g=fixture(from,to);g.tribe(to).food=90;
 const d=offer(from,to),a=answer(g,to,d),r=propose(g,d);
 const u=g.state.units.find(p=>p.id===r.id);
 let local=false;
 for(let step=0;step<2400&&u?.visit;step++){
   g.navBudget=10;g.state.time+=.1;visitorAI(g,u,.1);
   if(u.visit?.phase==='waiting')acceptVisitorTrade(g,u.id,'wood');
   if(u.visit?.phase==='return'&&u.carryType==='wood'&&g.tribe(from).wood===0)local=true;
 }
 result.push({from,to,reply:a.kind,local,returned:!u?.visit,received:g.tribe(from).wood,food:g.tribe(to).food,report:facts(g,from,to).remembers});
}
document.querySelector('pre').textContent=JSON.stringify(result,null,2);`);
await build({configFile:false,logLevel:'error',build:{outDir:resolve(dir,'isolated-build'),rollupOptions:{input:resolve(dir,'table.js'),output:{entryFileNames:'table.js',codeSplitting:false}}}});
const server=createServer((req,res)=>{
 if(req.url==='/table.js'){res.setHeader('content-type','text/javascript');res.end(readFileSync(dir+'isolated-build/table.js'));return;}
 res.setHeader('content-type','text/html');res.end('<h1>Hearthwild · Trade journeys</h1><pre></pre><script type="module" src="/table.js"></script>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let b;
try{
b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
const page=await b.newPage();page.on('pageerror',e=>console.error(e.message));
await page.goto('http://127.0.0.1:'+server.address().port+'/');
const list=JSON.parse(await page.locator('pre').textContent());console.log(list);
assert.equal(list.length,3);for(const row of list){assert.ok(row.local&&row.returned&&row.received===6&&row.food===122&&row.report.length===1);}
}finally{await b?.close();server.close();}
}finally{rmSync(dir,{recursive:true,force:true});}
