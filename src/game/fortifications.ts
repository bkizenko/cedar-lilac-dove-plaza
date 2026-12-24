export {GATE_FACINGS,gateFacing,gateOrientation,gateJoinPorts,gateJoinedWalls,snapGate,suggestGateSnap,snapWallToGate,rotateGateFacing,validGateFacing,type GateFacing} from './gateGeometry';
import {excavationTerrain,cutAmount} from './excavation';
import type { Game } from "./sim";
import type { BldType, Building } from "./types";
export const FORTIFICATIONS: BldType[] = ["palisade", "gate", "stonewall", "trench", "moat"];
export const earthwork = (b: Building) => b.type === "trench" || b.type === "moat";
type Dug={length:number;last:Building|undefined;dug:Building[]};
const dugOf=new WeakMap<Building[],Dug>();
/** The ditches among the buildings; every walker asks, and few villages have any. */
function ditches(list:Building[]):Building[]{
  const old=dugOf.get(list),last=list[list.length-1];if(old&&old.length===list.length&&old.last===last)return old.dug;
  const dug=list.filter(earthwork);dugOf.set(list,{length:list.length,last,dug});return dug;
}
export function earthworkPace(g: Game, x: number, z: number) {
  let pace = 1;
  const terrain=g.state.excavations?.length?excavationTerrain(g):null,tile=terrain?.tiles.get(Math.floor((z+g.world.size/2)/terrain.tileSize)*terrain.width+Math.floor((x+g.world.size/2)/terrain.tileSize));
  for(const cut of tile?.cuts||[])if(cutAmount(cut,x,z)>.15)pace=Math.min(pace,1/(1+cut.depth));
  for (const b of ditches(g.state.buildings))
    if (!(b.type==='trench'&&terrain?.buildingIds.has(b.id)) && g.finished(b) && Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2)
      pace = Math.min(pace, b.type === "moat" ? 0.25 : 0.5);
  return pace;
}
export function setGateMode(g: Game, b: Building, mode: "auto" | "open" | "closed") {
  if (b.type !== "gate" || !g.finished(b)) return;
  b.gateMode = mode;
  tickGates(g);
}
/** Raiders run the last stretch: the leaves must swing before they are there. */
const GATE_SEES = 26;
const GATE_SHUT_SECONDS = 15, seenFoe = new WeakMap<Building, number>();
const menaces = (u: Game["state"]["units"][number]) => !u.prisoner && !u.envoy && !u.trade && !u.visit && (u.type !== "worker" || !!u.militia || u.team === 3 || u.order === "attack" || u.order === "attackmove");
/** Closing never traps a body inside the gate. An open gate admits either side. */
export function tickGates(g: Game) {
  const alive = g.state.units.filter((u) => u.hp > 0);
  for (const b of g.state.buildings) {
    if (b.type !== "gate" || !g.finished(b)) continue;
    // Only a body really in the gateway keeps it open. An enemy leaning on the closed leaves does not (that let any raider stroll in), and neither
    // does one of our own while an enemy is close enough to follow them through.
    const within = (u: (typeof alive)[number], room: number) =>
      Math.abs(u.x - b.x) < b.w * 0.4 + u.r + room && Math.abs(u.z - b.z) < b.d * 0.4 + u.r + room;
    const atTheGate = alive.some((u) => g.isFoe(b.team, u.team) && Math.hypot(u.x - b.x, u.z - b.z) < 6);
    const occupied = alive.some((u) => (b.gateOpen && within(u, -0.05)) || (!atTheGate && !g.isFoe(b.team, u.team) && within(u, 0.3)));
    // Messengers, traders and unarmed neighbours are no reason to shut the town. A gate shut against a real enemy stays shut for a while: every change makes all people find their way
    // anew, and one stranger pacing at the edge of sight once kept whole peoples standing still for years.
    if (alive.some((u) => Math.hypot(u.x - b.x, u.z - b.z) < GATE_SEES && g.isFoe(b.team, u.team) && menaces(u))) seenFoe.set(b, g.state.time);
    const seen = seenFoe.get(b), threat = seen !== undefined && seen <= g.state.time && g.state.time - seen < GATE_SHUT_SECONDS;
    const open = occupied || b.gateMode === "open" || (b.gateMode !== "closed" && !threat);
    if (!!b.gateOpen !== open) {
      b.gateOpen = open;
      g.state.walkDirty = true;
      g.workBoard.reset();
    }
  }
}
