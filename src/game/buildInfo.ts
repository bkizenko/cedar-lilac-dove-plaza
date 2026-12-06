/** Build stamp: short commit and build time, injected at build by vite `define` (vite.config.ts). Plain node (tests) and the dev server
 * have no define, so the stamp reads "dev". Pure: no DOM. */
declare const __HW_BUILD_COMMIT__:string|undefined;
declare const __HW_BUILD_TIME__:string|undefined;
export function buildStamp():{commit:string;time:string;label:string}{
 const commit=typeof __HW_BUILD_COMMIT__==='string'&&__HW_BUILD_COMMIT__?__HW_BUILD_COMMIT__:'dev';
 const time=typeof __HW_BUILD_TIME__==='string'&&__HW_BUILD_TIME__?__HW_BUILD_TIME__:'';
 const when=time?time.replace('T',' ').replace(/:\d\d(\.\d+)?Z$/,' UTC'):'';
 return {commit,time,label:when?`Build ${commit} · ${when}`:`Build ${commit}`};
}
