/** Everything on the first screen that could step back, in one table. To hide a thing, set `out:true` on its line: it moves behind the "…" of its own row, and nothing is lost.
 *  A thing that is switched on, or has news, stays in sight whatever the table says. `quiet` is the proposal; /?quiet=1 shows it without changing anything.
 *  How often each is really pressed is counted on the owner's own computer (buttonUse.ts); compare it with `need` before moving anything. */
export type Place='rail'|'speed'|'sound'|'layers'|'dock'|'village'|'council';
export type Need='always'|'often'|'seldom'|'rare';
export type QuietRow={place:Place;id:string;name:string;need:Need;/** the proposal: step back */quiet?:true;/** steps back now */out?:true;/** another way to it, besides the "…" */also?:string};
const row=(place:Place,id:string,name:string,need:Need,more:Partial<QuietRow>={}):QuietRow=>({place,id,name,need,...more}),quiet=true as const;
export const QUIET_HUD:readonly QuietRow[]=[
 row('rail','auto','Auto work','often'),
 row('rail','load','Workload','often',{also:'Village → Work'}),
 row('rail','trees','Mark trees','seldom',{quiet,also:'drag a box over trees, or N'}),
 row('rail','recall','Recall','seldom',{quiet}),
 row('rail','horn','Defense horn','often',{also:'the button on the raiders’ note'}),
 row('rail','walk','Walk','often',{also:'Y'}),
 row('rail','explore','Explore','seldom',{quiet,also:'X, or a villager’s card'}),
 row('speed','pause','Pause','always',{also:'Space'}),
 row('speed','x1','Normal speed','always'),
 row('speed','x4','4×','always'),
 row('speed','x8','8×','seldom',{quiet,also:'+ and −'}),
 row('speed','x16','16×','often'),
 row('speed','x32','32×','seldom',{quiet,also:'+ and −'}),
 row('speed','more','Faster still','rare',{quiet}),
 row('sound','music','Music on or off','seldom',{quiet,also:'Menu'}),
 row('sound','skip','Next piece','rare',{quiet}),
 row('sound','mute','All sound','often',{also:'M'}),
 row('layers','territory','Borders','often'),
 row('layers','towns','Halls','seldom',{quiet}),
 row('layers','influence','Influence','rare',{quiet}),
 row('layers','resources','Resources','often'),
 row('layers','water','Water','rare',{quiet}),
 row('dock','build','Build','always'),
 row('dock','village','Village','always'),
 row('dock','ages','Ages','often'),
 row('dock','council','Council','often'),
 row('dock','wonders','Wonders','seldom',{quiet}),
 row('dock','realm','Realm','often'),
 row('dock','tips','Tips','rare',{quiet,also:'Menu'}),
 row('village','stores','Stores','often',{also:'the numbers at the top'}),
 row('village','clothing','Clothing','seldom',{quiet}),
 row('village','animals','Animals','seldom',{quiet}),
 row('village','work','Work','often'),
 row('village','food','Food','often'),
 row('village','craft','Craft','often'),
 row('village','camp','Camp','seldom',{quiet}),
 row('village','trade','Trade','often'),
 row('village','history','History','rare',{quiet}),
 row('council','advisors','Advisors','often'),
 row('council','ruler','Ruler','often'),
 row('council','realm','Realm','seldom'),
 row('council','neighbours','Neighbours','always'),
 row('council','society','Society','seldom',{quiet}),
 row('council','chronicle','Chronicle','rare',{quiet}),
];
const index=new Map(QUIET_HUD.map(r=>[r.place+'.'+r.id,r]));
export const quietPreview=(search=typeof window==='undefined'?'':window.location.search)=>new URLSearchParams(search).get('quiet')==='1';
/** Does this one stand behind the "…"? What is not in the table is always in sight. */
export function stepsBack(place:Place,id:string,preview=quietPreview()):boolean{const r=index.get(place+'.'+id);return !!r&&(preview?!!(r.quiet||r.out):!!r.out);}
export type QuietItem<T>={id:string;/** switched on, chosen or with news: always in sight */live?:boolean;item:T};
export function quietSplit<T>(place:Place,items:readonly QuietItem<T>[],preview?:boolean):{shown:QuietItem<T>[];back:QuietItem<T>[]}{
 const shown:QuietItem<T>[]=[],back:QuietItem<T>[]=[];for(const i of items)(!i.live&&stepsBack(place,i.id,preview)?back:shown).push(i);return{shown,back};
}
