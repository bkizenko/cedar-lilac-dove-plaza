/** What the player may type as a name. No imports, so any screen or save check can use it. */
export const NAME_RULES={min:2,max:24} as const;
export const tidyName=(v:unknown)=>typeof v==='string'?v.normalize('NFC').replace(/\s+/g,' ').trim():'';
/** Why a typed name cannot be used, or null. */
export function nameIssue(v:unknown):string|null{
 const n=tidyName(v),len=[...n].length;
 if(len<NAME_RULES.min)return 'Too short';if(len>NAME_RULES.max)return `${NAME_RULES.max} letters at most`;
 if(!/^[\p{L}\p{M}][\p{L}\p{M}\p{N} '’.\-]*$/u.test(n))return 'Letters only';
 return null;
}
