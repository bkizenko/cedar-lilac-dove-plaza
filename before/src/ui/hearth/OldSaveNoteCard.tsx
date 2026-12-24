import {useState} from 'react';
import type {Engine} from '@/game/engine';
import {useRecapNote} from './recapDock';
import {loadedSystems,oldSaveNote,oldSaveNoteDismissed,dismissOldSaveNote} from './oldSaveNote';

/** One dismissible note (a handle in the dock, UI5) when an older save is loaded, listing the systems that start fresh. Read-only; never blocks play. */
export function OldSaveNoteCard({engine}:{engine:Engine}){
 const key=`${engine.game.state.seed}:${engine.game.tribe(0).name}`,note=oldSaveNote(loadedSystems(engine.game.state));
 const [gone,setGone]=useState(()=>oldSaveNoteDismissed(key));
 const dismiss=()=>{dismissOldSaveNote(key);setGone(true);};
 useRecapNote(note&&!gone?{id:'oldsave',label:'Older save',heading:note.title,lines:note.items,dismiss,ttlMs:0}:null);
 return null;
}
