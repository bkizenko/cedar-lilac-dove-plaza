/** Hearthwild's own score: which piece fits which moment. Pure data and selection, no audio and no game imports, so another
 *  game can reuse it by swapping SCORE and sceneOf. Compositions are original; instruments are CC0 recordings, tunes stay low (docs/AUDIO_DIRECTION.md) (see THIRD_PARTY_ASSETS.md). */
export type ScoreScene='raid'|'pillage'|'victory'|'mourning'|'ageUp'|'eerie'|'night'|'winter'|'autumn'|'early'|'settled'|'grand';
export type ScorePiece={id:string;title:string;scenes:readonly ScoreScene[];/** left out when the player ticks Calm soundtrack */lively?:boolean};
export const SCORE:readonly ScorePiece[]=[
 {id:'first-fire',title:'First Fire',scenes:['early']},
 {id:'cave-paintings',title:'Cave Paintings',scenes:['early']},
 {id:'mammoth-trail',title:'Mammoth Trail',scenes:['early'],lively:true},
 {id:'river-camp',title:'River Camp',scenes:['early','settled'],lively:true},
 {id:'reed-and-rain',title:'Reed and Rain',scenes:['early','settled','night']},
 {id:'bronze-spring',title:'Bronze Spring',scenes:['settled']},
 {id:'morning-smoke',title:'Morning Smoke',scenes:['early','settled']},
 {id:'long-river',title:'The Long River',scenes:['settled','grand'],lively:true},
 {id:'golden-fields',title:'Golden Fields',scenes:['settled'],lively:true},
 {id:'stone-and-timber',title:'Stone and Timber',scenes:['settled'],lively:true},
 {id:'market-day',title:'Market Day',scenes:['settled','grand'],lively:true},
 {id:'sails-out',title:'Sails Out',scenes:['grand'],lively:true},
 {id:'halls-of-the-ancestors',title:'Halls of the Ancestors',scenes:['grand','winter']},
 {id:'wonder-of-the-age',title:'Wonder of the Age',scenes:['grand','ageUp'],lively:true},
 {id:'empire-rising',title:'Empire Rising',scenes:['grand','ageUp'],lively:true},
 {id:'harvest-festival',title:'Harvest Festival',scenes:['autumn'],lively:true},
 {id:'harvest-moon',title:'Harvest Moon',scenes:['autumn']},
 {id:'first-snow',title:'First Snow',scenes:['winter']},
 {id:'winter-omen',title:'Winter Omen',scenes:['eerie']},
 {id:'old-bones',title:'Old Bones',scenes:['eerie']},
 {id:'march-out',title:'March Out',scenes:['pillage']},
 {id:'smoke-on-the-ridge',title:'Smoke on the Ridge',scenes:['pillage','raid']},
 {id:'stand-at-the-gate',title:'Stand at the Gate',scenes:['raid']},
 {id:'drums-at-the-ford',title:'Drums at the Ford',scenes:['raid']},
 {id:'low-embers',title:'Low Embers',scenes:['night']},
 {id:'banked-coals',title:'Banked Coals',scenes:['night']},
 {id:'victory-fires',title:'Victory Fires',scenes:['victory']},
 {id:'ashes',title:'Ashes',scenes:['mourning']},
];
export type ScoreContext={mood:'peace'|'raid'|'pillage';age:number;season:string;night:boolean;/** one-off moment waiting to be scored */moment?:'victory'|'mourning'|'ageUp'};
export const pieceFile=(p:ScorePiece)=>`/audio/score/${p.id}.mp3`;
/** Scenes that suit the moment. Danger first, then a pending moment, then night, season and era. `roll` (0..1) keeps eerie nights occasional. */
export function scenesFor(c:ScoreContext,roll:number):ScoreScene[]{
 if(c.mood!=='peace')return[c.mood];
 if(c.moment)return[c.moment];
 const era:ScoreScene=c.age<=0?'early':c.age<=2?'settled':'grand',dark=c.season==='Autumn'||c.season==='Winter';
 if(c.night)return dark&&roll<.5?['eerie']:['night'];
 // The season's own pieces lead; the era fills the rest so a long autumn does not repeat two tracks.
 if(c.season==='Autumn')return roll<.6?['autumn']:[era];
 if(c.season==='Winter')return roll<.6?['winter']:[era];
 return[era];
}
/** Next piece: fits the scene, prefers what has not been heard recently. */
export function choosePiece(c:ScoreContext,recent:readonly string[],calm:boolean,rand:()=>number):ScorePiece{
 const scenes=scenesFor(c,rand());
 let pool=SCORE.filter(p=>p.scenes.some(s=>scenes.includes(s)));
 if(calm&&c.mood==='peace'){const soft=pool.filter(p=>!p.lively);if(soft.length)pool=soft;}
 for(let keep=recent.length;keep>=0;keep--){const old=recent.slice(recent.length-keep),fresh=pool.filter(p=>!old.includes(p.id));if(fresh.length){pool=fresh;break;}}
 return pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))];
}
