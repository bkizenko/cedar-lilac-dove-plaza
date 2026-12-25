import type {Game} from './sim';
/** The world can run away from the page (simulation.worker.ts), and the page then shows a copy. This is how the copy follows: after a step every place of the people and animals, as plain numbers; now and then what else
 * changed, field by field. Nothing is sent twice, and what the state holds twice (the tree a person fells is also in the list of trees) is sent as a reference, so that the copy is knotted together like the original. */
export const FEED_RULES=Object.freeze({/** numbers that creep all the time and are read by nobody at a glance; sent every so many passes, or at once when they jump */driftPasses:8,driftJump:.02,
 drift:{units:['ageT','fatigue','coldSeconds','thirstSeconds','gatherT','hunger'],buildings:['maintenance','hp'],wildlife:['wanderT','hunger'],trees:['regenT','pressure','rich'],forage:['pressure','amount'],fish:['pressure','amount']} as Record<string,readonly string[]>,
 /** x, y, z, facing, stride, vx, vz */poseStride:7});
const POSED:Record<string,ReadonlySet<string>>={units:new Set(['x','y','z','facing','stride','vx','vz']),wildlife:new Set(['x','y','z','facing','stride','vx','vz'])};
const FIELDS=['x','y','z','facing','stride','vx','vz'] as const;
type Thing=Record<string,unknown>&{id:number};
/** What travels. A reference is {$r:[list,id]}; a value that is itself an object with $-keys never occurs in the state. */
type Sent=unknown;
export type WorldPoses={people:Float64Array;animals:Float64Array;peopleAt:Float32Array;animalsAt:Float32Array;/** which kinds of numbers an entity really has, as bits */peopleHas:Uint8Array;animalsHas:Uint8Array};
export type ListChange={/** ids in order, when somebody came, went or moved in the list */order?:Float64Array;/** [id, new values, names of fields that are gone] */things?:[number,Record<string,Sent>,string[]?][]};
export type WorldChange={lists:Record<string,ListChange>;/** single values */values:Record<string,Sent>;/** objects, by field */parts:Record<string,Record<string,Sent>>;goneParts?:[string,string][];goneValues?:string[];
 grids:Partial<Record<'vision'|'territory'|'territoryStrength',ArrayBufferView>>;waterY:number;camps?:Sent;marks?:number[];looted?:number[]};
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&!ArrayBuffer.isView(v)&&!(v instanceof Map)&&!(v instanceof Set);
const isList=(v:unknown):v is Thing[]=>Array.isArray(v)&&v.length>0&&v.every(e=>e&&typeof e==='object'&&!Array.isArray(e)&&typeof (e as Thing).id==='number');
/** Game grids the page draws and reads. */
const GRIDS=['vision','territory','territoryStrength'] as const;

export class WorldFeed{
 private home=new Map<object,[string,number]>();private lists=new Set<string>();private shadow=new Map<string,Map<number,Record<string,Sent>>>();private order=new Map<string,Float64Array>();
 private values:Record<string,Sent>={};private parts:Record<string,Record<string,Sent>>={};private grids:Record<string,ArrayBufferView>={};private camps:Sent=undefined;private marks='';private loot='';private pass=0;
 private g:Game;
 constructor(g:Game){this.g=g;}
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
 changes():WorldChange{
  const g=this.g,S=g.state as unknown as Record<string,unknown>,out:WorldChange={lists:{},values:{},parts:{},grids:{},waterY:g.world.waterY},slow=this.pass++%FEED_RULES.driftPasses===0;this.find();
  for(const k in S){const v=S[k];
   if(this.lists.has(k)&&Array.isArray(v)){this.list(k,v as Thing[],out,slow);continue;}
   if(this.shadow.has(k)){this.shadow.delete(k);this.order.delete(k);}
   if(plain(v)&&!this.home.has(v)){
    if(k in this.values){delete this.values[k];}const old=this.parts[k];let d:Record<string,Sent>|null=old?null:{};const s=old??(this.parts[k]={});
    for(const f in v)if(!(f in s)||!this.same(v[f],s[f])){(d??={})[f]=s[f]=this.pack(v[f]);}for(const f in s)if(!(f in v)){delete s[f];(out.goneParts??=[]).push([k,f]);}if(d)out.parts[k]=d;
   }else{if(k in this.parts)delete this.parts[k];if(!(k in this.values)||!this.same(v,this.values[k]))out.values[k]=this.values[k]=this.pack(v);}
  }
  for(const k of [...Object.keys(this.values),...Object.keys(this.parts),...this.shadow.keys()])if(!(k in S)){delete this.values[k];delete this.parts[k];this.shadow.delete(k);this.order.delete(k);this.lists.delete(k);(out.goneValues??=[]).push(k);}
  for(const k of GRIDS){const v=g[k] as unknown as ArrayBufferView|undefined;if(v&&!(this.grids[k]&&this.same(v,this.grids[k])))out.grids[k]=this.grids[k]=(v as Uint8Array).slice();}
  if(!this.same(g.world.camps,this.camps))out.camps=this.camps=this.pack(g.world.camps);
  const marks=[...g.chopMarks],loot=[...g.looted],mk=marks.join(),lk=loot.join();if(mk!==this.marks||this.pass===1){this.marks=mk;out.marks=marks;}if(lk!==this.loot||this.pass===1){this.loot=lk;out.looted=loot;}
  return out;
 }
 private list(k:string,list:Thing[],out:WorldChange,slow:boolean){
  let shadow=this.shadow.get(k);if(!shadow)this.shadow.set(k,shadow=new Map());const change:ListChange={},posed=POSED[k],drift=FEED_RULES.drift[k],things:NonNullable<ListChange['things']>=[];
  const old=this.order.get(k);if(!old||old.length!==list.length||list.some((e,i)=>e.id!==old[i])){change.order=Float64Array.from(list,e=>e.id);this.order.set(k,change.order.slice());const here=new Set<number>();for(const e of list)here.add(e.id);for(const id of shadow.keys())if(!here.has(id))shadow.delete(id);}
  for(const e of list){let s=shadow.get(e.id),d:Record<string,Sent>|null=null,gone:string[]|undefined;const fresh=!s;if(!s)shadow.set(e.id,s={});
   for(const f in e){const v=e[f];if(v===s[f]&&(v!==undefined||f in s))continue;if(!fresh&&posed?.has(f)&&f in s)continue;
    if(typeof v==='number'&&typeof s[f]==='number'&&!slow&&drift?.includes(f)&&Math.abs(v-(s[f] as number))<=Math.max(1e-6,Math.abs(s[f] as number)*FEED_RULES.driftJump))continue;
    if(f in s&&this.same(v,s[f]))continue;(d??={})[f]=s[f]=this.pack(v);}
   for(const f in s)if(!(f in e)){delete s[f];(gone??=[]).push(f);}
   if(d||gone||fresh)things.push(gone?[e.id,d??{},gone]:[e.id,d??{}]);
  }
  if(things.length)change.things=things;if(change.order||change.things)out.lists[k]=change;
 }
 /** Where everybody is after this step. */
 poses():WorldPoses{
  const S=this.g.state,at=(list:readonly unknown[])=>{const n=list.length,ids=new Float64Array(n),p=new Float32Array(n*FEED_RULES.poseStride),has=new Uint8Array(n);for(let i=0;i<n;i++){const e=list[i] as Thing,o=i*FEED_RULES.poseStride;ids[i]=e.id;let bits=0;for(let f=0;f<FIELDS.length;f++){const v=e[FIELDS[f]];if(typeof v==='number'){p[o+f]=v;bits|=1<<f;}}has[i]=bits;}return{ids,p,has};};
  const u=at(S.units),w=at(S.wildlife??[]);return{people:u.ids,peopleAt:u.p,peopleHas:u.has,animals:w.ids,animalsAt:w.p,animalsHas:w.has};
 }
}
/** The page's side: a real Game, opened from the same save, whose state is written over and never stepped. Its things keep their identity from one message to the next. */
export class WorldMirror{
 readonly game:Game;private byId=new Map<string,Map<number,Thing>>();
 constructor(game:Game){this.game=game;for(const [k,v] of Object.entries(game.state as unknown as Record<string,unknown>))if(isList(v))this.byId.set(k,new Map(v.map(e=>[e.id,e])));}
 private open(v:Sent):unknown{
  if(typeof v!=='object'||v===null||ArrayBuffer.isView(v))return v;if(Array.isArray(v)){for(let i=0;i<v.length;i++){const x=v[i];if(typeof x==='object'&&x!==null)v[i]=this.open(x);}return v;}
  const r=(v as {$r?:[string,number]}).$r;if(r)return this.byId.get(r[0])?.get(r[1])??null;const m=(v as {$m?:unknown[]}).$m;if(m)return new Map(this.open(m) as [unknown,unknown][]);const s=(v as {$s?:unknown[]}).$s;if(s)return new Set(this.open(s) as unknown[]);
  const o=v as Record<string,unknown>;for(const k in o){const x=o[k];if(typeof x==='object'&&x!==null)o[k]=this.open(x);}return o;
 }
 /** Returns the names of what changed. */
 apply(c:WorldChange):Set<string>{
  const g=this.game,S=g.state as unknown as Record<string,unknown>,touched=new Set<string>();
  // First everybody has to be there, then things can point at each other.
  for(const [k,l] of Object.entries(c.lists)){touched.add(k);let map=this.byId.get(k);if(!map)this.byId.set(k,map=new Map());if(l.order){const next=Array.from(l.order,id=>{let e=map!.get(id);if(!e)map!.set(id,e={id});return e;}),list=Array.isArray(S[k])?S[k] as Thing[]:(S[k]=[] as Thing[]) as Thing[];list.length=0;for(const e of next)list.push(e);if(map.size>next.length){const here=new Set(l.order);for(const id of map.keys())if(!here.has(id))map.delete(id);}}}
  for(const [k,l] of Object.entries(c.lists)){const map=this.byId.get(k)!;for(const [id,d,gone] of l.things??[]){const e=map.get(id);if(!e)continue;for(const f in d)e[f]=this.open(d[f]);if(gone)for(const f of gone)delete e[f];}}
  for(const k in c.values){S[k]=this.open(c.values[k]);this.byId.delete(k);touched.add(k);}
  for(const k in c.parts){const d=c.parts[k];let o=S[k] as Record<string,unknown>;if(!plain(o))S[k]=o={};for(const f in d)o[f]=this.open(d[f]);touched.add(k);}
  for(const [k,f] of c.goneParts??[]){delete (S[k] as Record<string,unknown>)[f];touched.add(k);}for(const k of c.goneValues??[]){delete S[k];this.byId.delete(k);touched.add(k);}
  for(const k of GRIDS){const v=c.grids[k];if(v){(g as unknown as Record<string,unknown>)[k]=v;touched.add(k);}}
  g.world.waterY=c.waterY;if(c.camps)g.world.camps=this.open(c.camps) as typeof g.world.camps;if(c.marks)g.chopMarks=new Set(c.marks) as typeof g.chopMarks;if(c.looted)g.looted=new Set(c.looted) as typeof g.looted;
  return touched;
 }
 place(p:WorldPoses){
  const put=(k:string,ids:Float64Array,at:Float32Array,has:Uint8Array)=>{const map=this.byId.get(k);if(!map)return;for(let i=0;i<ids.length;i++){const e=map.get(ids[i]);if(!e)continue;const o=i*FEED_RULES.poseStride;for(let f=0;f<FIELDS.length;f++)if(has[i]&1<<f)e[FIELDS[f]]=at[o+f];}};
  put('units',p.people,p.peopleAt,p.peopleHas);put('wildlife',p.animals,p.animalsAt,p.animalsHas);
 }
}
