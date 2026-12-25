// How finely a step can be paused: the longest uninterrupted pieces and what ran in them.
import {Session} from 'node:inspector/promises';import {save,live} from './speed-wars.mjs';import {run} from './speed-world.mjs';
const say=o=>console.log('pass '+(typeof o==='string'?o:JSON.stringify(o))),wall=()=>Number(process.hrtime.bigint()/1000n);
const nameOf=n=>(n.callFrame.url.split('/').at(-1)||'rt').replace('.ts','')+':'+(n.callFrame.functionName||'anon'+n.callFrame.lineNumber);
const [name,steps]=[process.argv[2],+process.argv[3]],g=save(name);for(let i=0;i<30;i++)live(g);
const s=new Session();s.connect();await s.post('Profiler.enable');await s.post('Profiler.setSamplingInterval',{interval:300});await s.post('Profiler.start');
const rows=[],whole=[];for(let i=0;i<steps;i++){run(g,0);const t=wall();g.beginStep(1/30);let k=0;for(;;){const a=wall(),done=g.moreOfStep(()=>true),b=wall();rows.push([a,b,k++]);if(done)break;}whole.push((wall()-t)/1000);}
const {profile}=await s.post('Profiler.stop');const nodes=new Map(profile.nodes.map(n=>[n.id,n])),par=new Map();for(const n of profile.nodes)for(const c of n.children||[])par.set(c,n.id);
const memo=new Map(),chain=id=>{let c=memo.get(id);if(!c){c=[];for(let k=id;k!==undefined;k=par.get(k))c.push(nameOf(nodes.get(k)));memo.set(id,c);}return c;};
const T=[];let t=profile.startTime;profile.samples.forEach((id,i)=>{t+=profile.timeDeltas[i];T.push([t,id,profile.timeDeltas[i]]);});
const q=(a,f)=>+[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*f)].toFixed(1),ms=rows.map(r=>(r[1]-r[0])/1000);
say({name,steps,step:{mean:+(whole.reduce((a,b)=>a+b,0)/steps).toFixed(1),p95:q(whole,.95)},pieces:+(rows.length/steps).toFixed(1),over4perStep:+(ms.filter(x=>x>4).length/steps).toFixed(2),over8perStep:+(ms.filter(x=>x>8).length/steps).toFixed(2),over16:ms.filter(x=>x>16).length,p99:q(ms,.99),worst:q(ms,1)});
const big=rows.filter(r=>r[1]-r[0]>4000),self=new Map(),incl=new Map();let w=0;for(const [t,id,d] of T){while(w<big.length&&big[w][1]<t)w++;if(w>=big.length)break;if(t<big[w][0])continue;const c=chain(id);self.set(c[0],(self.get(c[0])||0)+d);for(const k of new Set(c))incl.set(k,(incl.get(k)||0)+d);}
const f=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(v/1000/steps).toFixed(2)+' '+k).join(' | ');say('big incl '+f(incl,70));say('big self '+f(self,30));
const S=new Map(),I=new Map();for(const [,id,d] of T){const c=chain(id);S.set(c[0],(S.get(c[0])||0)+d);for(const k of new Set(c))I.set(k,(I.get(k)||0)+d);}say('all self '+f(S,60));say('all incl '+f(I,130));
