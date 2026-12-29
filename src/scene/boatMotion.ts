/**
 * E2 boat animation maths: pure, headless (no three.js), so tests can prove it.
 *
 * Rowed craft: every oar of one hull shares one stroke phase (the crew pulls in time); the stroke rate follows the
 * hull's pace and stops when the hull stops (oars shipped, blades raised). Sailed craft: the yard is braced round to the
 * wind (square across when running, sheeted hard in when close-hauled), and the hull heels to leeward, most on a beam
 * reach in a strong wind, never more than a modest lean. Nothing is stored; everything is derived per frame.
 */
import {offWindAngle,sailPolar,type Wind} from '../game/wind';

export const BOAT_MOTION=Object.freeze({
 /** Stroke cycle seconds at full pace, and the slowest cycle while barely moving. */strokeFast:1.6,strokeSlow:3.2,
 /** Fore-aft sweep of an oar, radians either side of square, and the lift of the blade on recovery. */sweep:.45,lift:.22,
 /** Shipped oars: blade raised this far (radians) and swept aft. */shippedLift:.55,
 /** Heel: maximum radians, and the wind strength that reaches it on a beam reach. */maxHeel:.22,heelStrength:1.4,
 /** Yard brace: maximum swing off square (radians) when close-hauled. */maxBrace:1.15,
});

const TAU=Math.PI*2;
const wrap=(a:number)=>{a%=TAU;return a<-Math.PI?a+TAU:a>Math.PI?a-TAU:a;};

/** A per-hull stroke phase in [0,1): shared by all its oars and its rowers. Offset by id so a fleet is not in lockstep. */
export function strokePhase(time:number,id:number,pace:number){
 const p=Math.max(0,Math.min(1,pace)),period=BOAT_MOTION.strokeFast+(BOAT_MOTION.strokeSlow-BOAT_MOTION.strokeFast)*(1-p);
 const x=time/period+(id*0.618034)%1;return x-Math.floor(x);
}
/** Oar pose for a stroke phase: `sweep` (radians, + = blade aft) and `lift` (radians, + = blade up). Drive is 60% of the cycle, blade in the water. */
export function oarPose(phase:number,moving:boolean){
 const M=BOAT_MOTION;if(!moving)return{sweep:-M.sweep*.6,lift:M.shippedLift};
 /* the arm slows at both ends of the pull, as a body does */if(phase<.6){const k=phase/.6;return{sweep:-M.sweep*Math.cos(Math.PI*k),lift:0};}
 const k=(phase-.6)/.4;return{sweep:M.sweep*Math.cos(Math.PI*k),lift:M.lift*Math.sin(Math.PI*k)**2};
}
/** Body lean of a rower (radians, + = leaning back) matched to the oar stroke. */
export const rowerLean=(phase:number,moving:boolean)=>moving?.35*Math.sin(TAU*phase-Math.PI/2):0;

/** Which side the wind is on: +1 wind over the starboard (+x) side, -1 port. */
export function windSide(heading:number,w:Pick<Wind,'toward'>){const rel=wrap(w.toward+Math.PI-heading);return rel>=0?1:-1;}
/** Sail trim for a heading: yard yaw relative to the hull (radians), heel roll (radians, sign leans to leeward), and whether it draws. */
export function sailTrim(heading:number,w:Wind,raised=true){
 if(!raised)return{yaw:0,heel:0,draws:false};
 const off=offWindAngle(heading,w),polar=sailPolar(off),side=windSide(heading,w);
 // Running (off=PI) square across, close-hauled (~45 deg) braced hard round; head to wind it luffs, eased along the hull.
 const brace=polar>0?BOAT_MOTION.maxBrace*Math.min(1,Math.max(0,(Math.PI-off)/(Math.PI*.75))):BOAT_MOTION.maxBrace*1.2;
 const pressure=polar>0?Math.sin(off)*Math.min(1,w.strength/BOAT_MOTION.heelStrength):0;
 return{yaw:-side*brace,heel:side*BOAT_MOTION.maxHeel*Math.max(0,Math.min(1,pressure)),draws:polar>0};
}
/** Small sea bob, cheap and deterministic: vertical metres and a pitch angle. */
export function bob(time:number,id:number,strength=.7){const a=time*1.3+id*1.7,s=.04+.05*Math.min(1.5,strength);return{y:s*Math.sin(a),pitch:.5*s*Math.sin(a*.8+1)};}
/** Oar layout for a hull length (metres): pairs and span along the hull. */
export function oarLayout(length:number,beam:number){const pairs=Math.max(1,Math.min(8,Math.round(length/1.6)-1));return{pairs,span:Math.max(0,length*.55),half:beam/2,length:Math.max(1.1,Math.min(2.6,beam*.75+.6))};}
