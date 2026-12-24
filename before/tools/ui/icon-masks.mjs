// Draws every icon in assets/ui/icons.json as a 512 px mask. node tools/ui/icon-masks.mjs <outdir> [browser path]
import {chromium} from 'playwright';import {readFileSync,mkdirSync} from 'node:fs';
const [out,exe]=process.argv.slice(2);mkdirSync(out,{recursive:true});const I=JSON.parse(readFileSync('assets/ui/icons.json','utf8'));
const b=await chromium.launch({...(exe?{executablePath:exe}:{}),args:['--no-sandbox']});const p=await b.newPage({viewport:{width:512,height:512}});
for(const[k,d]of Object.entries(I)){await p.setContent(`<body style="margin:0;background:#000"><svg viewBox="-34 -34 580 580" width="512" height="512"><path d="${d}" fill="#fff"/></svg>`);await p.screenshot({path:`${out}/${k}.png`});}
await b.close();
