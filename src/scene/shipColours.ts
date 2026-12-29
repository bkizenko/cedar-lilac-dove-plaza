/** What a people paints on its canvas and flies at the stern: its own sign in its own colours, the one its banners carry on land. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {societyIdentity} from '../game/societyIdentity';
import {emblemById} from './civSkin';
import type {Prim} from './civStyles';
type Sign=readonly Prim[];
const star=(n:number,R:number,r:number):[number,number][]=>Array.from({length:n*2},(_,i)=>{const a=i*Math.PI/n-Math.PI/2,k=i%2?r:R;return[.5+Math.cos(a)*k,.5+Math.sin(a)*k];});
/** Signs of the older villages, which chose a symbol and not an emblem. */
const OLD:Record<string,Sign>={sun:[{k:'circle',c:[.5,.5],r:.2},...Array.from({length:8},(_,i)=>({k:'line' as const,w:.07,pts:[[.5+Math.cos(i*.785)*.28,.5+Math.sin(i*.785)*.28],[.5+Math.cos(i*.785)*.42,.5+Math.sin(i*.785)*.42]] as [number,number][]}))],
 river:emblemById('twinWaves').prims,mountain:[{k:'poly',pts:[[.08,.82],[.38,.2],[.68,.82]]},{k:'poly',pts:[[.6,.62],[.72,.4],[.94,.82],[.72,.82]]}],sprout:emblemById('oakLeaf').prims,star:[{k:'poly',pts:star(5,.44,.19)}]};
export type Colours={key:string;sign:Sign;ground:string;ink:string;second:string};
/** On the battle page both sides are the same people: one sails blue, the other red. */
export function coloursOf(g:Game,team:number):Colours{const f=societyIdentity(g,team),sign=f.crest?emblemById(f.crest).prims:OLD[f.symbol]??OLD.star;if(g.fieldSea){const own=team===0;return{key:`field${own}${f.crest??f.symbol}`,sign:own?sign:OLD[f.symbol==='star'?'sun':'star'],ground:own?'#27507c':'#8d2f25',ink:'#f3e4bf',second:own?'#7fa9cf':'#d9936b'};}
 return{key:[f.crest??f.symbol,f.primary,f.secondary,f.emblem].join(),sign,ground:f.primary,ink:f.emblem,second:f.secondary};}
function draw(c:CanvasRenderingContext2D,sign:Sign,x:number,y:number,s:number,ink:string){c.fillStyle=c.strokeStyle=ink;c.lineCap=c.lineJoin='round';for(const p of sign){c.beginPath();if(p.k==='circle')c.arc(x+p.c[0]*s,y+p.c[1]*s,p.r*s,0,7);else p.pts.forEach(([a,b],i)=>i?c.lineTo(x+a*s,y+b*s):c.moveTo(x+a*s,y+b*s));if(p.k==='line'){c.lineWidth=p.w*s;c.stroke();}else{c.closePath();c.fill();}}}
/** One picture for a people: left half the sail with the sign, right half on top the plain canvas with its seams, below the flag. */
export function signSheet(o:Colours){const S=256,k=document.createElement('canvas');k.width=S*2;k.height=S;const c=k.getContext('2d')!;
 for(const x of[0,S]){c.fillStyle='#efe5cb';c.fillRect(x,0,S,S);for(let i=0;i<8;i++){c.fillStyle=i%2?'rgba(120,96,60,.10)':'rgba(255,250,235,.12)';c.fillRect(x+i*S/8,0,S/8,S);c.fillStyle='rgba(96,74,44,.35)';c.fillRect(x+i*S/8,0,1.5,S);}c.fillStyle='rgba(96,74,44,.28)';for(const y of[.3,.62])c.fillRect(x,S*y,S,2);}
 c.fillStyle=o.ground;c.fillRect(0,S*.02,S,S*.07);c.fillRect(0,S*.91,S,S*.07);c.fillStyle=o.second;c.fillRect(0,S*.105,S,S*.018);c.fillRect(0,S*.877,S,S*.018);draw(c,o.sign,S*.17,S*.17,S*.66,o.ground);
 c.fillStyle=o.ground;c.fillRect(S,S*.45,S,S*.05);
 c.fillStyle=o.ground;c.fillRect(S,S*.5,S,S*.5);c.fillStyle=o.second;c.fillRect(S,S*.5,S*.09,S*.5);c.fillRect(S,S*.95,S,S*.05);c.fillRect(S,S*.5,S,S*.05);draw(c,o.sign,S*1.32,S*.55,S*.4,o.ink);
 const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.flipY=false;return t;}
/** Pole and cloth, 1 unit high: the foot of the pole at the middle, the cloth streaming aft (-z). Waves are in the cloth. */
export function flagGeometry(){const P:number[]=[],U:number[]=[],C:number[]=[],t=(v:number[][],uv:number[][],c:number)=>{for(let i=0;i<3;i++){P.push(...v[i]);U.push(...uv[i]);C.push(c,c,c);}},N=7,at=(i:number,j:number)=>{const q=i/N;return[Math.sin(q*5.2)*.1*q,1-j*.52-q*.07,-.03-q*.92];};
 for(let i=0;i<N;i++){const u=(k:number)=>.5+.5*(k/N),a=at(i,0),b=at(i+1,0),c=at(i,1),d=at(i+1,1),s=1-.16*(i%2);t([a,b,c],[[u(i),.5],[u(i+1),.5],[u(i),1]],s);t([b,d,c],[[u(i+1),.5],[u(i+1),1],[u(i),1]],s);}
 const pole=new THREE.CylinderGeometry(.022,.03,1.06,6).toNonIndexed(),p=pole.getAttribute('position');for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i)+.53,p.getZ(i));U.push(.75,.2);C.push(.42,.3,.2);}pole.dispose();
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeVertexNormals();return g;}
