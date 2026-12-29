/** Where a train is in the picture. The world tells it five to thirty times a second, and three times a second when it runs in the worker; at forty metres a second that is a jump of a carriage or more.
 *  Between two tidings the train goes on at its own speed and is led softly to where it really is. The layer that draws it, whoever sits in it and the eye of the player who rides all ask here. */
import {lineOf,placeAboard,seatAt,spotOn,trainsOf,type Train} from '../game/trains';
import type {Game} from '../game/sim';
import type {Unit} from '../game/types';
type Pace={shown:number;at:number;told:number;now:number};
export class TrainPace{
 private m=new Map<number,Pace>();
 where(g:Pick<Game,'state'>,t:Train,now:number):number{
  let p=this.m.get(t.id);if(!p||now-p.now>1500||now<p.now){this.m.set(t.id,p={shown:t.at,at:t.at,told:now,now});return t.at;}
  if(now-p.now<4)return p.shown;const dt=(now-p.now)/1000,v=g.state.paused?0:t.way*t.v*(g.state.speed||1);p.now=now;if(t.at!==p.at){p.at=t.at;p.told=now;}
  const real=t.at+v*Math.min(.45,(now-p.told)/1000),off=real-(p.shown+v*dt);p.shown=Math.abs(off)>30?real:p.shown+v*dt+off*(1-Math.exp(-dt*5));return p.shown;
 }
 /** Whoever rides is drawn in his seat, not where the last step left him. */
 seat(g:Game,now:number){for(const t of trainsOf(g)){let c;for(const u of g.state.units)if(u.ride?.train===t.id&&(c??=lineOf(g,t))){const p=spotOn(g,c,this.where(g,t,now),seatOf(u,t));u.x=p.x;u.z=p.z;u.y=p.y;}}}
}
const seatOf=(u:Unit,t:Train)=>placeAboard(u)??seatAt(u.ride!.seat,t.cars);
export const trainPace=new TrainPace();
