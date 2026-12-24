/** Play the battle sandbox in a real browser: picks men, gives orders by mouse, takes pictures. Serve a static build of local-play.html on 8171 first.
 *  node scripts/sandbox-play.mjs <out dir> [ground] */
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const [dir,ground='flat']=process.argv.slice(2);mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],...(process.env.CHROME?{executablePath:process.env.CHROME}:{})});
const page=await browser.newPage({viewport:{width:1280,height:720}});page.on('pageerror',e=>console.log('page error',e.message.slice(0,300)));page.on('console',m=>m.type()==='error'&&console.log('console',m.text().slice(0,300)));
const t0=Date.now(),said=()=>page.evaluate(()=>document.querySelector('.hw-arena-score').innerText.replace(/\s+/g,' ')),shot=async n=>{await page.screenshot({path:`${dir}/${ground}-${n}.png`,timeout:90000});console.log(((Date.now()-t0)/1000).toFixed(0)+'s',n,await said());};
const ready=()=>page.waitForFunction(()=>/Ready/.test(document.querySelector('[role=status]')?.textContent??''),null,{timeout:120000,polling:200});
const at=async s=>page.waitForFunction(s=>parseFloat(document.querySelector('time').textContent)>=s||/wins|raw/.test(document.querySelector('[role=status]').textContent),s,{timeout:110000,polling:100});
await page.goto('http://127.0.0.1:8171/local-play.html?sandbox=battle',{waitUntil:'domcontentloaded',timeout:60000});await ready();
await page.getByLabel('West behind',{exact:true}).selectOption('archer');await ready();if(ground!=='flat'){await page.getByLabel('Ground').selectOption(ground);await ready();}
await shot('1-ready');
await page.getByRole('button',{name:'Start'}).click();await at(1);await page.getByRole('button',{name:'Pause'}).click();
await page.getByRole('button',{name:/Archer/}).click();await shot('2-archers-picked');
const box=await page.locator('canvas').first().boundingBox();await page.mouse.click(box.x+box.width*.3,box.y+box.height*.75);
await page.getByRole('button',{name:'All',exact:true}).click();await page.getByRole('button',{name:'Resume'}).click();await at(5);await page.getByRole('button',{name:'Pause'}).click();await shot('3-contact');
await page.getByRole('button',{name:'Mechanics'}).click();await page.getByRole('slider',{name:'Health'}).fill('2');await shot('4-mechanics');await page.getByRole('button',{name:'Mechanics'}).click();
await page.getByRole('button',{name:'Fall back'}).click();await page.getByRole('button',{name:'Resume'}).click();await at(9);await page.getByRole('button',{name:'Pause'}).click();await shot('5-fell-back');
await browser.close();
