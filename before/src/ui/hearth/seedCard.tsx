import {useState} from 'react';
import {Copy,Star,Trash2,Pencil,Check,X} from 'lucide-react';
import type {Engine} from '@/game/engine';
import {addFavourite,applyFavourite,defaultSeedName,favouriteFromState,findFavourite,loadFavourites,parseSeedInput,removeFavourite,renameFavourite,saveFavourites,sizeName,withSeed,type FavouriteSeed} from '@/game/favouriteSeeds';
import type {StartOptions} from '@/game/startOptions';
import {PRESETS} from '@/game/mapgen/presets';

/** Favourite seeds (profile level, saved on this device). A favourite recreates the MAP and the rivals placed from it, not the playthrough. */
export const SEED_NOTE='A saved seed recreates the map, its rivals and its peoples. It does not replay this game: your choices and the clock start fresh.';
const mapName=(p:string)=>p==='random'?'Surprise map':PRESETS[p as keyof typeof PRESETS]?.name??p;
const copyText=async(t:string)=>{try{await navigator.clipboard.writeText(t);return true;}catch{try{const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();const ok=document.execCommand('copy');a.remove();return ok;}catch{return false;}}};
const detail=(f:FavouriteSeed)=>`${mapName(f.preset)} · ${sizeName(f.size)}`;

/** Save the seed of the game now loaded (live, or just loaded from Continue). Name editable. */
export function SaveSeedRow({engine,onSaved}:{engine:Engine|null;onSaved?:(l:FavouriteSeed[])=>void}){
 const st=engine?.game.state as never,base=favouriteFromState(st);
 const [name,setName]=useState(''),[msg,setMsg]=useState(''),[,bump]=useState(0);
 if(!base)return <p className="hw-sub">No seed for this world.</p>;
 const shown=name||base.name,list=loadFavourites(),has=!!findFavourite(list,base);
 const save=()=>{const f=favouriteFromState(st,{name:name||undefined});if(!f)return;const next=addFavourite(loadFavourites(),f);setMsg(saveFavourites(next)?(has?'Updated in your saved seeds.':'Saved. Find it under Saved seeds on the New game screen.'):'Could not save on this device.');onSaved?.(next);bump(n=>n+1);};
 return <div className="hw-seed-save">
  <label className="hw-seed-name">Name<input type="text" aria-label="Seed name" value={shown} maxLength={60} onChange={e=>setName(e.target.value)}/></label>
  <div className="hw-row"><button type="button" className="hw-btn-wide" data-save-seed onClick={save}><Star size={18} aria-hidden/>{has?'Saved · update name':'Save this seed'}</button></div>
  {msg&&<p className="hw-sub" role="status">{msg}</p>}
 </div>;
}
/** Menu > Game: the seed of this world, Copy, and Save this seed. */
export function SeedCard({engine}:{engine:Engine|null}){
 const [copied,setCopied]=useState(false);
 const seed=engine?.game.state.seed;
 return <section className="hw-card" aria-label="World seed"><h3>World seed</h3>
  <div className="hw-chips"><span className="hw-chip" data-seed-value>Seed {seed??'unknown'}</span>
   <button type="button" className="hw-btn-wide" disabled={seed===undefined} onClick={()=>void copyText(String(seed)).then(ok=>{setCopied(ok);setTimeout(()=>setCopied(false),1800);})}><Copy size={18} aria-hidden/>{copied?'Copied':'Copy'}</button></div>
  <SaveSeedRow engine={engine}/>
  <p className="hw-sub">{SEED_NOTE}</p>
 </section>;
}
/** New game screen: a collapsed 'Saved seeds' line. Pick (sets seed, size, map type, people and start site), rename, delete, enter a seed, and the seed of the game now loaded. */
export function SavedSeedsLine({engine,value,onChange}:{engine:Engine|null;value:StartOptions;onChange:(o:StartOptions)=>void}){
 const [list,setList]=useState<FavouriteSeed[]>(()=>loadFavourites());
 const [editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState(''),[typed,setTyped]=useState(''),[bad,setBad]=useState(false);
 const commit=(next:FavouriteSeed[])=>{setList(next);saveFavourites(next);};
 const last=engine?favouriteFromState(engine.game.state as never):null;
 const lastSaved=last?!!findFavourite(list,last):false;
 const useTyped=()=>{const n=parseSeedInput(typed);if(n===null){setBad(true);return;}setBad(false);onChange(withSeed(value,n));setTyped('');};
 return <details className="hw-seeds" data-saved-seeds>
  <summary>Saved seeds{list.length?` (${list.length})`:''}{value.seed!==undefined?` · using seed ${value.seed}`:' · Random seed'}</summary>
  <div className="hw-seeds-body">
   <p className="hw-start-note">{SEED_NOTE}</p>
   {value.seed!==undefined&&<p className="hw-seed-using"><span className="hw-chip">Using seed {value.seed}</span><button type="button" className="hw-seed-btn" onClick={()=>onChange(withSeed(value,null))}>Use a new random seed</button></p>}
   {last&&<div className="hw-seed-last"><span>Last game: <b>seed {last.seed}</b> · {detail(last)}</span>
    <span className="hw-row"><button type="button" className="hw-seed-btn" onClick={()=>onChange(applyFavourite(value,last))}>Use this seed</button><button type="button" className="hw-seed-btn" disabled={lastSaved} data-save-last onClick={()=>commit(addFavourite(list,{...last,name:defaultSeedName(last.seed,last.size,last.skin)}))}>{lastSaved?'Saved':'Save seed of this game'}</button></span></div>}
   {list.length===0&&<p className="hw-start-note">Nothing saved yet. Save a seed from Menu, Game, while you play a world you like.</p>}
   <ul className="hw-seed-list">{list.map(f=><li key={f.id} className={value.seed===f.seed&&value.size===f.size?'is-on':''}>
    {editing===f.id?<span className="hw-seed-edit"><input type="text" aria-label="Rename saved seed" value={draft} maxLength={60} autoFocus onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){commit(renameFavourite(list,f.id,draft));setEditing(null);}if(e.key==='Escape'){e.stopPropagation();setEditing(null);}}}/>
     <button type="button" className="hw-seed-btn" aria-label="Save name" onClick={()=>{commit(renameFavourite(list,f.id,draft));setEditing(null);}}><Check size={16}/></button><button type="button" className="hw-seed-btn" aria-label="Cancel rename" onClick={()=>setEditing(null)}><X size={16}/></button></span>
    :<><button type="button" className="hw-seed-pick" onClick={()=>onChange(applyFavourite(value,f))} title="Use this seed, map type, size and people for the new game"><b>{f.name}</b><small>{detail(f)}</small></button>
     <button type="button" className="hw-seed-btn" aria-label={`Rename ${f.name}`} onClick={()=>{setEditing(f.id);setDraft(f.name);}}><Pencil size={16}/></button>
     <button type="button" className="hw-seed-btn" aria-label={`Delete ${f.name}`} onClick={()=>commit(removeFavourite(list,f.id))}><Trash2 size={16}/></button></>}
   </li>)}</ul>
   <label className="hw-seed-enter">Enter a seed<span><input type="text" inputMode="numeric" aria-label="Enter a seed" placeholder="for example 1234567" value={typed} onChange={e=>{setTyped(e.target.value);setBad(false);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();useTyped();}}}/><button type="button" className="hw-seed-btn" onClick={useTyped}>Use</button></span></label>
   {bad&&<p className="hw-start-error" role="status">A seed is a whole number, for example 1234567.</p>}
  </div>
 </details>;
}
