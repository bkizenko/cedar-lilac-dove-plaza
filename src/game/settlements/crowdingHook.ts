/** RP1: a seam with no imports, so rulersRuntime can read hearth crowding without importing the settlements layer (import cycle). hearthCap.ts registers it. */
export type CrowdingProvider=(g:unknown,team:number)=>number;
let provider:CrowdingProvider|undefined;
export const registerCrowdingProvider=(fn:CrowdingProvider)=>{provider=fn;};
/** 0 when nothing is registered. */
export const hearthCrowdingOf=(g:unknown,team:number):number=>provider?provider(g,team):0;
