// Build exactly one browser client. Publish an immutable release on the existing
// play server; public deployments still use the original TanStack/Nitro build.
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,existsSync,renameSync,symlinkSync,realpathSync} from 'node:fs';
import {resolve,join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {retainReleaseAssets} from './retain-release-assets.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const folder=join(root,'.play'),current=join(folder,'current');
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const release=join(folder,'releases',stamp),staticDir=join(release,'static');
const fn=join(release,'functions','__server.func');
const started=Date.now();
mkdirSync(fn,{recursive:true});
function run(args,env={}){
 const r=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit',env:{...process.env,...env}});
 if(r.status!==0)throw Error('Command failed: '+args.join(' '));
}
run(['scripts/with-app-env.mjs',join(root,'node_modules/.bin/vite'),'build','--config','vite.local.config.mjs'],{HW_LOCAL_STATIC:staticDir,HW_LOCAL_RELEASE:stamp});
const html=readFileSync(join(staticDir,'local-play.html'),'utf8');
if(!/<script\b[^>]*type="module"[^>]*src="\/assets\//.test(html))throw Error('Missing built client entry');
renameSync(join(staticDir,'local-play.html'),join(staticDir,'index.html'));
// Reuse the real bundle evaluation gate, using HTML module script entry points.
run(['scripts/bundle-smoke.mjs',release]);
const adapter=`import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../../static/index.html',import.meta.url),'utf8');
let reports=[];
export default {async fetch(request){
 const url=new URL(request.url);
 if(url.pathname==='/__hearthwild_live_report'){
  const host=request.headers.get('host')||url.host;
  if(!['127.0.0.1','localhost'].includes(url.hostname)||!/^((127[.]0[.]0[.]1)|localhost)(:[0-9]+)?$/.test(host))return new Response('Local only',{status:404});
  if(request.method==='GET')return Response.json(reports,{headers:{'cache-control':'no-store'}});
  if(request.method==='POST'){
   if(!request.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415});
   const origin=request.headers.get('origin');if(origin&&new URL(origin).host!==host)return new Response(null,{status:403});
   const raw=await request.text();if(raw.length>25000)return new Response(null,{status:413});
   try{reports.push({at:Date.now(),report:JSON.parse(raw)});if(reports.length>40)reports=reports.slice(-40);}catch{return new Response(null,{status:400});}
   return new Response(null,{status:204});
  }
  return new Response(null,{status:405});
 }
 if(url.pathname==='/'&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
 return new Response('Not found',{status:404});
}};
`;
writeFileSync(join(fn,'index.mjs'),adapter);
if(existsSync(current))retainReleaseAssets(realpathSync(current),release);
const next=join(folder,'next-'+stamp);
symlinkSync(release,next);renameSync(next,current);
console.log(`Published ${basename(release)} in ${((Date.now()-started)/1000).toFixed(1)} seconds. Existing open villages save and reload through the usual update prompt.`);
