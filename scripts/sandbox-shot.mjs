/** Pictures of the battle sandbox during a real fight, in a real browser. Serve a static build of local-play.html on 8171 first.
 *  node scripts/sandbox-shot.mjs <out dir> <name> <west type:count:formation> <east type:count:formation> <seconds,seconds,...> */
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const [dir,name,west,east,at='0,8,14,20']=process.argv.slice(2);mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage'],...(process.env.CHROME?{executablePath:process.env.CHROME}:{})});
const page=await browser.newPage({viewport:{width:1280,height:720}});page.on('pageerror',e=>console.log('page error',e.message.slice(0,200)));
await page.goto('http://127.0.0.1:8171/local-play.html?sandbox=battle',{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForFunction(()=>/Ready/.test(document.querySelector('[role=status]')?.textContent??''),null,{timeout:90000});
for(const [side,spec] of [['West',west],['East',east]]){const [type,count,formation]=spec.split(':');
 await page.getByLabel(side+' weapon').selectOption(type);await page.getByLabel(side+' fighters').selectOption(count);if(+count>=4)await page.getByLabel(side+' formation').selectOption(formation);}
await page.waitForFunction(()=>/Ready/.test(document.querySelector('[role=status]')?.textContent??''));
const clock=()=>page.evaluate(()=>[parseFloat(document.querySelector('time').textContent),document.querySelector('.hw-arena-score').innerText.replace(/\n/g,' ')]);
for(const t of at.split(',').map(Number)){
 if(t>0){await page.getByRole('button',{name:/Start|Resume/}).click();await page.waitForFunction(t=>parseFloat(document.querySelector('time').textContent)>=t||/wins|draw|Draw/.test(document.querySelector('[role=status]').textContent),t,{timeout:120000,polling:30});const p=page.getByRole('button',{name:'Pause'});if(await p.count())await p.click();}
 await page.screenshot({path:`${dir}/${name}-${t}.png`});console.log(name,...await clock());
}
await browser.close();
