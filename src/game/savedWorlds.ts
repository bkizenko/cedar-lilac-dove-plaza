/** Independent durable copies. Neither a campaign autosave nor a Lab run can overwrite them. */
import {SAVE_KEY} from './constants';
import {parseStoredSave} from './storageCodec';
import {validateGameSave} from './persistence';
import {saveStorage} from './saveStore';
type Store=Pick<typeof saveStorage,'getItem'|'setItem'|'verifyDurable'>;
export type SavedWorld={id:string;name:string;seed:number;time:number;savedAt:number;source:'lab'|'campaign'};
const index=SAVE_KEY+':worlds';
const slot=(id:string)=>SAVE_KEY+':world:'+id;
export function savedWorlds(store:Store=saveStorage):SavedWorld[]{
 const raw=store.getItem(index);if(!raw)return [];
 const list=JSON.parse(raw);if(!Array.isArray(list)||list.some(x=>!x||typeof x.id!=='string'||typeof x.name!=='string'||!Number.isFinite(x.seed)||!Number.isFinite(x.time)||!Number.isFinite(x.savedAt)))throw new Error('Saved worlds catalogue is unreadable; existing copies are kept.');
 return list;
}
export async function archiveWorld(raw:string,source:SavedWorld['source'],name?:string,store:Store=saveStorage):Promise<SavedWorld>{
 const snapshot=parseStoredSave(raw);validateGameSave(snapshot);
 const {state}=snapshot as {state:{seed:number;time:number}};
 savedWorlds(store);
 const id=globalThis.crypto.randomUUID();
 const entry:SavedWorld={id,name:name?.trim().slice(0,80)||`${source==='lab'?'Test Lab':'Village'} · ${state.seed}`,seed:state.seed,time:state.time,savedAt:Date.now(),source};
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
 const snapshot=parseStoredSave(raw);validateGameSave(snapshot);return snapshot;
}
