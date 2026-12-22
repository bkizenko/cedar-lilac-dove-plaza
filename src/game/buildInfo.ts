/** Build stamp: short commit and build time, injected at build by vite `define` (vite.config.ts). Plain node (tests) and the dev server
 * have no define, so the stamp reads "dev". Pure: no DOM. */
declare const __HW_BUILD_COMMIT__:string|undefined;
declare const __HW_LOCAL_RELEASE__:string|undefined;
declare const __HW_BUILD_TIME__:string|undefined;
export const localRelease=()=>typeof __HW_LOCAL_RELEASE__==='string'?__HW_LOCAL_RELEASE__:'';
export function buildStamp():{commit:string;time:string;label:string}{
 const commit=typeof __HW_BUILD_COMMIT__==='string'&&__HW_BUILD_COMMIT__?__HW_BUILD_COMMIT__:'dev';
 const time=typeof __HW_BUILD_TIME__==='string'&&__HW_BUILD_TIME__?__HW_BUILD_TIME__:'';
 const when=time?time.replace('T',' ').replace(/:\d\d(\.\d+)?Z$/,' UTC'):'';
 const release=localRelease();
 return {commit,time,label:release?`Build ${commit} · ${release}`:when?`Build ${commit} · ${when}`:`Build ${commit}`};
}
