import {repairStructureReports} from './structureKnowledge';

// SAVE3: last-resort write-side repair. Every subsystem validator in persistence.ts is all-or-nothing: one stale optional record (a voyage whose boat was lost, a
// unit back-reference to a record that expired, a late-founded society missing one per-tribe record) rejected the WHOLE snapshot, so autosave refused every minute
// while the last good save went stale. When the full validator rejects a snapshot with a NAMED subsystem validator V, this module finds the smallest set of
// optional state that V rejects (records inside optional roots, optional unit/building/tribe fields) and drops only that from the SNAPSHOT (never the live game).
// Core state (units, buildings, tribes core fields, the required blank() fields) is protected: if V cannot be satisfied without touching it the save stays rejected.
type Any=any;
export interface SaveRepairTarget{kind:'root'|'unit'|'building'|'tribe';field:string;dropped:number;firstId?:number|string;sample?:string}
export interface SaveRepairEntry{validator:string;time:number;targets:SaveRepairTarget[];calls:number;ms:number;ok:boolean}
const MAX_ENTRIES=40;
/** Bounded diagnostic list (newest last), shared by the main thread; a worker ships its entries back with the autosave result. */
export const saveRepairs:SaveRepairEntry[]=[];
export function recordSaveRepair(e:SaveRepairEntry){saveRepairs.push(e);while(saveRepairs.length>MAX_ENTRIES)saveRepairs.shift();}
export function describeSaveRepair(e:SaveRepairEntry):string{
  const first=e.targets[0];
  return `[hearthwild save repair] ${e.validator}${e.ok?'':' (NOT repairable)'}: `+(first?`first offending ${first.kind} field "${first.field}" id ${first.firstId??'?'}${first.sample?' '+first.sample:''}`:'no offending record found')+` (${e.targets.length} target(s), ${e.calls} probes, ${e.ms.toFixed(0)} ms)`;
}
/** Exposes the list as window.__hearthwildSaveRepairs (browser console / a later headless capture). Safe to call anywhere. */
export function exposeSaveRepairs(){
  try{const w=globalThis as Any;if(typeof w.window==='undefined'||!w.window)return;Object.defineProperty(w.window,'__hearthwildSaveRepairs',{configurable:true,get:()=>saveRepairs.map(e=>({...e,targets:e.targets.map(t=>({...t}))}))});}catch{/* diagnostics only */}
}
const PROTECTED_ROOT=new Set(["seed","time","age","tribes","units","buildings","trees","stones","forage","fish","copper","iron","projectiles","floaters","particles","selBld","paused","speed","ended","endReason","banner","bannerT","placing","placeIssue","nextId","walkDirty","agePicks","pendingAge","event","eventT","weather","weatherT","birthT","marketT","deals","raidT","wildlife","routes","routeOffer","routeOfferT","routePopups","yearOffset","raidWave","regions","richRes","harvestDay","yieldT","worldgenVersion","worldOptions","yearLength","growthPolicy","laborPolicy","starvationAlarm","governance","skins","rulers"]);
const PROTECTED_UNIT=new Set(["id","kind","type","team","x","y","z","vx","vz","facing","hp","maxHp","speed","range","dmg","rof","cd","r","selected","order","tx","tz","job","node","target","carry","carryType","name","stature","tint","parents","ageT","maturesAt","militia","hunger","fatigue"]);
const PROTECTED_BUILDING=new Set(["id","kind","type","team","x","y","z","w","d","hp","maxHp","fabric","selected","build","queue","rally","cd"]);
const PROTECTED_TRIBE=new Set(["id","name","short","color","food","wood","stone","copper","iron","age","alive","hostile","ally","leader","csType"]);
/** Shared protection for named and generic write repairs. Legacy read recovery has its own policy. */
export function protectedWriteRepairField(root:string,field?:string):boolean {
  if(field!==undefined){
    if(root==='units')return PROTECTED_UNIT.has(field);
    if(root==='buildings')return PROTECTED_BUILDING.has(field);
    if(root==='tribes')return PROTECTED_TRIBE.has(field);
  }
  return PROTECTED_ROOT.has(root);
}
const isObj=(x:unknown):x is Record<string,Any>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const idOf=(r:Any,i:number):number|string=>{if(r&&typeof r==='object'){for(const k of ['id','unitId','boatId','team'])if(typeof r[k]==='number')return r[k];}return i;};
const brief=(r:Any)=>{try{return JSON.stringify(r).slice(0,300);}catch{return undefined;}};
type Plan={roots:Map<string,Any>;unit:Map<string,Set<number>|'all'>;building:Map<string,Set<number>|'all'>;tribe:Map<string,Set<number>|'all'>};
const stripped=(list:Any[],fields:Map<string,Set<number>|'all'>)=>{
  if(!fields.size)return list;
  return list.map((e:Any,i:number)=>{let c=e;for(const [f,w] of fields){if(e&&e[f]!==undefined&&(w==='all'||w.has(i))){if(c===e)c={...e};c[f]=undefined;}}return c;});
};
function materialize(base:Any,p:Plan):Any{
  const out={...base};
  for(const [k,v] of p.roots)out[k]=v;
  if(p.unit.size)out.units=stripped(base.units,p.unit);
  if(p.building.size)out.buildings=stripped(base.buildings,p.building);
  if(p.tribe.size)out.tribes=stripped(base.tribes,p.tribe);
  return out;
}
/** What to substitute for a dropped root: the blank() default when the field has one (the validator fills it exactly so), else undefined (absent). */
export function repairSnapshotState(s:Any,name:string,fn:(st:Any)=>boolean,blank:Record<string,Any>,limits:{maxCalls?:number;maxMs?:number}={}):SaveRepairEntry|null{
  if(!s||!Array.isArray(s.units)||!Array.isArray(s.buildings)||!Array.isArray(s.tribes))return null;     // malformed core roots: genuine corruption
  const start=Date.now(),maxCalls=limits.maxCalls??4000,maxMs=limits.maxMs??6000;let calls=0;
  const base={...s};for(const k of Object.keys(blank))if(base[k]===undefined)base[k]=structuredClone(blank[k]);
  const probe=(p:Plan)=>{if(calls>=maxCalls||Date.now()-start>maxMs)throw new Error('budget');calls++;try{return fn(materialize(base,p));}catch{return false;}};
  const emptyRoot=(k:string)=>blank[k]!==undefined?structuredClone(blank[k]):undefined;
  const plan:Plan={roots:new Map(),unit:new Map(),building:new Map(),tribe:new Map()};
  if((()=>{try{return fn(base);}catch{return false;}})())return null;       // the named validator accepts this state as it stands: the rejection came from elsewhere
  // The generic repair works per unit field. A scout's field holds many independent reports.
  if (name === 'validStructureKnowledge' && maxCalls > 0 && Date.now()-start <= maxMs) {
    const repair = repairStructureReports(base);
    if (repair) {
      const {reports, units, droppedShared, droppedCarried} = repair;
      if (!fn({...base, structureReports:reports, units})) return null;
      const targets: SaveRepairTarget[] = [];
      if (droppedShared) {
        s.structureReports = reports;
        targets.push({kind:'root', field:'structureReports', dropped:droppedShared});
      }
      if (droppedCarried) {
        s.units = units;
        targets.push({kind:'unit', field:'structureReportCargo', dropped:droppedCarried});
      }
      return {validator:name, time:s.time, targets, calls:1, ms:Date.now()-start, ok:true};
    }
  }
  // Universe of optional targets present in the state.
  const rootKeys=Object.keys(base).filter(k=>!protectedWriteRepairField(k)&&s[k]!==undefined);
  const fieldsOf=(list:Any[],prot:Set<string>)=>{const f=new Set<string>();for(const e of list)if(isObj(e))for(const k of Object.keys(e))if(!prot.has(k)&&e[k]!==undefined)f.add(k);return [...f];};
  const unitFields=fieldsOf(s.units,PROTECTED_UNIT),buildingFields=fieldsOf(s.buildings,PROTECTED_BUILDING),tribeFields=fieldsOf(s.tribes,PROTECTED_TRIBE);
  type Tgt={kind:SaveRepairTarget['kind'];field:string};
  const universe:Tgt[]=[...rootKeys.map(field=>({kind:'root' as const,field})),...unitFields.map(field=>({kind:'unit' as const,field})),...buildingFields.map(field=>({kind:'building' as const,field})),...tribeFields.map(field=>({kind:'tribe' as const,field}))];
  const strip=(t:Tgt)=>{if(t.kind==='root')plan.roots.set(t.field,emptyRoot(t.field));else plan[t.kind].set(t.field,'all');};
  const unstrip=(t:Tgt)=>{if(t.kind==='root')plan.roots.delete(t.field);else plan[t.kind].delete(t.field);};
  const targets:SaveRepairTarget[]=[];let whole:Tgt[]|null=null;
  try{
    for(const t of universe)strip(t);
    if(!probe(plan))return null;                                  // not satisfiable without touching protected (core) state: stay rejected
    // 1. minimal set of whole targets that must go (restore each one that is not needed).
    const needed:Tgt[]=[];
    for(const t of universe){unstrip(t);if(!probe(plan)){strip(t);needed.push(t);}}
    whole=[...needed];
    // 2. refine each needed target to the individual records that must go (roots first, then per-entity fields).
    const sizeOf=(t:Tgt)=>t.kind==='root'?0:0;void sizeOf;
    for(const t of needed.filter(x=>x.kind==='root')){
      const orig=s[t.field];const dropped:{id:number|string;rec:Any}[]=[];
      const refine=(items:Any[],rebuild:(kept:Any[])=>Any,recs:(i:number)=>{id:number|string;rec:Any})=>{
        const kept:Any[]=[];
        for(let i=0;i<items.length;i++){kept.push(items[i]);plan.roots.set(t.field,rebuild(kept));if(!probe(plan)){kept.pop();dropped.push(recs(i));}}
        plan.roots.set(t.field,rebuild(kept));
      };
      if(Array.isArray(orig)){refine(orig,k=>k,i=>({id:idOf(orig[i],i),rec:orig[i]}));}
      else if(isObj(orig)){
        const arrKeys=Object.keys(orig).filter(k=>Array.isArray(orig[k]));
        if(arrKeys.length){
          const shell:Record<string,Any>={...orig};for(const k of arrKeys)shell[k]=[];plan.roots.set(t.field,shell);
          if(probe(plan)){
            for(const k of arrKeys){const items=orig[k] as Any[];const kept:Any[]=[];
              const build=(kk:Any[])=>({...shell,...Object.fromEntries(arrKeys.map(x=>[x,x===k?kk:shell[x]]))});
              for(let i=0;i<items.length;i++){kept.push(items[i]);plan.roots.set(t.field,build(kept));if(!probe(plan)){kept.pop();dropped.push({id:idOf(items[i],i),rec:items[i]});}}
              shell[k]=kept;plan.roots.set(t.field,{...shell});
            }
          }else{plan.roots.set(t.field,emptyRoot(t.field));dropped.push({id:t.field,rec:orig});}
        }else{
          const keys=Object.keys(orig),kept:Record<string,Any>={};plan.roots.set(t.field,kept);
          for(const k of keys){kept[k]=orig[k];if(!probe(plan)){delete kept[k];dropped.push({id:k,rec:orig[k]});}}
          plan.roots.set(t.field,{...kept});
        }
      }else{dropped.push({id:t.field,rec:orig});plan.roots.set(t.field,emptyRoot(t.field));}
      if(dropped.length)targets.push({kind:'root',field:t.field,dropped:dropped.length,firstId:dropped[0].id,sample:brief(dropped[0].rec)});
      else{plan.roots.delete(t.field);}      // refinement found everything acceptable once the others are gone
    }
    for(const kind of ['unit','building','tribe'] as const){
      const list:Any[]=kind==='unit'?s.units:kind==='building'?s.buildings:s.tribes;
      for(const t of needed.filter(x=>x.kind===kind)){
        const keep=new Set<number>();plan[kind].set(t.field,'all');const dropped:number[]=[];
        for(let i=0;i<list.length;i++){if(list[i]?.[t.field]===undefined)continue;keep.add(i);
          const all=new Set<number>();for(let j=0;j<list.length;j++)if(list[j]?.[t.field]!==undefined&&!keep.has(j))all.add(j);
          plan[kind].set(t.field,all.size?all:new Set<number>());
          if(!probe(plan)){keep.delete(i);dropped.push(i);}
        }
        const final=new Set<number>();for(let j=0;j<list.length;j++)if(list[j]?.[t.field]!==undefined&&!keep.has(j))final.add(j);
        if(final.size)plan[kind].set(t.field,final);else plan[kind].delete(t.field);
        if(dropped.length)targets.push({kind,field:t.field,dropped:dropped.length,firstId:list[dropped[0]]?.id??dropped[0],sample:brief(list[dropped[0]]?.[t.field])});
      }
    }
    if(!probe(plan))return null;
  }catch(e){if((e as Error).message!=='budget')throw e;
    // Budget spent: drop the few lists the check needs gone, whole. Never everything optional: that would empty a village of its memory without a word.
    plan.roots.clear();plan.unit.clear();plan.building.clear();plan.tribe.clear();
    if(!whole)return null;for(const t of whole)strip(t);
    calls=-1e9;if(!probe(plan))return null;
    const entry:SaveRepairEntry={validator:name,time:typeof s.time==='number'?s.time:-1,targets:whole.map(t=>({kind:t.kind,field:t.field,dropped:1})),calls:0,ms:Date.now()-start,ok:true};
    applyPlan(s,plan);return entry;
  }
  applyPlan(s,plan);
  return {validator:name,time:typeof s.time==='number'?s.time:-1,targets,calls,ms:Date.now()-start,ok:true};
}
/** Applies the plan to the snapshot state with copy-on-write: top-level properties and unit/building/tribe elements are replaced, never mutated in place (the lists may be shared with the live game). */
function applyPlan(s:Any,p:Plan){
  for(const [k,v] of p.roots)s[k]=v;
  if(p.unit.size)s.units=stripped(s.units,p.unit);
  if(p.building.size)s.buildings=stripped(s.buildings,p.building);
  if(p.tribe.size)s.tribes=stripped(s.tribes,p.tribe);
}
/** SAVE5: ledger repair. Accounting-identity validators (wild-plant, pen pasture, pen water) reject a whole snapshot when a record is off by float dust or an unrecorded removal. Before
 * dropping any records, books the difference in the SNAPSHOT (copy-on-write; the live game and shared nodes are untouched) so the save keeps every record. Returns an entry
 * when something was changed, null when the named validator is not a ledger or nothing was out of balance. The caller re-validates; anything else still falls to the drop repair. */
export function repairLedgerSnapshot(st:Any,name:string,ledgers:{wildPlant:(s:Any)=>{fixed:number;rebuilt:number;firstId?:number;sample?:string}|null}):SaveRepairEntry|null{
  if(!st||typeof st!=='object')return null;const start=Date.now();
  const entry=(field:string,count:number,firstId?:number|string,sample?:string):SaveRepairEntry=>({validator:name,time:typeof st.time==='number'?st.time:-1,targets:[{kind:name==='validPastureState'||name==='validPenWaterState'?'building':'root',field,dropped:count,firstId,sample}],calls:0,ms:Date.now()-start,ok:true});
  if(name==='validWildPlantState'){const r=ledgers.wildPlant(st);return r?entry('forage (ledger rebalanced)',r.fixed+r.rebuilt,r.firstId,r.sample):null;}
  if(name!=='validPastureState'&&name!=='validPenWaterState'||!Array.isArray(st.buildings))return null;
  const field=name==='validPastureState'?'pasture':'penWater';let count=0,firstId:number|string|undefined,sample:string|undefined;
  const fix=(inc:number,out:number,stock:number,incKey:string,outKey:string,lossKey:string|null,r:Any)=>{   // inc-out-loss-stock=d
    const d=inc-out-(lossKey?r[lossKey]:0)-stock;
    if(d>0){if(lossKey)r[lossKey]+=d;else r[outKey]+=d;}else if(d<0){const cut=Math.min(r[outKey],-d);r[outKey]-=cut;r[incKey]+=-d-cut;}
  };
  const buildings=st.buildings.map((b:Any)=>{
    const p=b?.[field];if(!p||typeof p!=='object')return b;
    const c={...p};let bad=false;
    if(field==='pasture'){const ks=['initialFeed','feedDelivered','feedConsumed'];if(!ks.every(k=>typeof c[k]==='number'&&Number.isFinite(c[k])&&c[k]>=0)||typeof c.feed!=='number'||!Number.isFinite(c.feed))return b;
      const d=c.initialFeed+c.feedDelivered-c.feedConsumed-c.feed;if(Math.abs(d)<=1e-7*Math.max(1,c.initialFeed+c.feedDelivered))return b;bad=true;
      fix(c.initialFeed+c.feedDelivered,c.feedConsumed,c.feed,'feedDelivered','feedConsumed',null,c);}
    else{const ks=['liters','deliveredLiters','consumedLiters','lostLiters'];if(!ks.every(k=>typeof c[k]==='number'&&Number.isFinite(c[k])&&c[k]>=0))return b;
      const d=c.deliveredLiters-c.consumedLiters-c.lostLiters-c.liters;if(Math.abs(d)<=1e-7*Math.max(1,c.deliveredLiters))return b;bad=true;
      fix(c.deliveredLiters,c.consumedLiters,c.liters,'deliveredLiters','consumedLiters','lostLiters',c);}
    if(!bad)return b;count++;firstId??=b.id;sample??=`${field} of building ${b.id} was ${brief(p)}`;return {...b,[field]:c};
  });
  if(!count)return null;
  st.buildings=buildings;return entry(`${field} (ledger rebalanced)`,count,firstId,sample);
}
