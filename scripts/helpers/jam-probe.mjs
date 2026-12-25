// Watches who wants to walk and does not get on, where, and why. Observation only: it reads the game after each step and changes nothing.
const WINDOW=2,STILL=.35;
/** Wrap a game; call after(dt) once after every step. report() gives shares of the time people spent trying to walk. */
export function jamProbe(g){
 const steer=g.steer.bind(g),tried=new Map();g.steer=(u,dt,pace)=>{const arrived=steer(u,dt,pace);if(!arrived)tried.set(u.id,u);return arrived;};
 const w=new Map(),S={gave:{},cases:[],walk:0,still:0,slow:0,place:{},cause:{},both:{},replans:0,giveUps:0,worst:0,worstAt:null,jamSeconds:0,spots:new Map()},add=(o,k,n)=>o[k]=(o[k]??0)+n,routes=new WeakSet(),reasons=new Map();
 const near=(types,u,d)=>g.state.buildings.find(b=>b.hp>0&&types.includes(b.type)&&Math.abs(b.x-u.x)<b.w/2+d&&Math.abs(b.z-u.z)<b.d/2+d);
 const place=u=>{if(near(['gate'],u,4))return'gate';if(near(['bridge'],u,4)||g.onFinishedBridge(u.x,u.z))return'bridge';if(near(['townhall','warehouse','hearth','market','lumber'],u,2.5))return'store front';
  const n=u.node;if(n&&(n.kind==='stone'||n.kind==='copper'||n.kind==='iron')&&Math.hypot(n.x-u.x,n.z-u.z)<5)return'rock face';if(n?.type==='farm')return'field';if(near(['house','hut','potter','workshop','tailor','oven','kiln','barracks'],u,2))return'between houses';
  const s=1.5,gr=Math.hypot(g.travelHeight(u.x+s,u.z)-g.travelHeight(u.x-s,u.z),g.travelHeight(u.x,u.z+s)-g.travelHeight(u.x,u.z-s))/(2*s);return gr>.45?'steep ground':gr>.2?'slope':'open ground';};
 const cause=u=>{const r=g.paths.get(u.id);let held=0,meet=0,same=0;for(const o of g.state.units)if(o!==u&&o.hp>0){const d=Math.hypot(o.x-u.x,o.z-u.z);if(d>o.r+u.r+.35)continue;const go=tried.has(o.id);if(!go)held++;else if((o.tx-o.x)*(u.tx-u.x)+(o.tz-o.z)*(u.tz-u.z)<0)meet++;else same++;}
  if(g.navWaiting.has(u.id)&&!r)return'waits for a route';if(r&&!r.points.length)return'no route';if(meet)return'someone coming';if(same)return'queue';if(held)return'someone standing';return'blocked ground';};
 const long=new Map(),half=g.world.size/2,cls=(x,z)=>{const grid=g.walk,n=Math.round(Math.sqrt(grid.length)),i=Math.floor((z+half)/g.world.size*n)*n+Math.floor((x+half)/g.world.size*n);return grid[i];};
 /** the longest stops, with what the person was about */
 function note(u,p,c){let l=long.get(u.id);if(!l||t-l.last>WINDOW*3||Math.hypot(l.x-u.x,l.z-u.z)>3)long.set(u.id,l={x:u.x,z:u.z,since:t,last:t});l.last=t;const secs=t-l.since;if(secs>=20){if(!l.row){l.row={secs:0};S.cases.push(l.row);}const r=g.paths.get(u.id),n=u.node??u.target;
   Object.assign(l.row,{secs:Math.round(secs),team:u.team,at:[+u.x.toFixed(1),+u.z.toFixed(1)],to:[+u.tx.toFixed(1),+u.tz.toFixed(1)],place:p,cause:c,type:u.type,order:u.order,why:String(u.workReason??'').slice(0,60),haul:u.haulage,arms:!!u.militia,node:n?.type??n?.kind??n?.species,here:cls(u.x,u.z),there:cls(u.tx,u.tz),joined:g.workBoard.connected(g,u.x,u.z,u.tx,u.tz),failed:r?.failed,pts:r?.points.length,wants:g.canStep(u,u.x+(u.tx-u.x)/Math.max(1,Math.hypot(u.tx-u.x,u.tz-u.z))*.2,u.z+(u.tz-u.z)/Math.max(1,Math.hypot(u.tx-u.x,u.tz-u.z))*.2),kid:u.maturesAt>g.state.time});}}
 let t=0;
 function after(dt){t+=dt;
  for(const [id,u] of tried){let x=w.get(id);if(!x||x.t0<t-WINDOW*1.5)w.set(id,x={t0:t,x:u.x,z:u.z,on:0});x.on+=dt;S.walk+=dt;const r=g.paths.get(id);if(r?.stalled&&!routes.has(r)){routes.add(r);S.replans++;}}
  for(const [id,x] of w)if(t-x.t0>=WINDOW){const u=tried.get(id);if(u&&x.on>=WINDOW*.8){const d=Math.hypot(u.x-x.x,u.z-x.z);if(d<STILL){const p=place(u),c=cause(u);S.still+=WINDOW;add(S.place,p,WINDOW);add(S.cause,c,WINDOW);add(S.both,`${p}: ${c}`,WINDOW);x.still=true;note(u,p,c);u.__still=t;const k=`${Math.round(u.x/6)*6},${Math.round(u.z/6)*6}`;S.spots.set(k,(S.spots.get(k)??0)+WINDOW);}else if(d<g.travelSpeed(u)*WINDOW*.3)S.slow+=WINDOW;}
   w.delete(id);}
  for(const u of g.state.units){const why=String(u.workReason??'');if(/blocked; finding|No way|No path|no nearer|cannot reach|unreachable/i.test(why)&&reasons.get(u.id)!==why){S.giveUps++;add(S.gave,why.replace(/[0-9]+/g,'#').slice(0,50),1);}reasons.set(u.id,why);}
  if(Math.floor(t)!==Math.floor(t-dt)){const l=g.state.units.filter(u=>u.hp>0&&t-(u.__still??-9)<WINDOW+.1);for(const u of l){const n=l.filter(o=>Math.hypot(o.x-u.x,o.z-u.z)<4).length;if(n>S.worst){S.worst=n;S.worstAt=[Math.round(u.x),Math.round(u.z),place(u)];}if(n>=4){S.jamSeconds+=1;}}}
  tried.clear();}
 const pct=o=>Object.fromEntries(Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,9).map(([k,v])=>[k,+(100*v/Math.max(1,S.walk)).toFixed(2)]));
 const cases=(n=8)=>[...S.cases].sort((a,b)=>b.secs-a.secs).slice(0,n);
 return{after,S,cases,report:()=>({walkHours:+(S.walk/3600).toFixed(2),still:+(100*S.still/Math.max(1,S.walk)).toFixed(2),slow:+(100*S.slow/Math.max(1,S.walk)).toFixed(2),replansPerHour:+(S.replans/Math.max(1,S.walk)*3600).toFixed(0),giveUps:S.giveUps,gave:Object.entries(S.gave).sort((a,b)=>b[1]-a[1]).slice(0,4),jam:+(100*S.jamSeconds/Math.max(1,S.walk)).toFixed(2),worst:S.worst,worstAt:S.worstAt,both:pct(S.both),place:pct(S.place),cause:pct(S.cause),stops:S.cases.length,stopSeconds:Math.round(S.cases.reduce((n,c)=>n+c.secs,0)),spots:[...S.spots].sort((a,b)=>b[1]-a[1]).slice(0,4)})};
}
