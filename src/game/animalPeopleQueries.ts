type Point={x:number;z:number};
const CELL=32;
/** Read-only point snapshots for a single wildlife pass. Preserve source
 * order, including ties and sequential habituation changes, in every query.
 * Callers still apply their original exact Euclidean test. */
export class AnimalPeopleQueries<T extends Point>{
 private rows=new Map<number,Map<number,number[]>>();
 private exceptional=false;
 private people:readonly T[];
 constructor(people:readonly T[]){
  this.people=people;
  if(people.length<32)return;
  for(let i=0;i<people.length;i++){
   const p=people[i],ix=Math.floor(p.x/CELL),iz=Math.floor(p.z/CELL);
   if(!Number.isFinite(ix+iz)){this.exceptional=true;continue;}
   let row=this.rows.get(iz);if(!row)this.rows.set(iz,row=new Map());
   let bucket=row.get(ix);if(!bucket)row.set(ix,bucket=[]);
   bucket.push(i);
  }
 }
 around(x:number,z:number,r:number):readonly T[]{
  if(!this.rows.size||this.exceptional||!Number.isFinite(x+z+r)||r<0)return this.people;
  // Pad the numeric bounds so a point exactly at a flight/LOD threshold
  // cannot be lost to floating-point rounding.
  const x0=Math.floor((x-r-1e-7)/CELL),x1=Math.floor((x+r+1e-7)/CELL),z0=Math.floor((z-r-1e-7)/CELL),z1=Math.floor((z+r+1e-7)/CELL);
  if((x1-x0+1)*(z1-z0+1)>=this.people.length)return this.people;
  if(x0===x1&&z0===z1)return (this.rows.get(z0)?.get(x0)||[]).map(i=>this.people[i]);
  const ids:number[]=[];
  for(let iz=z0;iz<=z1;iz++){
   const row=this.rows.get(iz);if(!row)continue;
   for(let ix=x0;ix<=x1;ix++){const bucket=row.get(ix);if(bucket)for(const i of bucket)ids.push(i);}
  }
  ids.sort((a,b)=>a-b);
  return ids.map(i=>this.people[i]);
 }
}
