import {protectedWriteRepairField} from './saveRepair';

/** Opening a village must never fail because one record in it is odd (owner, 24 December: "my current save game is incompatible").
 * When the full check refuses a save, this finds the record the check was reading, leaves out only that, and asks again.
 * It works on a copy; the stored save is never touched. Core lists (people, buildings) lose at most a few entries, and the player is told. */
type Any=any; // saves are untyped until they pass the check
export type Mend={what:string;reason:string};
type Path=(string|number)[];
const ENTITY=new Set(['units','buildings']);
const CORE_ROOT=new Set(['seed','time','age','tribes','units','buildings','nextId','trees','stones','forage','fish','copper','iron','worldOptions','worldgenVersion']);
const CORE_FIELD=new Set(['id','kind','type','team','x','z','w','d','hp','maxHp','order','name']);
const LIMITS={mends:80,trail:220,tries:60,people:.1,ms:45000};

/** Remembers what was read last, so a refusal can be traced to its record. Same object, same wrapper: comparisons inside the check still hold. */
export function watched(root:Any,trail:Path[]):Any{
 const seen=new WeakMap<object,Any>();
 const wrap=(o:Any,path:Path):Any=>{
  if(!o||typeof o!=='object')return o;const old=seen.get(o);if(old)return old;
  const p=new Proxy(o,{get(t,k,r){const v=Reflect.get(t,k,r);if(typeof k!=='string'||typeof v==='function'||k==='length')return v;
    const at=[...path,Array.isArray(t)?+k:k];trail.push(at);if(trail.length>LIMITS.trail*2)trail.splice(0,LIMITS.trail);return wrap(v,at);}});
  seen.set(o,p);return p;
 };
 return wrap(root,[]);
}
const noun=(root:string,rec:Any)=>root==='units'?`${rec?.name??'someone'}`:root==='buildings'?`a ${String(rec?.type??'building').replace(/([A-Z])/g,' $1').toLowerCase()}`:root.replace(/([A-Z])/g,' $1').toLowerCase();
/** Which record it stopped at, by its own id, so taking out a neighbour does not look like progress. */
const where=(s:Any,trail:Path[])=>{const [root,k]=trail[trail.length-1]??[];const rec=root===undefined||k===undefined?null:s[root]?.[k];return root+'/'+(rec&&typeof rec==='object'&&rec.id!==undefined?'#'+rec.id:k);};
type Edit={key:string;what:string;apply:(s:Any)=>void;person?:boolean;hall?:boolean;bulk?:boolean};
const without=(o:Any,k:string|number)=>{if(Array.isArray(o))o.splice(+k,1);else delete o[k];};
function edits(s:Any,trail:Path[],blank:Any,writing:boolean):Edit[]{
 const small:Edit[]=[],middle:Edit[]=[],single:Edit[]=[],bulk:Edit[]=[],had=new Set<string>();
 const add=(list:Edit[],key:string,what:string,apply:(s:Any)=>void,extra:Partial<Edit>={})=>{if(had.has(key))return;had.add(key);list.push({key,what,apply,...extra});};
 for(let i=trail.length-1;i>=0;i--){
  const [root,k,f,g]=trail[i] as string[];if(root===undefined||s[root]===undefined)continue;
  if(k!==undefined&&s[root]?.[k]!==undefined){const rec=s[root][k];
   if(ENTITY.has(root)||root==='tribes'){
    if(f!==undefined&&!CORE_FIELD.has(f)&&rec?.[f]!==undefined&&(!writing||!protectedWriteRepairField(root,f))){
     if(g!==undefined&&rec[f]?.[g]!==undefined&&typeof rec[f]==='object')add(small,[root,k,f,g].join('/'),noun(root,rec)+': '+f,x=>without(x[root][k][f],g));
     add(small,[root,k,f].join('/'),noun(root,rec)+': '+f,x=>{delete x[root][k][f];});
    }
    // A spanless bridge cannot form a crossing. Resident and other building records require a valid live snapshot.
    const spanlessBridge=root==='buildings'&&rec?.type==='bridge'&&rec.bridge===undefined;
    if(ENTITY.has(root)&&(!writing||spanlessBridge))add(single,[root,k].join('/'),noun(root,rec),x=>without(x[root],k),{person:root==='units',hall:rec?.type==='townhall'});
   }else if(typeof s[root]==='object'&&(!writing||!protectedWriteRepairField(root))){
    if(f!==undefined&&rec&&typeof rec==='object'&&rec[f]!==undefined)add(small,[root,k,f].join('/'),noun(root,rec),x=>without(x[root][k],f));
    add(middle,[root,k].join('/'),noun(root,rec),x=>without(x[root],k));
   }
  }
  if(!writing&&!CORE_ROOT.has(root))add(bulk,root,noun(root,null),x=>{if(blank[root]!==undefined)x[root]=structuredClone(blank[root]);else delete x[root];},{bulk:true});
 }
 // Several spoilt records of one kind at once: taking out a single one shows no progress.
 const kinds=new Set<string>();for(const [root,k] of trail.slice(-120))if(root==='buildings'&&k!==undefined){const t=s.buildings[k]?.type;if(t&&t!=='townhall')kinds.add(t);}
 if(!writing)for(const t of kinds){const n=s.buildings.filter((b:Any)=>b.type===t).length;if(n>1&&n<=5)bulk.push({key:'kind/'+t,what:`${n} × ${t}`,apply:x=>{x.buildings=x.buildings.filter((b:Any)=>b.type!==t);},bulk:true});}
 return[...small.slice(0,24),...middle.slice(0,14),...single.slice(0,18),...bulk.slice(0,4)];
}
/** check(state, trail?) throws when it refuses. Gives back the mended state and what was left out, or null when it cannot be saved. */
export function mendState(state:Any,blank:Any,check:(state:Any,trail?:Path[])=>void,writing=false):{state:Any;mends:Mend[]}|null{
 const start=Date.now(),mends:Mend[]=[],been=new Set<string>();let people=0;
 const look=(s:Any)=>{const trail:Path[]=[];try{check(s,trail);return null;}catch(e){const reason=(e as {reason?:string}).reason??(e as Error).message;const record=where(s,trail);return{reason,trail,record,at:reason+'@'+record};}};
 let s=structuredClone(state),bad=look(s);
 while(bad){
  if(mends.length>=LIMITS.mends||Date.now()-start>LIMITS.ms)return null;been.add(bad.at);let best:{s:Any;bad:ReturnType<typeof look>;e:Edit}|null=null,tries=0;
  for(const e of edits(s,bad.trail,blank,writing)){
   // A destructive fallback must not undo progress on individual damaged records.
   if(e.bulk&&best&&!best.e.bulk)break;
   if(tries++>=LIMITS.tries||Date.now()-start>LIMITS.ms)break;if(e.person&&people+1>Math.max(2,s.units.length*LIMITS.people))continue;
   const next=structuredClone(s);try{e.apply(next);}catch{continue;}const after=look(next);
   if(!after){best={s:next,bad:null,e};break;}
   if(!best&&!e.hall&&after.record!==bad.record&&!been.has(after.at)){
    const [root,key]=bad.trail.at(-1)??[];
    const editPath=e.key.split('/');
    // A new rejection can also come from breaking an earlier, healthy record.
    if(e.bulk||editPath[0]===root&&editPath[1]===String(key))best={s:next,bad:after,e};
   }
  }
  if(!best)return null;
  if(best.e.person)people++;mends.push({what:best.e.what,reason:bad.reason});s=best.s;bad=best.bad;
 }
 return{state:s,mends};
}
/** One short line for the player. */
export const mendLine=(m:readonly Mend[])=>m.length?`Village opened. Left out ${m.length===1?m[0].what:m.length+' damaged records'}.`:'';
