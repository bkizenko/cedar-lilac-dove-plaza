/** Opening the New game setup screen (StartScreen) from anywhere in the interface: the defeat or victory dialog, the menu.
 *  A new game is never started behind the player's back with the last options: they always land on the setup screen
 *  (people, map, size, difficulty, year length) and press Begin there. Pure helpers plus one window event that GameApp listens for. */
export const OPEN_START_EVENT='hw-open-start';
export type StartRequestMode='new'|'tutorial'|null;
/** Which page of the start screen an open request asks for: 'new' goes straight to the New game options; nothing (or junk) opens the three choices. */
export function startRequestMode(detail:unknown):StartRequestMode{
 const m=detail&&typeof detail==='object'?(detail as {mode?:unknown}).mode:undefined;
 return m==='new'||m==='tutorial'?m:null;
}
/** Ask for the New game setup screen. Returns false where there is no window (tests, server render). */
export function openNewGameScreen(target:Pick<EventTarget,'dispatchEvent'>|undefined=typeof window==='undefined'?undefined:window):boolean{
 if(!target||typeof CustomEvent!=='function')return false;
 target.dispatchEvent(new CustomEvent(OPEN_START_EVENT,{detail:{mode:'new'}}));return true;
}
