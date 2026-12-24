export const UPDATE_IDLE_MS=12_000;
/** Don't begin or finish a release transition while a player is using the game.
 * Held input remains busy even when a key repeat or pointer event is absent. */
export class UpdateActivity {
 private last:number;
 private readonly held=new Set<string>();
 constructor(now:number){this.last=now;}
 touch(now:number){this.last=now;}
 start(id:string,now:number){this.held.add(id);this.touch(now);}
 end(id:string,now:number){this.held.delete(id);this.touch(now);}
 reset(now:number){this.held.clear();this.touch(now);}
 idle(now:number){return this.held.size===0&&now-this.last>=UPDATE_IDLE_MS;}
}
