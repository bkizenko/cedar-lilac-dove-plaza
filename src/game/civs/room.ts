/** How many peoples a world holds: by its land, counted in the living. The dead, the annexed and those the player landed by hand and has since lost take nobody's place. */
import type {GameState} from '../types';
export const ROOM={base:7,area:1040*1040,/** more for each time the standard area again */more:2.2,most:20} as const;
export const peoplesRoom=(s:GameState)=>{const size=s.worldOptions?.size??1040;return Math.min(ROOM.most,Math.floor(ROOM.base+ROOM.more*(size*size/ROOM.area-1)));};
export const livingPeoples=(s:GameState)=>s.tribes.filter(t=>t&&t.id!==3&&t.alive&&t.peaceTerm!=='annexation').length;
export const roomFor=(s:GameState)=>Math.max(0,peoplesRoom(s)-livingPeoples(s));
