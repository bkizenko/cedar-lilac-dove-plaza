import type {CameraGround, CameraPoint} from './cameraClearance';

export const FIXED_ORBIT_RULES = Object.freeze({
  minimumDistance: 14, maximumDistance: 520, focusHeight: .55, targetOffset: 1.2,
  minimumEyeClearance: 2, eyeHalfWidth: .5, sweepSpacing: .5,
  maximumSweepSteps: 1024, maximumHeightQueries: 9600,
  initialDistanceSpacing: 1, refinementSteps: 10,
});
export type OrbitRequest = {x:number; z:number; distance:number; yaw:number; pitch:number};
export type OrbitPose = OrbitRequest & {focusY:number; eye:CameraPoint};
export type OrbitCollisionResult = {pose:OrbitPose|null; blocked:boolean; heightQueries:number};

const R = FIXED_ORBIT_RULES;
function pose(q:OrbitRequest, focusY:number):OrbitPose {
  const radius = Math.cos(q.pitch) * q.distance;
  return {...q, focusY, eye:{
    x: q.x + Math.sin(q.yaw) * radius,
    y: focusY + R.targetOffset + Math.sin(q.pitch) * q.distance,
    z: q.z + Math.cos(q.yaw) * radius,
  }};
}
function same(a:OrbitRequest|null, b:OrbitRequest) {
  return a && a.x===b.x && a.z===b.z && a.distance===b.distance && a.yaw===b.yaw && a.pitch===b.pitch;
}
function between(a:OrbitRequest, b:OrbitRequest, t:number):OrbitRequest {
  return {
    x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, distance:a.distance+(b.distance-a.distance)*t,
    yaw:a.yaw+(b.yaw-a.yaw)*t, pitch:a.pitch+(b.pitch-a.pitch)*t,
  };
}

/** A map jump establishes the orbit plane. Translation stays on that plane,
 * including when the land beneath the centre of the view slopes or dips.
 * Stop at physical contact with a ridge. A distant ridge may hide the target. */
export class FixedOrbitCameraCollision {
  private last:OrbitPose|null=null;
  private ground:CameraGround|null=null;
  private revision=-1;
  private request:OrbitRequest|null=null;
  private result:OrbitCollisionResult|null=null;
  private hits=0;
  private solves=0;
  private queries=0;

  invalidate(){this.ground=null;this.request=null;this.result=null;this.last=null;}
  diagnostics(){return {solves:this.solves,cacheHits:this.hits,heightQueries:this.queries};}

  resolve(ground:CameraGround, requested:OrbitRequest, revision=0, lookY?:number):OrbitCollisionResult {
    // Minimap, home, village and keyboard jumps write a new look elevation.
    // Keyboard pan and pointer drag only change X/Z, so never resample their centre.
    const jump = this.ground!==ground || (lookY!==undefined && lookY!==this.last?.focusY);
    if (!jump && this.revision===revision && this.result && same(this.request,requested)) {
      this.hits++;
      return this.result;
    }
    let queries=0;
    const half=ground.size/2;
    const inside=(x:number,z:number)=>Math.abs(x)<=half && Math.abs(z)<=half;
    const eyeSafe=(eye:CameraPoint)=>{
      for(let iz=-1;iz<=1;iz++)for(let ix=-1;ix<=1;ix++){
        const x=eye.x+ix*R.eyeHalfWidth,z=eye.z+iz*R.eyeHalfWidth;
        if(!inside(x,z))continue;
        if(queries>=R.maximumHeightQueries)return false;
        queries++;
        const h=ground.height(x,z);
        if(!Number.isFinite(h)||eye.y<h+R.minimumEyeClearance)return false;
      }
      return true;
    };
    const finish=(accepted:OrbitPose|null,blocked:boolean)=>{
      this.solves++;this.queries+=queries;this.ground=ground;this.revision=revision;
      this.request={...requested};this.last=accepted;
      return this.result={pose:accepted,blocked,heightQueries:queries};
    };
    const origin=jump?null:this.last;
    if(!inside(requested.x,requested.z))return finish(origin,true);
    const focusY=origin?.focusY??ground.height(requested.x,requested.z)+R.focusHeight;
    if(!origin)queries++;
    if(!Number.isFinite(focusY))return finish(null,true);
    const desired=pose(requested,focusY);
    if(!origin || (this.revision!==revision && !eyeSafe(origin.eye))){
      // New target, restored camera or terrain edited under the eye. Find
      // the nearest safe distance at the player's existing pitch and yaw.
      if(eyeSafe(desired.eye))return finish(desired,false);
      for(let offset=R.initialDistanceSpacing;offset<=R.maximumDistance-R.minimumDistance;offset+=R.initialDistanceSpacing){
        for(const distance of [requested.distance-offset,requested.distance+offset]){
          if(distance<R.minimumDistance||distance>R.maximumDistance)continue;
          const candidate=pose({...requested,distance},focusY);
          if(eyeSafe(candidate.eye))return finish(candidate,true);
        }
      }
      return finish(null,true);
    }
    // Bound travel by the translation, radius delta and total arc length.
    // Sampling this path once also covers simultaneous zoom and rotation.
    const length=Math.hypot(requested.x-origin.x,requested.z-origin.z)
      +Math.abs(requested.distance-origin.distance)
      +Math.max(requested.distance,origin.distance)*(Math.abs(requested.yaw-origin.yaw)+Math.abs(requested.pitch-origin.pitch));
    const steps=Math.max(1,Math.ceil(length/R.sweepSpacing));
    let accepted=origin;
    for(let i=1;i<=Math.min(steps,R.maximumSweepSteps);i++){
      const next=i===steps?desired:pose(between(origin,requested,i/steps),focusY);
      if(!eyeSafe(next.eye)){
        let lo=(i-1)/steps,hi=i/steps;
        for(let k=0;k<R.refinementSteps;k++){
          const mid=(lo+hi)/2,candidate=pose(between(origin,requested,mid),focusY);
          if(eyeSafe(candidate.eye)){lo=mid;accepted=candidate;}else hi=mid;
        }
        return finish(accepted,true);
      }
      accepted=next;
    }
    return finish(accepted,steps>R.maximumSweepSteps);
  }
}
