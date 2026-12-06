// Measures where the player's start lands relative to high ground. Used by start-site.test.mjs; also runnable:
//   node --import ./scripts/game-loader.mjs scripts/start-site-measure.mjs [from] [count] [size] [startSiteVersion]
import {generateMapWorld} from '../src/game/mapgen/index.ts';
import {newWorldArgs,coreStartOptions,defaultStartOptions} from '../src/game/startOptions.ts';
/** Seeds are spread by a fixed stride so the sample is not 200 neighbours of one number. */
export const measureSeed=i=>(Math.imul(i+1,0x9e3779b1)>>>0)%2000000000;
/** Mountain = land at least 15 m above the median land height (the same line src/game/mapgen/guaranteedMountain.ts uses). */
export function measureWorld(seed,size=1560,extra={}){
 const a=newWorldArgs(defaultStartOptions('new')); // the earlier choice; the gentle start is switched on through extra
 const w=generateMapWorld(seed,{...a.request,size,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,...extra});
 const n=Math.round(Math.sqrt(w.heights.length)),cell=w.size/(n-1),half=w.size/2,H=(ix,iz)=>w.heights[iz*n+ix];
 const land=[];for(let i=0;i<w.heights.length;i++)if(w.heights[i]>w.waterY+1)land.push(w.heights[i]);
 land.sort((p,q)=>p-q);const median=land[land.length>>1],line=median+15;
 const home=w.camps[0],hx=Math.round((home.x+half)/cell),hz=Math.round((home.z+half)/cell);
 const hh=H(hx,hz);
 const slopeAt=(ix,iz)=>{const dx=(H(Math.min(n-1,ix+1),iz)-H(Math.max(0,ix-1),iz))/(2*cell),dz=(H(ix,Math.min(n-1,iz+1))-H(ix,Math.max(0,iz-1)))/(2*cell);return Math.hypot(dx,dz);};
 let nearest=Infinity,maxRise=0,steep=0,cnt=0;const R=Math.ceil(300/cell);
 for(let dz=-R;dz<=R;dz++)for(let dx=-R;dx<=R;dx++){const ix=hx+dx,iz=hz+dz;if(ix<1||iz<1||ix>=n-1||iz>=n-1)continue;const d=Math.hypot(dx,dz)*cell;if(d>300)continue;
  maxRise=Math.max(maxRise,H(ix,iz)-hh);if(d<=150){cnt++;if(slopeAt(ix,iz)>0.35)steep++;}}
 // distance to the nearest mountain cell, scanned out to 600 m
 const R2=Math.ceil(600/cell);
 for(let dz=-R2;dz<=R2;dz++)for(let dx=-R2;dx<=R2;dx++){const ix=hx+dx,iz=hz+dz;if(ix<0||iz<0||ix>=n||iz>=n)continue;if(H(ix,iz)>=line){const d=Math.hypot(dx,dz)*cell;if(d<nearest)nearest=d;}}
 // baseline: the same two numbers for every land cell of this world (stride 4), so 'near a mountain' is judged against chance
 let baseNear=0,baseTot=0;
 for(let iz=0;iz<n;iz+=4)for(let ix=0;ix<n;ix+=4){if(H(ix,iz)<=w.waterY+1)continue;baseTot++;let hit=false;const r=Math.ceil(300/cell);
  outer:for(let dz=-r;dz<=r;dz+=2)for(let dx=-r;dx<=r;dx+=2){const jx=ix+dx,jz=iz+dz;if(jx<0||jz<0||jx>=n||jz>=n)continue;if(Math.hypot(dx,dz)*cell<=300&&H(jx,jz)>=line){hit=true;break outer;}}
  if(hit)baseNear++;}
 const s=w.mapgen.starts[0];
 return {seed,preset:w.mapgen.preset,heightAboveWater:+(hh-w.waterY).toFixed(1),nearestMountainM:nearest,mountainWithin300:nearest<=300,maxRise300:+maxRise.toFixed(1),steepFrac150:+(steep/Math.max(1,cnt)).toFixed(3),landNearMountainFrac:+(baseNear/Math.max(1,baseTot)).toFixed(3),character:s.character,fresh:+s.features.fresh.toFixed(0),farmM2:s.features.farmM2};
}
export function summarize(rows){
 const mean=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length,frac=f=>rows.filter(f).length/rows.length,med=k=>[...rows.map(r=>r[k])].sort((a,b)=>a-b)[rows.length>>1];
 return {n:rows.length,mountainWithin300:+frac(r=>r.mountainWithin300).toFixed(3),baselineLandNearMountain:+mean('landNearMountainFrac').toFixed(3),
  riseOver30m:+frac(r=>r.maxRise300>30).toFixed(3),riseOver50m:+frac(r=>r.maxRise300>50).toFixed(3),medianMaxRise300:med('maxRise300'),meanSteepFrac150:+mean('steepFrac150').toFixed(3),
  medianNearestMountainM:med('nearestMountainM'),medianHeightAboveWater:med('heightAboveWater'),meanFreshM:+mean('fresh').toFixed(0),meanFarmM2:+mean('farmM2').toFixed(0),
  upland:+frac(r=>r.character==='upland-quarry').toFixed(3)};
}
if(process.argv[1]?.endsWith('start-site-measure.mjs')){
 const [from=0,count=10,size=1560,ver=0]=process.argv.slice(2).map(Number),rows=[];
 for(let i=from;i<from+count;i++){try{rows.push(measureWorld(measureSeed(i),size,ver?{startSiteVersion:ver}:{}));}catch(e){console.error('seed',i,String(e).slice(0,100));}}
 console.log(JSON.stringify(rows));
}
