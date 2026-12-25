import * as THREE from 'three';
/** Three lamps stand ready in the village (the hearth and two torches), and three.js works out the full light of each for every point of every lit surface on the screen, also by day when they are out, and
 * out in the fields far beyond their reach. A lamp that gives a point no light adds nothing there: its sums are skipped. The picture does not change (scripts/lamp-light.test.mjs). */
const CALL='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
export function skipDarkLamps(chunk:string):string{
 const from=chunk.indexOf('getPointLightInfo( pointLight'),at=from<0?-1:chunk.indexOf(CALL,from),end=from<0?-1:chunk.indexOf('#pragma unroll_loop_end',from);
 if(at<0||at>end)return chunk; // another version of three.js: draw as it does
 return chunk.slice(0,at)+'if ( directLight.visible ) { '+CALL+' }'+chunk.slice(at+CALL.length);
}
let done=false;
export function installLampLight(){
 if(done)return;done=true;const C=THREE.ShaderChunk as unknown as Record<string,string>;C.lights_fragment_begin=skipDarkLamps(C.lights_fragment_begin);
}
