import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';
import type {Game} from './sim';

/** Once per update, compare the actual land and water meshes, not just the
 * generator inputs. Weather, tides and harvested resources are transient. */
export function updateTerrain({world:w,state:s}:Game):string {
 const digest=sha256.create();
 const banks=w.bankTerrain;
 digest.update(new TextEncoder().encode(JSON.stringify([
  w.size,w.segs,w.baseWaterY,w.generation?.terrainSeed,w.heights?.length,w.waterHeights?.length,
  w.rivers,w.waterBodies,w.waterfalls,w.features,w.biomes,s.excavations??[],...(s.levels?.length?[s.levels]:[]),
  banks&&[banks.tileSize,banks.width,banks.subdivisions,banks.tiles.map(t=>[t.key,t.x,t.z,t.heights.length])]
 ])));
 for(const field of [w.heights,w.waterHeights]){
  if(field)digest.update(new Uint8Array(field.buffer,field.byteOffset,field.byteLength));
 }
 if(banks){
  const row=new Float64Array((banks.subdivisions+1)**2);
  for(const tile of banks.tiles){
   row.set(tile.heights);
   digest.update(new Uint8Array(row.buffer,0,tile.heights.length*8));
  }
 }
 return bytesToHex(digest.digest());
}
