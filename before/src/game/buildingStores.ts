import {localStoreCapacity,tierOf} from './buildingTraits';
import {ITEM_KINDS,PRODUCTION_RECIPES,type ItemKind,type ItemStock} from './production';
import type {Game} from './sim';import type {Building} from './types';
/** Per-building input/output buffers (ECO-07 / package 2.1).
 *  A workplace keeps a small local stock: staged inputs for an actual pending order, and finished goods waiting for a carrier.
 *  Goods are conserved: they move between the village store (tribe.items) and a buffer, never appear or vanish.
 *  Only durable goods are buffered; perishables, aged cereals and metals keep their existing village-store paths.
 *  Carriers are abstracted (no walking): an available adult hauls a few units per haul, a few hauls per review. */
export type BuildingStore={id:number;inputs:ItemStock;outputs:ItemStock;/** Recipe last started here; drives which inputs get staged. */recipe?:string};
export type BuildingStoreState={version:1;stores:BuildingStore[];nextReview?:number};
export const BUILDING_STORE_RULES={reviewSeconds:2,haulUnits:4,maxHaulsPerReview:3} as const;
const UNBUFFERED=new Set<string>(['flour','rawMeat','rawHide','cleanHide','grainSheaves','roughGrain','straw','chaff','paddedArmor','greenMalt','copperMetal','ironMetal','coins','pottery','basket']);
export const bufferable=(k:string)=>!UNBUFFERED.has(k)&&(ITEM_KINDS as readonly string[]).includes(k);
const sum=(s:ItemStock)=>Object.values(s).reduce((n,v)=>n+(v||0),0);
const EPS=1e-9;
function stateOf(g:Game,create:boolean){return create?(g.state.buildingStores??={version:1,stores:[]}):g.state.buildingStores;}
export function buildingStore(g:Game,id:number,create=false):BuildingStore|undefined{const s=stateOf(g,create);if(!s)return undefined;let st=s.stores.find(x=>x.id===id);if(!st&&create){st={id,inputs:{},outputs:{}};s.stores.push(st);}return st;}
export function bufferedInput(g:Game,id:number,kind:ItemKind){return buildingStore(g,id)?.inputs[kind]||0;}
/** Units of a kind a workplace can start with: its own buffer plus the village store. */
export function availableInput(g:Game,b:Building,kind:ItemKind){
 if(kind==='ironMetal')return g.tribe(b.team).iron;
 if(kind==='copperMetal')return g.tribe(b.team).copper;
 return (g.tribe(b.team).items?.[kind]||0)+(b.team===0?bufferedInput(g,b.id,kind):0);}
/** Pay a batch's item inputs: the local buffer first, then the village store. Returns the part taken from the village store. */
export function takeBatchInputs(g:Game,b:Building,kind:ItemKind,n:number){const st=b.team===0?buildingStore(g,b.id):undefined;let local=0;if(st){local=Math.min(n,st.inputs[kind]||0);if(local>0){st.inputs[kind]=(st.inputs[kind]||0)-local;if(st.inputs[kind]!<=EPS)delete st.inputs[kind];}}return n-local;}
export function noteRecipe(g:Game,b:Building,recipe:string){if(b.team!==0)return;const st=buildingStore(g,b.id,true)!;st.recipe=recipe;}
/** Finished goods go to the workplace's output buffer while it has room; the rest goes to the village store. Returns the amount kept here. */
export function bufferOutput(g:Game,b:Building|undefined,kind:string,n:number){if(!b||b.team!==0||!(n>0)||!bufferable(kind)||b.hp<=0)return 0;const cap=localStoreCapacity(b).outputs,st=buildingStore(g,b.id,true)!,room=Math.floor(cap-sum(st.outputs)+EPS),kept=Math.min(Math.floor(n),Math.max(0,room));if(kept>0)st.outputs[kind as ItemKind]=(st.outputs[kind as ItemKind]||0)+kept;return kept;}
export type StoreCue='full'|'starved'|'ok';
export function buildingStoreReport(g:Game,b:Building){
 const cap=localStoreCapacity(b),st=buildingStore(g,b.id),inputs=st?.inputs||{},outputs=st?.outputs||{},inHeld=sum(inputs),outHeld=sum(outputs);
 const r=st?.recipe?PRODUCTION_RECIPES[st.recipe as keyof typeof PRODUCTION_RECIPES]:undefined;
 let starved=false;if(r)for(const[k,n]of Object.entries(r.inputs))if(availableInput(g,b,k as ItemKind)+EPS<(n||0))starved=true;
 const cue:StoreCue=outHeld>=cap.outputs&&cap.outputs>0?'full':starved?'starved':'ok';
 return{inputs:{...inputs},outputs:{...outputs},inputsHeld:inHeld,outputsHeld:outHeld,inputsCapacity:cap.inputs,outputsCapacity:cap.outputs,cue,tier:tierOf(b)};
}
function carriers(g:Game,team:number){let n=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!u.militia&&u.productionProjectId===undefined&&(u.order==='idle'||u.order==='hold')&&!(u.carry>0)&&!u.itemCargo)n++;return n;}
function deliver(g:Game,team:number,kind:ItemKind,n:number){const items=g.tribe(team).items??={};items[kind]=(items[kind]||0)+n;}
export function ownsLiveBufferSite(g:Game,site:number,team:number){
 return g.state.buildings.some(b=>b.id===site&&b.team===team&&b.hp>0);
}
/** Settle only an explicit recycle of a standing site. Clearing old debris
 * also marks a building as dismantled, so the flag cannot authorize a refund. */
export function recycleBuildingStore(g:Game,b:Building){
 const stores=g.state.buildingStores?.stores;
 if(!stores||b.hp<=0)return;
 const index=stores.findIndex(store=>store.id===b.id);
 if(index<0)return;
 const [store]=stores.splice(index,1);
 for(const stock of [store.inputs,store.outputs]){
  for(const kind of Object.keys(stock) as ItemKind[]){
   const amount=stock[kind]??0;
   if(amount>0)deliver(g,b.team,kind,amount);
  }
 }
}
/** Reviewed every few sim seconds, never per unit per tick; cost is proportional to buildings that hold a buffer. */
export function tickBuildingStores(g:Game){
 const s=g.state.buildingStores;if(!s||!s.stores.length)return;if(g.state.time<(s.nextReview||0))return;s.nextReview=g.state.time+BUILDING_STORE_RULES.reviewSeconds;
 const haulsByTeam=new Map<number,number>(),keep:BuildingStore[]=[];
 for(const st of s.stores){const b=g.state.buildings.find(x=>x.id===st.id);
  if(!b||b.hp<=0){
   // Retain surviving goods for future recovery. Legacy orphan buffers have
   // no transferable ownership or location; do not invent either on load.
   if(sum(st.inputs)>0||sum(st.outputs)>0)keep.push(st);
   continue;
  }
  // Goods in an intact site's buffer follow the site. Only the current
  // owner's available carriers can move them into communal stock.
  const team=b.team;
  let hauls=haulsByTeam.get(team)??Math.min(BUILDING_STORE_RULES.maxHaulsPerReview,carriers(g,team));
  if(hauls>0&&sum(st.outputs)>0){let budget=BUILDING_STORE_RULES.haulUnits;for(const k of Object.keys(st.outputs) as ItemKind[]){const take=Math.min(budget,st.outputs[k]||0);if(take<=0)continue;st.outputs[k]=(st.outputs[k]||0)-take;if(st.outputs[k]!<=EPS)delete st.outputs[k];deliver(g,team,k,take);budget-=take;if(budget<=0)break;}hauls--;}
  // A finished order must not take another batch's inputs out of general
  // stock. Deliver only against a real pending order; return legacy leftovers.
  else if(hauls>0&&g.finished(b)){
   const order=team===0?g.state.batchOrders?.find(o=>o.site===b.id):undefined;
   const demand:ItemStock=order?PRODUCTION_RECIPES[order.recipe].inputs:{};
   let budget=BUILDING_STORE_RULES.haulUnits;
   for(const k of Object.keys(st.inputs) as ItemKind[]){
    const held=st.inputs[k]||0,back=Math.min(budget,held-(demand[k]||0));
    if(back<=0)continue;
    deliver(g,team,k,back);st.inputs[k]=held-back;
    if(st.inputs[k]!<=EPS)delete st.inputs[k];
    budget-=back;if(budget<=EPS)break;
   }
   if(budget<BUILDING_STORE_RULES.haulUnits)hauls--;
   else if(order){
    const items=g.tribe(team).items??={};st.recipe=order.recipe;
    for(const k of Object.keys(demand) as ItemKind[]){
     if(!bufferable(k))continue;
     const n=Math.min((demand[k]||0)-(st.inputs[k]||0),Math.floor(items[k]||0),budget,Math.floor(localStoreCapacity(b).inputs-sum(st.inputs)+EPS));
     if(n<=0)continue;
     items[k]=(items[k]||0)-n;st.inputs[k]=(st.inputs[k]||0)+n;
     hauls--;break;
    }
   }
  }
  haulsByTeam.set(team,hauls);
  if(sum(st.inputs)>0||sum(st.outputs)>0||st.recipe)keep.push(st);}
 s.stores=keep;
}
export function validBuildingStores(st:{buildingStores?:unknown;buildings:Building[]}){
 const s=st.buildingStores as BuildingStoreState|undefined;if(s===undefined)return true;if(!s||s.version!==1||!Array.isArray(s.stores)||s.stores.length>4096)return false;
 const ok=(o:unknown)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o as object).every(([k,n])=>(ITEM_KINDS as readonly string[]).includes(k)&&typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e6);
 const seen=new Set<number>();for(const x of s.stores){if(!x||!Number.isInteger(x.id)||seen.has(x.id)||!ok(x.inputs)||!ok(x.outputs)||x.recipe!==undefined&&typeof x.recipe!=='string')return false;seen.add(x.id);}
 return true;
}
