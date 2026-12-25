// What it costs to show a world that runs elsewhere: the whole state each time, or only what changed.
import v8 from 'node:v8';import {save,live} from './speed-wars.mjs';
const say=o=>console.log('pass '+JSON.stringify(o)),now=()=>Number(process.hrtime.bigint()/1000n)/1000,med=a=>+[...a].sort((x,y)=>x-y)[a.length>>1].toFixed(2),max=a=>+Math.max(...a).toFixed(2);
const name=process.argv[2],g=save(name);for(let i=0;i<30;i++)live(g);
const S=g.state;
if(0){const enc=[],dec=[];let size=0;for(let i=0;i<8;i++){let t=now();const b=v8.serialize(S);enc.push(now()-t);size=b.length;t=now();v8.deserialize(b);dec.push(now()-t);}say({name,whole:{kb:size>>10,write:med(enc),read:med(dec),readWorst:max(dec)}});
 const parts=Object.entries(S).map(([k,v])=>{try{return[k,v8.serialize(v).length>>10];}catch{return[k,-1];}}).sort((a,b)=>b[1]-a[1]).slice(0,22);say({name,parts});}
// A shadow copy: compare field by field, by value, and keep the new value where it differs.
const same=(a,b)=>{if(a===b)return true;if(typeof a!=='object'||typeof b!=='object'||!a||!b)return a!==a&&b!==b;if(Array.isArray(a)){if(!Array.isArray(b)||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!same(a[i],b[i]))return false;return true;}
 if(ArrayBuffer.isView(a)){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}let n=0;for(const k in a){n++;if(!same(a[k],b[k]))return false;}for(const _ in b)n--;return n===0;};
const copy=v=>typeof v==='object'&&v?structuredClone(v):v;
const POSE=new Set(['x','y','z','vx','vz','facing','stride']);
function entity(shadow,e,out,tally,what){let s=shadow.get(e.id);if(!s){s={};shadow.set(e.id,s);}let d=null;for(const k in e){if(POSE.has(k))continue;const v=e[k];if(!same(v,s[k])){const c=copy(v);s[k]=c;(d??=[e.id,{}])[1][k]=c;tally.set(what+'.'+k,(tally.get(what+'.'+k)||0)+1);}}for(const k in s)if(e[k]===undefined&&s[k]!==undefined&&!(k in e)){delete s[k];(d??=[e.id,{}])[1][k]=undefined;}if(d)out.push(d);}
for(const every of [1,4]){
 const shadows={},rest={},find=[],pack=[],read=[],kb=[],poses=[],tally=new Map();let n=0;
 const lists=Object.keys(S).filter(k=>Array.isArray(S[k])&&S[k].length&&S[k].every(e=>e&&typeof e==='object'&&e.id!==undefined));
 const delta=()=>{const out={lists:{},rest:{}};for(const k of lists){const list=S[k],o=[],sh=shadows[k]??=new Map();for(const e of list)entity(sh,e,o,tally,k);if(o.length)out.lists[k]=o;out.lists['#'+k]=list.length;if(sh.size>list.length*1.2)for(const id of sh.keys())if(!list.some(e=>e.id===id))sh.delete(id);}
  for(const k in S)if(!lists.includes(k)){const v=S[k],old=rest[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&!ArrayBuffer.isView(v)){const o=rest[k]??={};let d=null;for(const f in v)if(!same(v[f],o[f])){const c=copy(v[f]);o[f]=c;(d??={})[f]=c;tally.set(k+'.'+f,(tally.get(k+'.'+f)||0)+1);}if(d)out.rest[k]=d;}else if(!same(v,old)){rest[k]=copy(v);out.rest[k]=rest[k];tally.set(k,(tally.get(k)||0)+1);}}
  return out;};
 delta();tally.clear();
 for(let i=0;i<60;i++){for(let j=0;j<every;j++)live(g);let t=now();const units=S.units,p=new Float32Array(units.length*8);for(let u=0;u<units.length;u++){const e=units[u],o=u*8;p[o]=e.id;p[o+1]=e.x;p[o+2]=e.y;p[o+3]=e.z;p[o+4]=e.facing;p[o+5]=e.stride??0;p[o+6]=e.vx??0;p[o+7]=e.vz??0;}poses.push(now()-t);
  t=now();const d=delta();find.push(now()-t);t=now();const b=v8.serialize(d);pack.push(now()-t);t=now();v8.deserialize(b);read.push(now()-t);kb.push(b.length/1024);n++;}
 say({name,every,poses:med(poses),find:[med(find),max(find)],write:med(pack),read:[med(read),max(read)],kb:[med(kb),max(kb)],changed:[...tally].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>k+' '+(v/n).toFixed(0)).join(', ')});
}
