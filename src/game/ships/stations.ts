/** THE CREW AT THEIR POSTS. With an enemy near, hands man the side that faces him, the helm and the ropes; else they stand lookout, haul on ropes, scrub planks and walk about. Every ship of every people.
 *  Also where feet can go on a deck: the clear planks of the drawn hull (deckWalk.ts), so that nobody walks through a mast, a gun or a cabin. Nothing here is saved. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import type {Riverboat} from '../boats';
import {planTemplate} from './sections';
import {DECK_WALK,WALK_CELL,type DeckWalk} from './deckWalk';
import {crewPlaces} from './decks';
type B={planId?:string};
export type Post={along:number;side:number;rise:number;/** which way he looks, from the bow */face:number;/** what he does there: a motion of scene/human/motions.ts */does?:string;row?:boolean};
const mapOf=(b:B):{w:DeckWalk;k:number}|null=>{const p=planTemplate(b.planId??''),w=p?.art?DECK_WALK[p.art]:undefined;return w?{w,k:(p!.scale??1)/w.k}:null;};
/** Height of the planks at a place on her, over the ship's own level; null where nobody can stand, undefined where her deck has no map. */
export function planks(b:B,along:number,side:number):number|null|undefined{const m=mapOf(b);if(!m)return undefined;const z=Math.round((along/m.k-m.w.z)/WALK_CELL),x=Math.round((side/m.k-m.w.x)/WALK_CELL),c=m.w.m[z]?.[x];if(c===undefined||c===' ')return null;return((c==='['?92:c.charCodeAt(0))-35)*.1-.5;}
const cells=new Map<string,{along:number;side:number;rise:number}[]>();
/** Every clear place on her deck, stern first. */
export function clearPlanks(b:B){const id=b.planId??'';let l=cells.get(id);if(l)return l;const m=mapOf(b);l=[];if(m)m.w.m.forEach((s,z)=>{for(let x=0;x<s.length;x++)if(s[x]!==' ')l!.push({along:(m.w.z+z*WALK_CELL)*m.k,side:(m.w.x+x*WALK_CELL)*m.k,rise:((s[x]==='['?92:s.charCodeAt(x))-35)*.1-.5});});cells.set(id,l);return l;}
export function nearestPlank(b:B,along:number,side:number){let best:{along:number;side:number;rise:number}|undefined,low=Infinity;for(const c of clearPlanks(b)){const d=(c.along-along)**2+(c.side-side)**2;if(d<low){low=d;best=c;}}return best;}
/** One step on deck, round what stands on it; up and down between decks by the ladders. */
export function deckWalk(b:B,at:{along:number;side:number},da:number,ds:number):{along:number;side:number}{const n=Math.ceil(Math.hypot(da,ds)/.11);for(let i=0;i<n;i++){const q=deckPace(b,at,da/n,ds/n);if(q===at)break;at=q;}return at;}
function deckPace(b:B,at:{along:number;side:number},da:number,ds:number):{along:number;side:number}{
 const h=planks(b,at.along,at.side)??nearestPlank(b,at.along,at.side)?.rise??0,ok=(a:number,s:number)=>{const q=planks(b,a,s);return q!=null&&Math.abs(q-h)<2.75;};
 if(ok(at.along+da,at.side+ds))return{along:at.along+da,side:at.side+ds};// round a corner: a little to one side or the other of where he means to go
 for(const t of [.7,-.7,1.25,-1.25]){const c=Math.cos(t),s=Math.sin(t),a=(da*c-ds*s)*c,e=(da*s+ds*c)*c;if(ok(at.along+a,at.side+e))return{along:at.along+a,side:at.side+e};}return at;
}
const SAILS=new Set(['longship','galley','sunCog','greatGalley','knarr','oceanShip','shipOfLine']);
const posts=new Map<string,readonly Post[]>();
/** The posts of a ship; foe: the side the enemy lies on, 1 where +side is, 0 nobody near. */
export function postsOf(b:B,foe:-1|0|1):readonly Post[]|null{
 const id=b.planId+':'+foe,had=posts.get(id);if(had)return had;const at=crewPlaces(b as Parameters<typeof crewPlaces>[0]);if(!at)return null;const art=planTemplate(b.planId??'')?.art??'',sails=SAILS.has(art),rows=at.filter(p=>p.row).map(p=>({...p,face:Math.PI})),free=at.filter(p=>!p.row).map(p=>{if(planks(b,p.along,p.side)!==null)return p;const q=nearestPlank(b,p.along,p.side);return q?{...p,...q}:p;}),out:Post[]=[];
 if(foe){
  // the rail on the enemy's side, from bow to stern, two on that side for each one on the other
  const rail=(s:number)=>{const l:Post[]=[],far=new Map<number,{along:number;side:number;rise:number}>();for(const c of clearPlanks(b)){if(c.side*s<=0)continue;const k=Math.round(c.along/1.15),q=far.get(k);if(!q||c.side*s>q.side*s+.01)far.set(k,c);}for(const c of [...far.values()].sort((p,q)=>Math.abs(p.along)-Math.abs(q.along)))l.push({...c,face:s*Math.PI/2});return l.length?l:free.filter(p=>p.side*s>=0).map(p=>({...p,face:s*Math.PI/2}));};
  const near=rail(foe),far=rail(-foe);let i=0,j=0;while(i<near.length||j<far.length){for(let n=0;n<2&&i<near.length;n++){const k=i++;out.push({...near[k],does:sails&&!['oceanShip','shipOfLine'].includes(art)?undefined:k%3===1?'crank':k%3===2?'buildLift':undefined});}if(sails&&free.length)out.push({...free[(i*3)%free.length],face:0,does:'drawWater'});if(j<far.length)out.push(far[j++]);if(out.length>70)break;}
 }else free.forEach((p,i)=>{const k=i%5;out.push(k===0?{...p,face:Math.sign(p.side||1)*Math.PI/2}:k===1?{...p,face:0,does:sails?'drawWater':'crank'}:k===2?{...p,face:Math.PI,does:'talk'}:k===3?{...p,face:(p.side>0?-1:1)*Math.PI/2,does:'wash'}:{...p,face:0});});
 const l=[...rows,...out];posts.set(id,l);return l;
}
type Where={boat:number;along:number;side:number;rise:number;face:number;walk:number;does?:string;stuck:number};
const where=new WeakMap<Unit,Where>();
/** Where he is on deck, and what he does, for the picture. */
export const postOf=(u:object):Where|undefined=>where.get(u as Unit);
const watch=new WeakMap<Riverboat,{at:number;foe:-1|0|1}>();
/** The side the nearest enemy ship is on, looked for once a second. */
export function alarm(g:Game,b:Riverboat):-1|0|1{
 const w=watch.get(b);if(w&&g.state.time-w.at<1&&g.state.time>=w.at)return w.foe;let foe:-1|0|1=0,low=95;
 for(const o of g.state.boats??[]){if(o===b||o.hp<=0||o.team===b.team||!g.isFoe(b.team,o.team)||o.captain===undefined)continue;const dx=o.x-b.x,dz=o.z-b.z,d=Math.hypot(dx,dz);if(d>=low)continue;low=d;const s=dx*Math.cos(b.facing)-dz*Math.sin(b.facing);foe=Math.abs(s)<d*.12&&w?.foe?w.foe:s>=0?1:-1;}
 watch.set(b,{at:g.state.time,foe});return foe;
}
/** Where the player himself stands: the others give him room. */
export const elbow:{boat:number;along:number;side:number}={boat:-1,along:0,side:0};
/** Puts one of the crew at his post, walking there if he stands elsewhere. */
export function manPost(g:Game,b:Riverboat,u:Unit,seat:number,dt:number):boolean{
 const foe=alarm(g,b),l=postsOf(b,foe);if(!l?.length)return false;let p=l[seat%l.length];
 if(!foe&&!p.row&&l.length>6&&seat%5===4){/* one in five is on his way about the ship */const i=(seat+Math.floor((g.state.time+seat*7)/19)*7)%l.length;if(!l[i].row)p={...l[i],does:undefined};}
 let w=where.get(u);if(!w||w.boat!==b.id||p.row)where.set(u,w={boat:b.id,along:p.along,side:p.side,rise:p.rise,face:p.face,walk:0,stuck:0});
 const da=p.along-w.along,ds=p.side-w.side,d=Math.hypot(da,ds),pace=(foe?3:1.3)*dt;w.walk=0;w.does=undefined;
 if(d>.12&&dt>0){
  if(d<=pace||planks(b,p.along,p.side)===undefined||w.stuck>6){w.along=p.along;w.side=p.side;w.stuck=0;}
  else{const n=deckWalk(b,w,da/d*pace,ds/d*pace),went=Math.hypot(n.along-w.along,n.side-w.side);if(went<pace*.4){w.stuck+=dt;const s=deckWalk(b,w,ds/d*pace*(seat%2?1:-1),da/d*pace*(seat%2?-1:1));w.along=s.along;w.side=s.side;}else{w.along=n.along;w.side=n.side;}w.walk=foe?3:1.3;w.face=Math.atan2(ds,da);}
 }else{w.face=p.face;w.does=p.does;w.stuck=0;}
 if(!p.row&&elbow.boat===b.id){const a=w.along-elbow.along,s=w.side-elbow.side,l=Math.hypot(a,s);if(l<1.05){const k=(1.05-l)/(l||1),n=deckWalk(b,w,(l?a:1)*k,s*k);w.along=n.along;w.side=n.side;}}
 w.rise=d<=.12&&w.along===p.along&&w.side===p.side||p.row?p.rise:planks(b,w.along,w.side)??p.rise;
 const s=Math.sin(b.facing),c=Math.cos(b.facing);u.x=b.x+c*w.side+s*w.along;u.z=b.z-s*w.side+c*w.along;u.y=b.y+w.rise;u.facing=b.facing+w.face;u.vx=0;u.vz=0;return true;
}
