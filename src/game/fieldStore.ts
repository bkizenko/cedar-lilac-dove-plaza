/** The battle field runs the whole game, which reads and writes stores in the browser. On that page those stores are a sheet of scratch paper:
 * everything the page asks for is kept in memory and gone when it closes. His village, its copies and his settings are never read or written.
 * This must be the first import of the page, and the field does not open unless the swap is proven (`fieldStoreSafe`). */
export const isFieldPage=(search:string)=>new URLSearchParams(search).get('sandbox')==='battle';
class ScratchStorage{
 private data=new Map<string,string>();
 get length(){return this.data.size;}
 key(i:number){return [...this.data.keys()][i]??null;}
 getItem(k:string){return this.data.get(String(k))??null;}
 setItem(k:string,v:string){this.data.set(String(k),String(v));}
 removeItem(k:string){this.data.delete(String(k));}
 clear(){this.data.clear();}
}
type Win={localStorage?:unknown;sessionStorage?:unknown;indexedDB?:unknown;caches?:unknown};
const swapped=new WeakSet<object>();
/** Put scratch stores in the place of the real ones. True only when the real ones can no longer be reached by name. */
export function useScratchStores(w:Win&object):boolean{
 if(swapped.has(w))return true;
 try{
  const local=new ScratchStorage(),session=new ScratchStorage();
  // indexedDB undefined: every reader in the game already treats that as "large saves unavailable".
  for(const [name,value] of [['localStorage',local],['sessionStorage',session],['indexedDB',undefined],['caches',undefined]] as const)
   Object.defineProperty(w,name,{value,configurable:false,writable:false,enumerable:true});
  if(w.localStorage!==local||w.sessionStorage!==session||w.indexedDB!==undefined||w.caches!==undefined)return false;
  swapped.add(w);return true;
 }catch{return false;}
}
export const fieldStoreSafe=()=>typeof window!=='undefined'&&swapped.has(window);
if(typeof window!=='undefined'&&typeof location!=='undefined'&&isFieldPage((window as unknown as {__hwSearch?:string}).__hwSearch??location.search))useScratchStores(window as unknown as Win);
