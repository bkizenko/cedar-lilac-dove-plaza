// Launch only the release of THIS checkout. Never take over a different server
// or copy builds into a previous checkout with a separate save origin.
import {execFileSync} from 'node:child_process';
import {readFileSync,realpathSync} from 'node:fs';
import {dirname,basename,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const playPort=8126;
export const playOrigin='http://127.0.0.1:'+playPort;
export async function verifiedGameURL(expected,readHealth,delay=wait){
 for(let n=0;n<14;n++){
  const health=await readHealth();
  if(health?.service!=='hearthwild-play')throw Error('The integrated game server is unavailable. No other game was opened.');
  if(health.release===expected)return playOrigin+'/?release='+encodeURIComponent(expected);
  await delay(350);
 }
 throw Error('The server did not switch to '+expected+'. No older build was opened.');
}
async function main(){
 const current=realpathSync(resolve(root,'.play/current'));
 const expected=basename(current);
 if(!readFileSync(resolve(current,'static/index.html'),'utf8').includes('/assets/local-play-'))throw Error('Missing local game entry');
 execFileSync(process.execPath,['scripts/play.mjs','start'],{stdio:'inherit',cwd:root,env:{...process.env,PLAY_PORT:String(playPort)}});
 const url=await verifiedGameURL(expected,async()=> (await fetch(playOrigin+'/__hearthwild_health',{cache:'no-store',signal:AbortSignal.timeout(2000)})).json());
 console.log('Verified',url);
 if(!process.argv.includes('--check'))execFileSync('open',[url]);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
