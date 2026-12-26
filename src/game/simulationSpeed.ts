export const PLAY_SPEEDS=[1,4,8,16,32,48,64,128,256,512] as const;
export const FAST_FORWARD_SPEEDS=PLAY_SPEEDS.filter(speed=>speed>32);
export type SimulationSpeed=typeof PLAY_SPEEDS[number]|2|.5;
/** On the battle page: slow enough to see every blow, and quick enough to march. */
export const BATTLE_SPEEDS=[.5,1,2,4] as const;
export const validSimulationSpeed=(s:unknown):s is SimulationSpeed=>s===2||s===.5||PLAY_SPEEDS.some(v=>v===s);
export const simulationSpeed=(s:number):SimulationSpeed=>validSimulationSpeed(s)?s:s===3?4:1;
export function adjacentSpeed(s:number,direction:number){
 const current=simulationSpeed(s);
 return direction>0?PLAY_SPEEDS.find(v=>v>current)??PLAY_SPEEDS[PLAY_SPEEDS.length-1]:[...PLAY_SPEEDS].reverse().find(v=>v<current)??1;
}
