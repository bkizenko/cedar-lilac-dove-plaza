import type {Game} from './sim';
/** The world can run away from the page (simulation.worker.ts), and the page then shows a copy. This is how the copy follows: after a step every place of the people and animals, as plain numbers; now and then what else
 * changed, field by field. Nothing is sent twice, and what the state holds twice (the tree a person fells is also in the list of trees) is sent as a reference, so that the copy is knotted together like the original. */
export const FEED_RULES=Object.freeze({/** numbers that creep all the time and are read by nobody at a glance; sent every so many passes, or at once when they jump */driftPasses:8,driftJump:.02,
 drift:{units:['ageT','fatigue','coldSeconds','thirstSeconds','gatherT','hunger'],buildings:['maintenance','hp'],wildlife:['wanderT','hunger'],trees:['regenT','pressure','rich'],forage:['pressure','amount'],fish:['pressure','amount']} as Record<string,readonly string[]>,
 /** x, y, z, facing, stride, vx, vz */poseStride:7});
const POSED:Record<string,ReadonlySet<string>>={units:new Set(['x','y','z','facing','stride','vx','vz']),wildlife:new Set(['x','y','z','facing','stride','vx','vz']),livestock:new Set(['x','y','z','facing','stride','vx','vz']),boats:new Set(['x','y','z','facing','stride','vx','vz'])};
/** Fewer of them, but they move as well: herds and ships. */
const MORE=['livestock','boats'] as const;
const FIELDS=['x','y','z','facing','stride','vx','vz'] as const;
type Thing=Record<string,unknown>&{id:number};
/** What travels. A reference is {$r:[list,id]}; a value that is itself an object with $-keys never occurs in the state. */
type Sent=unknown;
export type WorldPoses={people:Float64Array;animals:Float64Array;peopleAt:Float32Array;animalsAt:Float32Array;/** which kinds of numbers an entity really has, as bits */peopleHas:Uint8Array;animalsHas:Uint8Array;more:{list:string;ids:Float64Array;at:Float32Array;has:Uint8Array}[]};
export type ListChange={/** ids in order, when somebody came, went or moved in the list */order?:Float64Array;/** [id, new values, names of fields that are gone] */things?:[number,Record<string,Sent>,string[]?][]};
export type WorldChange={lists:Record<string,ListChange>;/** single values */values:Record<string,Sent>;/** objects, by field */parts:Record<string,Record<string,Sent>>;goneParts?:[string,string][];goneValues?:string[];
 /** nothing was left for a later pass */full?:boolean;
 grids:Partial<Record<'vision'|'territory'|'territoryStrength',ArrayBufferView>>;waterY:number;camps?:Sent;marks?:number[];looted?:number[]};
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&!ArrayBuffer.isView(v)&&!(v instanceof Map)&&!(v instanceof Set);
const isList=(v:unknown):v is Thing[]=>Array.isArray(v)&&v.length>0&&v.every(e=>e&&typeof e==='object'&&!Array.isArray(e)&&typeof (e as Thing).id==='number');
/** Game grids the page draws and reads. */
const GRIDS=['vision','territory','territoryStrength'] as const;

/** Ids given out on the page until the world has named the thing itself. */
export const TEMPORARY=2**40;
/** Lists whose numbers are goods, wealth and wear: an order takes from them or adds to them. */
const COUNTED=new Set(['tribes','buildings']);
/** $v a value, $d so much more, $x gone, $o some fields of an object, $l some things of a list */
export type Patch={$v:Sent}|{$d:number}|{$x:1}|{$o:Record<string,Patch>}|{$l:ListAct};
export type ListAct={add?:Record<string,Sent>[];gone?:number[];set?:[number,Record<string,Patch>][]};
export type WorldAct={at:Record<string,Patch>;marks?:number[]};

export class WorldFeed{
 private home=new Map<object,[string,number]>();private lists=new Set<string>();private shadow=new Map<string,Map<number,Record<string,Sent>>>();private order=new Map<string,Float64Array>();
 private values:Record<string,Sent>={};private parts:Record<string,Record<string,Sent>>={};private grids:Record<string,ArrayBufferView>={};private camps:Sent=undefined;private marks='';private loot='';private pass=0;
 private g:Game;private leave:ReadonlySet<string>;
 /** `leave`: what the other side keeps for itself, as 'units.selected' or 'placing'. */
 constructor(g:Game,leave:Iterable<string>=[]){this.g=g;this.leave=new Set(leave);}
 /** Is `v` what the page already has? */
 private same(v:unknown,s:unknown):boolean{
  if(v===s)return true;if(typeof v!=='object'||v===null)return v!==v&&s!==s;if(typeof s!=='object'||s===null)return false;
  const at=this.home.get(v),ref=(s as {$r?:[string,number]}).$r;if(at||ref)return !!at&&!!ref&&at[0]===ref[0]&&at[1]===ref[1];
  if(Array.isArray(v)){if(!Array.isArray(s)||s.length!==v.length)return false;for(let i=0;i<v.length;i++)if(!this.same(v[i],s[i]))return false;return true;}
  if(ArrayBuffer.isView(v)){const a=v as unknown as ArrayLike<number>,b=s as ArrayLike<number>;if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
  if(v instanceof Map||v instanceof Set){if(!(s as {$m?:unknown;$s?:unknown}).$m&&!(s as {$s?:unknown}).$s)return false;return this.same([...v],(s as {$m?:unknown}).$m??(s as {$s?:unknown}).$s);}
  let n=0;const a=v as Record<string,unknown>,b=s as Record<string,unknown>;for(const k in a){if(!(k in b)||!this.same(a[k],b[k]))return false;n++;}for(const _ in b){void _;n--;}return n===0;
 }
 private pack(v:unknown):Sent{
  if(typeof v!=='object'||v===null)return typeof v==='function'?undefined:v;const at=this.home.get(v);if(at)return{$r:[at[0],at[1]]};
  if(Array.isArray(v))return v.map(x=>this.pack(x));if(ArrayBuffer.isView(v))return (v as Uint8Array).slice();if(v instanceof Map)return{$m:[...v].map(x=>this.pack(x))};if(v instanceof Set)return{$s:[...v].map(x=>this.pack(x))};
  const out:Record<string,unknown>={};for(const k in v as object)out[k]=this.pack((v as Record<string,unknown>)[k]);return out;
 }
 private find(){
  this.home.clear();for(const [k,v] of Object.entries(this.g.state as unknown as Record<string,unknown>)){if(!isList(v)&&!(this.lists.has(k)&&Array.isArray(v)))continue;const list=v as Thing[],ids=new Set<number>();for(const e of list)ids.add(e.id);if(ids.size!==list.length){this.lists.delete(k);continue;}
   this.lists.add(k);for(const e of list)this.home.set(e,[k,e.id]);}
 }
 /** Everything that is not a place. The first call gives the whole world. */
 changes(full=false):WorldChange{
  const g=this.g,S=g.state as unknown as Record<string,unknown>,out:WorldChange={lists:{},values:{},parts:{},grids:{},waterY:g.world.waterY},slow=this.pass++%FEED_RULES.driftPasses===0||full;this.find();
  for(const k in S){const v=S[k];if(this.leave.has(k))continue;
   if(this.lists.has(k)&&Array.isArray(v)){this.list(k,v as Thing[],out,slow);continue;}
   if(this.shadow.has(k)){this.shadow.delete(k);this.order.delete(k);}
   if(plain(v)&&!this.home.has(v)){
    if(k in this.values){delete this.values[k];}const old=this.parts[k];let d:Record<string,Sent>|null=old?null:{};const s=old??(this.parts[k]={});
    for(const f in v)if(!(f in s)||!this.same(v[f],s[f])){(d??={})[f]=s[f]=this.pack(v[f]);}for(const f in s)if(!(f in v)){delete s[f];(out.goneParts??=[]).push([k,f]);}if(d)out.parts[k]=d;
   }else{if(k in this.parts)delete this.parts[k];if(!(k in this.values)||!this.same(v,this.values[k]))out.values[k]=this.values[k]=this.pack(v);}
  }
  for(const k of [...Object.keys(this.values),...Object.keys(this.parts),...this.shadow.keys()])if(!(k in S)){delete this.values[k];delete this.parts[k];this.shadow.delete(k);this.order.delete(k);this.lists.delete(k);(out.goneValues??=[]).push(k);}
  for(const k of GRIDS){const v=g[k] as unknown as ArrayBufferView|undefined;if(v&&!(this.grids[k]&&this.same(v,this.grids[k])))out.grids[k]=this.grids[k]=(v as Uint8Array).slice();}
  if(full)out.full=true;if(!this.same(g.world.camps,this.camps))out.camps=this.camps=this.pack(g.world.camps);
  const marks=[...g.chopMarks],loot=[...g.looted],mk=marks.join(),lk=loot.join();if(mk!==this.marks||this.pass===1){this.marks=mk;out.marks=marks;}if(lk!==this.loot||this.pass===1){this.loot=lk;out.looted=loot;}
  return out;
 }
 private list(k:string,list:Thing[],out:WorldChange,slow:boolean){
  let shadow=this.shadow.get(k);if(!shadow)this.shadow.set(k,shadow=new Map());const change:ListChange={},posed=POSED[k],drift=FEED_RULES.drift[k],things:NonNullable<ListChange['things']>=[];
  const old=this.order.get(k);if(!old||old.length!==list.length||list.some((e,i)=>e.id!==old[i])){change.order=Float64Array.from(list,e=>e.id);this.order.set(k,change.order.slice());const here=new Set<number>();for(const e of list)here.add(e.id);for(const id of shadow.keys())if(!here.has(id))shadow.delete(id);}
  for(const e of list){let s=shadow.get(e.id),d:Record<string,Sent>|null=null,gone:string[]|undefined,crept:string[]|undefined;const fresh=!s;if(!s)shadow.set(e.id,s={});
   for(const f in e){const v=e[f];if(this.leave.size&&this.leave.has(k+'.'+f))continue;if(v===s[f]&&(v!==undefined||f in s))continue;if(!fresh&&posed?.has(f)&&f in s)continue;
    if(typeof v==='number'&&typeof s[f]==='number'&&!slow&&drift?.includes(f)&&Math.abs(v-(s[f] as number))<=Math.max(1e-6,Math.abs(s[f] as number)*FEED_RULES.driftJump)){(crept??=[]).push(f);continue;}
    if(f in s&&this.same(v,s[f]))continue;(d??={})[f]=s[f]=this.pack(v);}
   for(const f in s)if(!(f in e)){delete s[f];(gone??=[]).push(f);}
   // What belongs together arrives together: a plant's amount with its bed.
   if(crept&&d)for(const f of crept)d[f]=s[f]=e[f] as Sent;
   if(d||gone||fresh)things.push(gone?[e.id,d??{},gone]:[e.id,d??{}]);
  }
  if(things.length)change.things=things;if(change.order||change.things)out.lists[k]=change;
 }
 /** The other side told us these values: they are known from now on. `skip` names what was not taken. */
 absorb(c:WorldChange,skip?:ReadonlySet<string>){
  const no=(...p:(string|number)[])=>!!skip?.size&&skip.has(p.join('/'));
  for(const [k,l] of Object.entries(c.lists)){this.lists.add(k);let shadow=this.shadow.get(k);if(!shadow)this.shadow.set(k,shadow=new Map());if(l.order){this.order.set(k,l.order.slice());const here=new Set(l.order);for(const id of shadow.keys())if(!here.has(id)&&id<TEMPORARY)shadow.delete(id);}
   for(const [id,d,gone] of l.things??[]){let s=shadow.get(id);if(!s)shadow.set(id,s={});for(const f in d)if(!no(k,id,f))s[f]=d[f];if(gone)for(const f of gone)if(!no(k,id,f))delete s[f];}}
  for(const k in c.values)if(!no(k)){this.values[k]=c.values[k];delete this.parts[k];}
  for(const k in c.parts){const s=this.parts[k]??={};delete this.values[k];for(const f in c.parts[k])if(!no(k,f))s[f]=c.parts[k][f];}
  for(const [k,f] of c.goneParts??[])if(this.parts[k])delete this.parts[k][f];for(const k of c.goneValues??[]){delete this.values[k];delete this.parts[k];this.shadow.delete(k);this.order.delete(k);this.lists.delete(k);}
  for(const k of GRIDS)if(c.grids[k])this.grids[k]=c.grids[k]!;if(c.camps)this.camps=c.camps;if(c.marks)this.marks=c.marks.join();if(c.looted)this.loot=c.looted.join();
 }
 /** What somebody did on this side since the last look, as an order to the other side: only the difference, down to the single number, because over there the world has gone on. Goods and wealth travel as so much more or
  * less. `keys` names every place touched. */
 act(keys:Set<string>):WorldAct|null{
  const S=this.g.state as unknown as Record<string,unknown>,out:WorldAct={at:{}};let any=false;this.find();
  const note=(path:(string|number)[],p:Patch)=>{any=true;let o=out.at;for(let i=0;i<path.length-1;i++){const k=String(path[i]);const n=o[k]??={$o:{}};o=(n as {$o:Record<string,Patch>}).$o;}o[String(path[path.length-1])]=p;keys.add(path.join('/'));};
  for(const k in S){const v=S[k];if(this.leave.has(k))continue;
   if(this.lists.has(k)&&Array.isArray(v)){
    let shadow=this.shadow.get(k);if(!shadow)this.shadow.set(k,shadow=new Map());const list=v as Thing[],posed=POSED[k],change:{$l:ListAct}={$l:{}},count=COUNTED.has(k);let hit=false;
    const here=new Set<number>();for(const e of list)here.add(e.id);
    for(const id of [...shadow.keys()])if(!here.has(id)){shadow.delete(id);(change.$l.gone??=[]).push(id);keys.add(k+'/#');hit=true;}
    for(const e of list){const s=shadow.get(e.id);if(!s){const full=this.packThing(e);shadow.set(e.id,full);(change.$l.add??=[]).push(full);keys.add(k+'/#');hit=true;continue;}
     let d:Record<string,Patch>|null=null;for(const f in e){if(posed?.has(f)&&f in s||this.leave.has(k+'.'+f))continue;const x=e[f];if(f in s&&(x===s[f]||this.same(x,s[f])))continue;(d??={})[f]=this.differ(x,s[f],f in s,count);s[f]=this.pack(x);keys.add(k+'/'+e.id+'/'+f);}
     for(const f in s)if(!(f in e)){delete s[f];(d??={})[f]={$x:1};keys.add(k+'/'+e.id+'/'+f);}if(d){(change.$l.set??=[]).push([e.id,d]);hit=true;}}
    this.order.set(k,Float64Array.from(list,e=>e.id));if(hit){any=true;out.at[k]=change;}continue;
   }
   if(plain(v)&&!this.home.has(v)){const fresh=!this.parts[k],s=this.parts[k]??={};delete this.values[k];for(const f in v)if(!(f in s)||!this.same(v[f],s[f])){note([k,f],this.differ(v[f],s[f],f in s,false));s[f]=this.pack(v[f]);}for(const f in s)if(!(f in v)){delete s[f];note([k,f],{$x:1});}if(fresh)keys.add(k);continue;}
   if(k==='time'||k==='nextId')continue;if(!(k in this.values)||!this.same(v,this.values[k])){note([k],this.differ(v,this.values[k],k in this.values,false));this.values[k]=this.pack(v);delete this.parts[k];}
  }
  const g=this.g,marks=[...g.chopMarks];if(marks.join()!==this.marks){this.marks=marks.join();out.marks=marks;any=true;keys.add('#marks');}
  return any?out:null;
 }
 /** The world has named the things made on this side. */
 rename(pairs:readonly [number,number][]){for(const shadow of this.shadow.values())for(const [from,to] of pairs){const s=shadow.get(from);if(s){shadow.delete(from);s.id=to;if(!shadow.has(to))shadow.set(to,s);}}}
 private packThing(e:Thing):Record<string,Sent>{const out:Record<string,Sent>={};for(const f in e)out[f]=this.pack(e[f]);return out;}
 private differ(v:unknown,s:Sent,known:boolean,count:boolean):Patch{
  if(!known)return{$v:this.pack(v)};if(typeof v==='number'&&typeof s==='number'&&count&&Number.isFinite(v)&&Number.isFinite(s))return{$d:v-s};
  if(isList(v)&&!v.some(e=>this.home.has(e))&&Array.isArray(s)&&s.every(e=>e&&typeof e==='object'&&typeof (e as Thing).id==='number')){
   const old=new Map((s as Thing[]).map(e=>[e.id,e])),l:ListAct={};for(const e of v){const o=old.get(e.id);if(!o){(l.add??=[]).push(this.pack(e) as Record<string,Sent>);continue;}old.delete(e.id);if(!this.same(e,o))(l.set??=[]).push([e.id,this.fields(e,o,count)]);}if(old.size)l.gone=[...old.keys()];return{$l:l};}
  if(plain(v)&&!this.home.has(v)&&plain(s)&&!('$r' in s)&&!('$m' in s)&&!('$s' in s))return{$o:this.fields(v,s,count)};return{$v:this.pack(v)};
 }
 private fields(v:Record<string,unknown>,s:Record<string,unknown>,count:boolean){const d:Record<string,Patch>={};for(const f in v)if(!(f in s)||!this.same(v[f],s[f]))d[f]=this.differ(v[f],s[f],f in s,count);for(const f in s)if(!(f in v))d[f]={$x:1};return d;}
 /** Where everybody is after this step. */
 poses():WorldPoses{
  const S=this.g.state,at=(list:readonly unknown[])=>{const n=list.length,ids=new Float64Array(n),p=new Float32Array(n*FEED_RULES.poseStride),has=new Uint8Array(n);for(let i=0;i<n;i++){const e=list[i] as Thing,o=i*FEED_RULES.poseStride;ids[i]=e.id;let bits=0;for(let f=0;f<FIELDS.length;f++){const v=e[FIELDS[f]];if(typeof v==='number'){p[o+f]=v;bits|=1<<f;}}has[i]=bits;}return{ids,p,has};};
  const u=at(S.units),w=at(S.wildlife??[]);return{people:u.ids,peopleAt:u.p,peopleHas:u.has,animals:w.ids,animalsAt:w.p,animalsHas:w.has,more:MORE.flatMap(k=>{const l=(S as unknown as Record<string,unknown[]|undefined>)[k];if(!l?.length)return[];const q=at(l);return[{list:k,ids:q.ids,at:q.p,has:q.has}];})};
 }
}
/** The page's side: a real Game, opened from the same save, whose state is written over and never stepped. Its things keep their identity from one message to the next. */
export class WorldMirror{
 readonly game:Game;private byId=new Map<string,Map<number,Thing>>();
 constructor(game:Game){this.game=game;for(const [k,v] of Object.entries(game.state as unknown as Record<string,unknown>))if(isList(v))this.byId.set(k,new Map(v.map(e=>[e.id,e])));}
 /** Lists may have been changed from this side since. */
 refresh(){for(const [k,v] of Object.entries(this.game.state as unknown as Record<string,unknown>))if(isList(v)||this.byId.has(k)&&Array.isArray(v)){const map=new Map((v as Thing[]).map(e=>[e.id,e]));if(map.size===(v as Thing[]).length)this.byId.set(k,map);}}
 /** A value as it lives in the state. Always new, so that what was sent can be kept to compare with. */
 private open(v:Sent):unknown{
  if(typeof v!=='object'||v===null)return v;if(ArrayBuffer.isView(v))return (v as Uint8Array).slice();if(Array.isArray(v))return v.map(x=>typeof x==='object'&&x!==null?this.open(x):x);
  const r=(v as {$r?:[string,number]}).$r;if(r)return this.byId.get(r[0])?.get(r[1])??null;const m=(v as {$m?:unknown[]}).$m;if(m)return new Map(this.open(m) as [unknown,unknown][]);const s=(v as {$s?:unknown[]}).$s;if(s)return new Set(this.open(s) as unknown[]);
  const o=v as Record<string,unknown>,out:Record<string,unknown>={};for(const k in o){const x=o[k];out[k]=typeof x==='object'&&x!==null?this.open(x):x;}return out;
 }
 /** Returns the names of what changed. */
 apply(c:WorldChange,skip?:ReadonlySet<string>):Set<string>{
  const no=(...p:(string|number)[])=>!!skip?.size&&skip.has(p.join('/'));
  const g=this.game,S=g.state as unknown as Record<string,unknown>,touched=new Set<string>();
  // First everybody has to be there, then things can point at each other.
  for(const [k,l] of Object.entries(c.lists)){touched.add(k);let map=this.byId.get(k);if(!map)this.byId.set(k,map=new Map());if(l.order){const told=no(k,'#')?new Set((l.things??[]).map(t=>t[0])):null,next=Array.from(l.order,id=>{let e=map!.get(id);if(!e){if(told&&!told.has(id))return null;map!.set(id,e={id});}return e;}).filter((e):e is Thing=>!!e),list=Array.isArray(S[k])?S[k] as Thing[]:(S[k]=[] as Thing[]) as Thing[],mine=no(k,'#')?list.filter(e=>e.id>=TEMPORARY):[];list.length=0;for(const e of next)list.push(e);for(const e of mine)list.push(e);if(map.size>next.length){const here=new Set(l.order);for(const id of map.keys())if(!here.has(id)&&id<TEMPORARY)map.delete(id);}}}
  for(const [k,l] of Object.entries(c.lists)){const map=this.byId.get(k)!;for(const [id,d,gone] of l.things??[]){const e=map.get(id);if(!e)continue;for(const f in d)if(!no(k,id,f))e[f]=this.open(d[f]);if(gone)for(const f of gone)if(!no(k,id,f))delete e[f];}}
  for(const k in c.values){if(no(k))continue;S[k]=this.open(c.values[k]);this.byId.delete(k);touched.add(k);}
  for(const k in c.parts){const d=c.parts[k];let o=S[k] as Record<string,unknown>;if(!plain(o))S[k]=o={};for(const f in d)if(!no(k,f))o[f]=this.open(d[f]);touched.add(k);}
  for(const [k,f] of c.goneParts??[]){delete (S[k] as Record<string,unknown>)[f];touched.add(k);}for(const k of c.goneValues??[]){delete S[k];this.byId.delete(k);touched.add(k);}
  for(const k of GRIDS){const v=c.grids[k];if(v){const at=(g as unknown as Record<string,Uint8Array>)[k],from=v as Uint8Array;if(at?.length===from.length)at.set(from);else (g as unknown as Record<string,unknown>)[k]=from.slice();touched.add(k);}}
  g.world.waterY=c.waterY;if(c.camps)g.world.camps=this.open(c.camps) as typeof g.world.camps;if(c.marks&&!no('#marks'))g.chopMarks=new Set(c.marks) as typeof g.chopMarks;if(c.looted)g.looted=new Set(c.looted) as typeof g.looted;
  return touched;
 }
 /** Somebody on the other side did this. Things they made get their real numbers here; the pairs go back to them. */
 act(a:WorldAct):[number,number][]{
  const g=this.game,S=g.state as unknown as Record<string,unknown>,names=new Map<number,number>();
  const name=(n:number)=>{let real=names.get(n);if(real===undefined)names.set(n,real=g.id());return real;};
  const real=(v:Sent):Sent=>{if(typeof v==='number')return v>=TEMPORARY&&Number.isInteger(v)?name(v):v;if(typeof v!=='object'||v===null||ArrayBuffer.isView(v))return v;if(Array.isArray(v))return v.map(real);const o:Record<string,unknown>={};for(const k in v as object)o[k]=real((v as Record<string,unknown>)[k]);return o;};
  const adds:[Thing,Record<string,Sent>][]=[];
  // First the newcomers exist, then things may point at each other.
  for(const [k,p] of Object.entries(a.at)){const l=(p as {$l?:ListAct}).$l,map=this.byId.get(k);if(!l||!map&&!l.add)continue;let list=S[k] as Thing[];if(!Array.isArray(list))S[k]=list=[];const by=map??new Map<number,Thing>();if(!map)this.byId.set(k,by);
   for(const v of l.add??[]){const id=real(v.id) as number,e:Thing={id};by.set(id,e);list.push(e);adds.push([e,v]);}
   if(l.gone){const gone=new Set(l.gone);for(const id of gone)by.delete(id);const keep=list.filter(e=>!gone.has(e.id));list.length=0;for(const e of keep)list.push(e);}}
  for(const [e,v] of adds)for(const f in v)e[f]=this.open(real(v[f]));
  const put=(o:Record<string,unknown>,f:string,p:Patch)=>{
   if('$v' in p){o[f]=this.open(real(p.$v));return;}if('$x' in p){delete o[f];return;}if('$d' in p){o[f]=(typeof o[f]==='number'?o[f] as number:0)+p.$d;return;}
   if('$o' in p){let t=o[f];if(!plain(t))o[f]=t={};for(const k in p.$o)put(t as Record<string,unknown>,k,p.$o[k]);return;}
   let list=o[f] as Thing[];if(!Array.isArray(list))o[f]=list=[];const l=p.$l;for(const v of l.add??[])list.push(this.open(real(v)) as Thing);if(l.gone){const gone=new Set(l.gone);const keep=list.filter(e=>!gone.has(e.id));list.length=0;for(const e of keep)list.push(e);}
   if(l.set){const by=new Map(list.map(e=>[e.id,e]));for(const [id,d] of l.set){const e=by.get(real(id) as number);if(e)for(const k in d)put(e,k,d[k]);}}
  };
  for(const [k,p] of Object.entries(a.at)){const l=(p as {$l?:ListAct}).$l,map=this.byId.get(k);if(l&&map){for(const [id,d] of l.set??[]){const e=map.get(id);if(e)for(const f in d)put(e,f,d[f]);}continue;}put(S,k,p);}
  if(a.marks)g.chopMarks=new Set(a.marks) as typeof g.chopMarks;return [...names];
 }
 /** The world has named the things we made. */
 rename(pairs:readonly [number,number][]){
  if(!pairs.length)return;const names=new Map(pairs);for(const map of this.byId.values())for(const [from,to] of names){const e=map.get(from);if(e){map.delete(from);const there=map.get(to);if(there)continue;e.id=to;map.set(to,e);}}
 }
 place(p:WorldPoses){
  const put=(k:string,ids:Float64Array,at:Float32Array,has:Uint8Array)=>{const map=this.byId.get(k);if(!map)return;for(let i=0;i<ids.length;i++){const e=map.get(ids[i]);if(!e)continue;const o=i*FEED_RULES.poseStride;for(let f=0;f<FIELDS.length;f++)if(has[i]&1<<f)e[FIELDS[f]]=at[o+f];}};
  put('units',p.people,p.peopleAt,p.peopleHas);put('wildlife',p.animals,p.animalsAt,p.animalsHas);for(const m of p.more)put(m.list,m.ids,m.at,m.has);
 }
}
