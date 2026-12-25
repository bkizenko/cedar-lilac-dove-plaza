import {compressedStaticFile,containedRegularFile,readRetainedText,retainedEncoding} from './retained-text-storage.mjs';
// A production snapshot: no file watcher or hot reload can interrupt a village.
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {writeFileSync,readFileSync,statSync,existsSync,realpathSync,createReadStream} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
export function staticPath(root,url){
  let path;try{path=decodeURIComponent(new URL(url,'http://localhost').pathname);}catch{return null;}
  const file=resolve(root,'.'+path);
  return file.startsWith(resolve(root)+sep)?file:null;
}
export const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json'};
export function createPlayServer(root,app){
  return createServer(async(req,res)=>{
    try{
      const url=new URL(req.url||'/','http://127.0.0.1');
      if(url.pathname==='/__hearthwild_health'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({service:'hearthwild-play',release:root.split(sep).pop()}));return;}
      if(url.pathname==='/__hearthwild_buttons'&&req.method==='POST'){ // which buttons the owner uses: counts only, kept beside the releases on this computer
        let text='';for await(const part of req){text+=part;if(text.length>4e5){res.writeHead(413);res.end();return;}}
        try{const counts=JSON.parse(text);if(!counts||typeof counts!=='object'||Array.isArray(counts))throw 0;writeFileSync(resolve(root,'..','button-use.json'),JSON.stringify(counts,null,1));res.writeHead(204);}catch{res.writeHead(400);}
        res.end();return;
      }
      const file=staticPath(resolve(root,'static'),url.href);
      if(file&&existsSync(file)&&containedRegularFile(resolve(root,'static'),file)){
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
        const type=mime[extname(file)]||'application/octet-stream',cache=url.pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache';
        if(type.startsWith('audio/')){
          const size=statSync(file).size,range=req.headers.range;
          let start=0,end=size-1,status=200;
          if(range){
            const m=/^bytes=(\d*)-(\d*)$/.exec(range);
            if(m&&(m[1]||m[2])){
              start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
              end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
            }else start=size;
            if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start){res.writeHead(416,{'content-range':`bytes */${size}`,'accept-ranges':'bytes'});res.end();return;}
            status=206;
          }
          res.writeHead(status,{'content-type':type,'cache-control':cache,'accept-ranges':'bytes','content-length':Math.max(0,end-start+1),...(status===206?{'content-range':`bytes ${start}-${end}/${size}`}:{})});
          if(req.method!=='HEAD'&&size>0){const stream=createReadStream(file,{start,end});try{for await(const chunk of stream){if(res.destroyed)break;res.write(chunk);}}finally{stream.destroy();}}
          res.end();return;
        }
        let body,available=true;try{if(req.method!=='HEAD')body=readFileSync(file);}catch(error){if(error.code==='ENOENT')available=false;else throw error;}
        if(available){res.writeHead(200,{'content-type':type,'cache-control':cache});res.end(body);return;}
      }
      const compressed=file&&compressedStaticFile(root,file);
      if(compressed){
        if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
        const encoding=retainedEncoding(req.headers['accept-encoding']);if(!encoding){res.writeHead(406,{'vary':'Accept-Encoding'});res.end();return;}
        const body=encoding==='gzip'?readFileSync(compressed):readRetainedText(compressed);
        res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':url.pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache','vary':'Accept-Encoding','content-length':body.length,...(encoding==='gzip'?{'content-encoding':'gzip'}:{})});
        res.end(req.method==='HEAD'?undefined:body);return;
      }
      if(url.pathname.startsWith('/assets/')){res.writeHead(404);res.end('Asset unavailable');return;}
      const method=req.method||'GET',headers=new Headers();
      for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(','):v);
      const request=new Request('http://127.0.0.1:'+ (process.env.PLAY_PORT||8126)+req.url,{method,headers,...(!['GET','HEAD'].includes(method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
      const response=await app.fetch(request);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      if(req.method==='HEAD'||!response.body){res.end();return;}
      for await(const chunk of response.body)res.write(chunk);
      res.end();
    }catch(error){console.error(error);if(!res.headersSent)res.writeHead(500);res.end('Unable to load the game. Your browser save is unchanged.');}
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const link=resolve(process.argv[2]||'.play/current'),port=Number(process.env.PLAY_PORT||8126);
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid play port');
 // Hot release switch: when .play/current is repointed at a new complete release, new requests use it within seconds.
 // No restart and no manual step; open villages keep working because hashed assets of older releases are retained.
 const load=async r=>{const {default:app}=await import(pathToFileURL(resolve(r,'functions/__server.func/index.mjs')).href);return createPlayServer(r,app).listeners('request')[0];};
 let root=realpathSync(link),handler=await load(root),switching=false;
 const server=createServer((req,res)=>handler(req,res));
 server.listen(port,'127.0.0.1',()=>console.log('Hearthwild play server: http://127.0.0.1:'+port));
 setInterval(async()=>{
  if(switching)return;
  try{
   const next=realpathSync(link);
   if(next===root||!existsSync(resolve(next,'functions/__server.func/index.mjs'))||!existsSync(resolve(next,'static')))return;
   switching=true;handler=await load(next);root=next;console.log('Hearthwild play release switched to '+next.split(sep).pop());
  }catch(error){console.error('Release switch failed; still serving the previous release',error);}finally{switching=false;}
 },3000).unref();
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}
