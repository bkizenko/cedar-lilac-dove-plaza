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
import {answer,propose,facts,answerEnvoy} from '../../src/game/deals/index';
import {visitorAI,acceptVisitorTrade} from '../../src/game/visitors';
import {declareSocietyHostility,societyRelation} from '../../src/game/societyRelations';
import {yearSecondsOf} from '../../src/game/calendarPacing';
const result=[],talks=[];
for(const [from,to] of [[0,1],[1,0],[1,2]])for(const kind of ['peace','truce']){
 const g=fixture(from,to);
 declareSocietyHostility(g,from,to);
 const r=propose(g,{from,to,give:[{kind}],get:[]});
 const u=g.state.units.find(p=>p.id===r.id);
 let signed=false,consent=false,years=0;
 for(let step=0;step<2400&&u?.envoy;step++){
  g.navBudget=10;g.state.time+=.1;g.workerAI(u,.1);
  if(to===0&&!consent&&u.envoy?.talk>=20&&g.isFoe(from,to))consent=answerEnvoy(g,u.id,true);
  if(!signed&&!g.isFoe(from,to)){
   signed=u.x>45&&u.envoy?.reply==='accepted';
   years=(societyRelation(g,from,to).peaceUntil-g.state.time)/yearSecondsOf(g.state);
  }
 }
 talks.push({from,to,kind,signed,consent,years,home:u?.x<26&&!u.envoy});
}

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
document.querySelector('pre').textContent=JSON.stringify({result,talks},null,2);`);
await build({configFile:false,logLevel:'error',build:{outDir:resolve(dir,'isolated-build'),rollupOptions:{input:resolve(dir,'table.js'),output:{entryFileNames:'table.js',codeSplitting:false}}}});
const server=createServer((req,res)=>{
 if(req.url==='/table.js'){res.setHeader('content-type','text/javascript');res.end(readFileSync(dir+'isolated-build/table.js'));return;}
 res.setHeader('content-type','text/html');res.end('<h1>Hearthwild · Trade and treaty journeys</h1><pre></pre><script type="module" src="/table.js"></script>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let b;
try{
b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
const page=await b.newPage();page.on('pageerror',e=>console.error(e.message));
await page.goto('http://127.0.0.1:'+server.address().port+'/');
const {result:list,talks}=JSON.parse(await page.locator('pre').textContent());console.log(list,talks);
assert.equal(talks.length,6);
for(const row of talks){
 assert.ok(row.signed&&row.home&&row.consent===(row.to===0));
 assert.ok(Math.abs(row.years-(row.kind==='peace'?1:.5))<1e-8);
}
assert.equal(list.length,3);for(const row of list){assert.ok(row.local&&row.returned&&row.received===6&&row.food===122&&row.report.length===1);}
}finally{await b?.close();server.close();}
}finally{rmSync(dir,{recursive:true,force:true});}
