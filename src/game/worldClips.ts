/** Written by tools/sfx/build.py; do not edit. Where every working and water sound sits in public/audio/sfx/world.ogg: [start, length] in seconds.
 *  level: dB (A) of the loudest tenth of a second once scale is applied. */
export type WorldClip='oar'|'hull'|'sail'|'splash'|'ram'|'wave'|'pick'|'hoe'|'saw'|'creak';
export const WORLD_FILE='/audio/sfx/world',WORLD_TYPES=['.ogg','.mp3'] as const,WORLD_SECONDS=62.28,WORLD_SCALE=0.8747;
export const WORLD_CLIPS:Record<WorldClip,readonly (readonly [number,number])[]>={
 oar:[[0.06,1.15],[1.27,1.15],[2.48,1.15],[3.69,1.15],[4.9,1.15],[6.11,1.15]],
 hull:[[7.32,1.7],[9.08,1.7],[10.84,1.7],[12.6,1.7]],
 sail:[[14.36,1.0],[15.42,1.0],[16.48,1.0],[17.54,1.0]],
 splash:[[18.6,0.9],[19.56,0.9],[20.52,0.9],[21.48,0.9],[22.44,0.9]],
 ram:[[23.4,1.5],[24.96,1.5],[26.52,1.5]],
 wave:[[28.08,5.2],[33.34,5.2],[38.6,5.2],[43.86,5.2]],
 pick:[[49.12,0.32],[49.5,0.32],[49.88,0.32],[50.26,0.32],[50.64,0.32],[51.02,0.32]],
 hoe:[[51.4,0.42],[51.88,0.42],[52.36,0.42],[52.84,0.42],[53.32,0.42]],
 saw:[[53.8,1.1],[54.96,1.1],[56.12,1.1],[57.28,1.1]],
 creak:[[58.44,0.9],[59.4,0.9],[60.36,0.9],[61.32,0.9]],
};
export const WORLD_LEVEL:Record<WorldClip,number>={oar:-29,hull:-32,sail:-31,splash:-27,ram:-20,wave:-33,pick:-29,hoe:-32,saw:-34,creak:-32};
