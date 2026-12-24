/** Independent durable copies. Neither a campaign autosave nor a Lab run can overwrite them. */
import {SAVE_KEY} from './constants';
import {parseStoredSave} from './storageCodec';
import {validateGameSave,checkOpenable} from './persistence';
import {saveStorage} from './saveStore';
type Store=Pick<typeof saveStorage,'getItem'|'setItem'|'verifyDurable'>;
export type SavedWorld={id:string;name:string;seed:number;time:number;savedAt:number;source:'lab'|'campaign';/** the other half of a game that spans two worlds: never cleared away */pin?:true};
const index=SAVE_KEY+':worlds';
const slot=(id:string)=>SAVE_KEY+':world:'+id;
export function savedWorlds(store:Store=saveStorage):SavedWorld[]{
 const raw=store.getItem(index);if(!raw)return [];
 const list=JSON.parse(raw);if(!Array.isArray(list)||list.some(x=>!x||typeof x.id!=='string'||typeof x.name!=='string'||!Number.isFinite(x.seed)||!Number.isFinite(x.time)||!Number.isFinite(x.savedAt)))throw new Error('Saved worlds catalogue is unreadable; existing copies are kept.');
 return list;
}
export async function archiveWorld(raw:string,source:SavedWorld['source'],name?:string,store:Store=saveStorage,pin=false):Promise<SavedWorld>{
 const snapshot=parseStoredSave(raw);validateGameSave(snapshot);
 const {state}=snapshot as {state:{seed:number;time:number}};
 savedWorlds(store);
 const id=globalThis.crypto.randomUUID();
 const entry:SavedWorld={id,name:name?.trim().slice(0,80)||`${source==='lab'?'Test Lab':'Village'} · ${state.seed}`,seed:state.seed,time:state.time,savedAt:Date.now(),source,...(pin?{pin:true as const}:{})};
 store.setItem(slot(id),raw);
 if(!await store.verifyDurable(slot(id),raw))throw new Error('Could not confirm the saved world on disk. Your active world was kept.');
 const catalogue=JSON.stringify([entry,...savedWorlds(store)]);
 store.setItem(index,catalogue);
 if(!await store.verifyDurable(index,catalogue))throw new Error('Saved world catalogue could not be confirmed on disk.');
 if(store===saveStorage)saveStorage.releaseArchive(slot(id));
 return entry;
}
export async function openSavedWorld(id:string,store=saveStorage):Promise<unknown>{
 if(!savedWorlds(store).some(x=>x.id===id))throw new Error('Unknown saved world.');
 const raw=await store.readArchive(slot(id));
 if(!raw)throw new Error('Saved world is missing. The active world was kept.');
 const snapshot=parseStoredSave(raw);checkOpenable(snapshot);return snapshot;
}

type ArchiveStore=Store&Pick<typeof saveStorage,'readArchive'|'removeItem'|'flush'>;
export type ArchiveRanking='people'|'bytes'|'recent';
export async function reviewArchives(by:ArchiveRanking,store:ArchiveStore=saveStorage){
 const before=store.getItem(index),list=savedWorlds(store);
 if(new Set(list.map(w=>w.id)).size!==list.length)throw Error('Duplicate world IDs. No changes made.');
 const rows=[];
 for(const w of list){
  const raw=await store.readArchive(slot(w.id));
  if(!raw)throw Error('Missing world '+w.name+'. No changes made.');
  const data=parseStoredSave(raw) as {state:{units:{team:number;hp:number;type:string}[];seed:number}};
  if(data.state.seed!==w.seed||!Array.isArray(data.state.units))throw Error('Cannot identify '+w.name+'. No changes made.');
  const people=data.state.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='leader').length;
  rows.push({...w,people,bytes:new Blob([raw]).size});
 }
 if(before!==store.getItem(index))throw Error('Saved worlds changed. Review again.');
 rows.sort((a,b)=>(by==='people'?b.people-a.people:by==='bytes'?b.bytes-a.bytes:0)||b.savedAt-a.savedAt);
 return {before,rows,by};
}
export async function keepThree(review:Awaited<ReturnType<typeof reviewArchives>>,store:ArchiveStore=saveStorage){
 const current=await reviewArchives(review.by,store);
 if(!current.before||current.rows.length<=3||JSON.stringify(review)!==JSON.stringify(current)||store.getItem(index)!==current.before)
  throw Error('Selection changed. Review again.');
 const keep=new Set(current.rows.filter((w,i)=>i<3||w.pin).map(w=>w.id));
 const catalogue=JSON.stringify(savedWorlds(store).filter(w=>keep.has(w.id)));
 store.setItem(index,catalogue);
 if(!await store.verifyDurable(index,catalogue)||store.getItem(index)!==catalogue)throw Error('Could not verify catalogue. No world files removed.');
 for(const w of current.rows)if(!keep.has(w.id))store.removeItem(slot(w.id));
 await store.flush();
 for(const w of current.rows)if(!keep.has(w.id)&&await store.readArchive(slot(w.id))!==null)throw Error('A removed archive is still present.');
 return current.rows.length-keep.size;
}
