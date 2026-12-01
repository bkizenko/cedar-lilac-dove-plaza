/** Seeded noise fields for language sampling (design 3.2 "Sampling"). Pure: a function of (seed, attempt, channel, x, z). */
import {hash32} from '../rulerCore';
import {LANG_SLOTS,MAP_STOCKS} from './schema';

/** Metres per lattice cell. Stock is very wide (broad bands); each rule slot is medium width. */
export const STOCK_CELL=8000;
export const SLOT_CELL=4000;
const lattice=(seed:number,attempt:number,channel:number,ix:number,iz:number)=>hash32('lf',seed,attempt,channel,ix,iz)/4294967296;
const smooth=(t:number)=>t*t*(3-2*t);
/** Offset of the whole field set for a neighbour-rule attempt; attempt 0 is the first roll. */
export function fieldOffset(seed:number,attempt:number){return{x:hash32('lo',seed,attempt,0)%200000,z:hash32('lo',seed,attempt,1)%200000};}
/** Value noise in 0..1, contrast-stretched so quantised bands are used roughly evenly. */
export function fieldValue(seed:number,attempt:number,channel:number,x:number,z:number,cell:number){
 const o=fieldOffset(seed,attempt),fx=(x+o.x)/cell,fz=(z+o.z)/cell,ix=Math.floor(fx),iz=Math.floor(fz),tx=smooth(fx-ix),tz=smooth(fz-iz);
 const a=lattice(seed,attempt,channel,ix,iz),b=lattice(seed,attempt,channel,ix+1,iz),c=lattice(seed,attempt,channel,ix,iz+1),d=lattice(seed,attempt,channel,ix+1,iz+1);
 const v=(a+(b-a)*tx)*(1-tz)+(c+(d-c)*tx)*tz;
 return Math.min(0.999999,Math.max(0,(v-0.5)*1.7+0.5));
}
export const sampleStock=(seed:number,attempt:number,x:number,z:number)=>Math.floor(fieldValue(seed,attempt,100,x,z,STOCK_CELL)*MAP_STOCKS);
export function sampleFeats(seed:number,attempt:number,x:number,z:number){
 const f:number[]=[];for(let i=0;i<LANG_SLOTS;i++)f.push(Math.floor(fieldValue(seed,attempt,i,x,z,SLOT_CELL)*4));return f;
}
