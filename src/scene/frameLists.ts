// Per-frame list helpers for world.ts. One pass, reused storage, same results as the
// old `.filter(...)` chains they replace (order preserved).
export interface FrameUnit{hp:number;shelterId?:unknown;team:number;x:number;z:number;boat?:unknown;haulage?:string;packAnimal?:{species?:string;hp:number}|null;type:string;militia?:unknown;caravanArmed?:unknown}
export interface VisibleScan<U>{units:U[];packHorses:number;packCattle:number;ards:number}
export function newVisibleScan<U>():VisibleScan<U>{return{units:[],packHorses:0,packCattle:0,ards:0};}
/** Fills scan.units with the units the player can see and counts pack animals / ards among them. */
export function scanVisibleUnits<U extends FrameUnit>(all:readonly U[],visibleAt:(x:number,z:number)=>boolean,isEquine:(s:string|undefined)=>boolean,isBovine:(s:string|undefined)=>boolean,ploughing:(u:U)=>boolean,scan:VisibleScan<U>,inView?:(u:U)=>boolean):VisibleScan<U>{
  const out=scan.units;out.length=0;let horses=0,cattle=0,ards=0;
  for(let i=0;i<all.length;i++){const u=all[i];
    if(!(u.hp>0&&!u.shelterId&&(!inView||inView(u))&&(u.team===0||visibleAt(u.x,u.z))))continue;
    out.push(u);
    if(u.boat)continue;
    const pa=u.packAnimal;
    if(u.haulage==='pack'&&pa&&pa.hp>0&&(u.type==='worker'&&!u.militia||u.caravanArmed)){
      if(isEquine(pa.species))horses++;
      if(isBovine(pa.species))cattle++;
    }
    if(ploughing(u))ards++;
  }
  scan.packHorses=horses;scan.packCattle=cattle;scan.ards=ards;return scan;
}
