/** The world's time as the eye needs it: the game counts it in steps, five to thirty a second, and whatever is drawn straight from that count jerks. Between steps this clock runs on with the screen, never backwards. */
import type {Game} from '../game/sim';
type S={shown:number;real:number;state:object};
const clocks=new WeakMap<object,S>();
export function smoothTime(g:Game,now=typeof performance==='undefined'?0:performance.now()):number{
 const t=Number.isFinite(g.state.time)?g.state.time:0;if(typeof window==='undefined')return t;
 let c=clocks.get(g);if(!c||c.state!==g.state&&Math.abs(c.shown-t)>2){clocks.set(g,c={shown:t,real:now,state:g.state});return t;}c.state=g.state;
 const dt=Math.min(.35,Math.max(0,(now-c.real)/1000));if(now<=c.real)return c.shown;c.real=now;const pace=g.state.paused?0:Math.max(.1,g.state.speed||1),off=t-c.shown;
 if(Math.abs(off)>1.2*Math.max(1,pace)){c.shown=t;return t;}
 if(!g.state.paused)c.shown+=Math.max(0,dt*pace*(1+Math.max(-.6,Math.min(.6,off/pace*1.2))));return c.shown;
}
