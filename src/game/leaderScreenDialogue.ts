/** Leader screen dialogue table. Pure: given who the leader is (personality manner, culture style), how they feel about us
 * (mood) and which existing diplomatic actions are actually available right now, it returns the leader's line, their
 * expression and gesture, the themed backdrop, and 2-5 options. It invents no diplomacy: every option is one of the actions
 * passed in, and an action that is not passed in never appears. Deterministic: the same input gives the same view.
 * Re-exported from leaderDialogue.ts. */
export type LeaderMood='unknown'|'hostile'|'wary'|'neutral'|'friendly'|'allied';
export type LeaderManner='warm'|'stern'|'guarded'|'proud'|'plain';
export type LeaderCulture='river'|'upland'|'coast'|'steppe'|'forest'|'desert'|'island';
/** The existing actions a leader screen can present. Each maps to an action the game already has (see LeaderScreen.tsx). */
export type LeaderActionId='greet'|'talk'|'trade'|'gift'|'peace'|'land'|'accept-peace'|'decline-peace'|'tribute'|'ally'|'marry'|'more'|'leave';
export type LeaderAction={id:LeaderActionId;/** present but blocked: shown disabled with the reason, only if a slot is free */available:boolean;reason?:string|null;/** override label (e.g. the exact peace term) */label?:string;hint?:string};
export type LeaderExpression='smile'|'calm'|'wary'|'frown'|'angry';
export type LeaderGesture='welcome'|'nod'|'fold'|'point'|'shake'|'still';
export type LeaderTone='friendly'|'neutral'|'firm'|'hostile';
export type LeaderOption={id:LeaderActionId;label:string;hint?:string;tone:LeaderTone;disabled:boolean;reason?:string};
export type LeaderReaction={action:LeaderActionId;ok:boolean;text?:string};
export type LeaderScreenInput={
 name:string;society:string;mood:LeaderMood;manner?:LeaderManner|string;culture?:LeaderCulture|string;
 actions:LeaderAction[];
 /** what just happened, to colour the reply and the face */
 last?:LeaderReaction|null;
 /** 'meeting' = a person met in the field; 'court' = the leader received from the Council */
 setting?:'meeting'|'court';
 seed?:number;
 /** Language hook: a later language system may wrap or replace the leader's line (e.g. render it in the leader's tongue with a
  * gloss). Called once with the final filled line; absent = the line as written. Nothing in the game sets this yet. */
 wrapLine?:LeaderLineWrap;
};
/** Context a language system gets with each line: who speaks, their culture style, and which table entry produced it. */
export type LeaderLineContext={speaker:string;society:string;culture:LeaderCulture;manner:LeaderManner;mood:LeaderMood;source:'opening'|'reply'|'game'};
export type LeaderLineWrap=(line:string,ctx:LeaderLineContext)=>string;
export type LeaderScreenView={
 line:string;expression:LeaderExpression;gesture:LeaderGesture;
 /** portrait mood (vocab Mood) for the face drawing */
 faceMood:'unknown'|'hostile'|'wary'|'neutral'|'friendly';
 backdrop:{culture:LeaderCulture;sky:'dawn'|'day'|'dusk'|'storm'};
 options:LeaderOption[];
};
export const MIN_OPTIONS=2,MAX_OPTIONS=5;
const MANNERS:LeaderManner[]=['warm','stern','guarded','proud','plain'];
const CULTURES:LeaderCulture[]=['river','upland','coast','steppe','forest','desert','island'];
export const mannerOf=(m:unknown):LeaderManner=>MANNERS.includes(m as LeaderManner)?m as LeaderManner:'plain';
export const cultureOf=(c:unknown):LeaderCulture=>CULTURES.includes(c as LeaderCulture)?c as LeaderCulture:'river';
/** Society relation numbers to a mood, the same thresholds the Council's neighbour card uses. trust/grievance are 0..1. */
export function moodFromRelation(r:{hostile?:boolean;ally?:boolean;known?:boolean;trust?:number;grievance?:number}):LeaderMood{
 if(r.hostile)return 'hostile';if(r.ally)return 'allied';
 const trust=r.trust??0,grievance=r.grievance??0;
 if(!(r.known||trust>0||grievance>0))return 'unknown';
 return grievance>trust+.2?'wary':trust>.3?'friendly':'neutral';
}
const pick=<T>(xs:readonly T[],seed:number)=>xs[Math.abs(Math.floor(seed))%xs.length];
const fill=(s:string,i:LeaderScreenInput)=>s.replace(/\{name\}/g,i.name).replace(/\{society\}/g,i.society);

/** Opening lines by manner and mood. {name} and {society} are filled in. */
export const OPENING:Record<LeaderManner,Record<LeaderMood,readonly string[]>>={
 warm:{
  unknown:['Strangers, and welcome. Sit by our fire; I am {name} of {society}.','Come in out of the wind. {society} has room for travellers.'],
  hostile:['I would rather we met as friends. Say what you came to say.','Even now, I will hear you. Speak plainly.'],
  wary:['You are welcome here, though some of my people remember old hurts.','Sit. We will see whether this goes better than last time.'],
  neutral:['Good to see you again. What brings you to {society}?','Come, warm your hands. What do you need?'],
  friendly:['Friends! The fire was built up the moment we saw you.','You honour us. Ask, and we will see what can be done.'],
  allied:['Kin of the hearth, welcome home. What shall we do together?','Our people stand with yours. Speak.'],
 },
 stern:{
  unknown:['I am {name}. You stand in the hall of {society}. State your purpose.','Few walk in here unasked. Why are you here?'],
  hostile:['You come armed to my hall, or you come to beg. Which?','Speak quickly. My guard has not sheathed a blade.'],
  wary:['I remember what your people did. Be brief.','You are tolerated. Do not test it.'],
  neutral:['Speak. I have little time and less patience.','What do you want of {society}?'],
  friendly:['You have been fair with us. I will listen.','Sit, if you must. You have earned that much.'],
  allied:['Our pact holds. What does it need from me today?','Ally. Say what must be done.'],
 },
 guarded:{
  unknown:['We do not know you. Keep your hands where we can see them.','Who sent you, and who walks behind you?'],
  hostile:['Every word you say will be weighed against what you have done.','Talk from there. No closer.'],
  wary:['We are listening. That is not the same as trusting.','Say it, and we will think on it. Later.'],
  neutral:['You may speak. We will decide in our own time.','What is it you want?'],
  friendly:['You have kept your word so far. Go on.','We have come to expect fair dealing from you.'],
  allied:['Between allies, a few things may be said openly. A few.','Our pact stands, for now. Speak.'],
 },
 proud:{
  unknown:['You stand before {name} of {society}. Remember it.','{society} receives you. Be worthy of it.'],
  hostile:['You have come to kneel, I hope.','Speak, and choose your words as if your village depends on them.'],
  wary:['You may yet win back some regard. Not today, perhaps.','Do not mistake my patience for welcome.'],
  neutral:['{society} is listening. Make it worth our while.','Well? Speak.'],
  friendly:['You please me. Ask, and {society} may be generous.','You are welcome at my side, for now.'],
  allied:['Our houses are bound. Let the valley see it.','Ally. Your request?'],
 },
 plain:{
  unknown:['I am {name}. We are {society}. And you?','Well met. What do you want?'],
  hostile:['We are at odds. If you have something to say, say it.','Talk, then. I am listening.'],
  wary:['Go on. Carefully.','Say what you came for.'],
  neutral:['What is it?','Speak, and we will answer.'],
  friendly:['Good to see you. What do you need?','Ask.'],
  allied:['Friend. What is it?','Our people stand together. What now?'],
 },
};
/** Replies after the player chose something: yes/no by action, flavoured by manner where it matters. */
const REPLY:Partial<Record<LeaderActionId,{yes:readonly string[];no:readonly string[]}>>={
 greet:{yes:['And you. May your stores be full this winter.','Greetings returned.'],no:['We will see.']},
 talk:{yes:['Ask, then.'],no:['There is nothing to say on that.']},
 trade:{yes:['Let us see what you carry.','Show me your goods.'],no:['We have nothing to trade you now.']},
 gift:{yes:['A generous hand. It will be remembered.','Thank you. This is noticed.'],no:['Keep it. You need it more.']},
 peace:{yes:['Send your messenger; we will hear the terms.','Peace, then, if your messenger brings it in good faith.'],no:['Not on those terms.']},
 'accept-peace':{yes:['It is sworn. Let the valley be quiet.'],no:['The offer has lapsed.']},
 'decline-peace':{yes:['So be it.'],no:['So be it.']},
 tribute:{yes:['You press hard. We will remember this.','Take it, and go.'],no:['You will have nothing from us.','Try it, and see what happens.']},
 ally:{yes:['Our herds may share the grass. Bring the compact.','Agreed. Our people will stand closer.'],no:['We are not ready to bind ourselves to you.']},
 marry:{yes:['A marriage between our houses. Good.'],no:['Not yet.']},
};
const SKY:Record<LeaderMood,LeaderScreenView['backdrop']['sky']>={unknown:'dawn',hostile:'storm',wary:'dusk',neutral:'day',friendly:'day',allied:'dawn'};
const FACE:Record<LeaderMood,LeaderScreenView['faceMood']>={unknown:'unknown',hostile:'hostile',wary:'wary',neutral:'neutral',friendly:'friendly',allied:'friendly'};
/** Expression from mood and manner; the last reaction overrides for one beat. */
export function expressionFor(mood:LeaderMood,manner:LeaderManner,last?:LeaderReaction|null):LeaderExpression{
 if(last){
  if(last.action==='tribute')return last.ok?'frown':'angry';
  if(last.action==='leave'||last.action==='decline-peace')return mood==='hostile'?'angry':'calm';
  if(!last.ok)return mood==='hostile'?'angry':'frown';
  return manner==='stern'||manner==='guarded'?'calm':'smile';
 }
 if(mood==='hostile')return 'angry';
 if(mood==='wary')return manner==='warm'?'calm':'wary';
 if(mood==='friendly'||mood==='allied')return manner==='stern'||manner==='guarded'?'calm':'smile';
 if(mood==='unknown')return manner==='warm'?'smile':manner==='plain'?'calm':'wary';
 return manner==='proud'||manner==='stern'?'wary':'calm';
}
export function gestureFor(mood:LeaderMood,manner:LeaderManner,last?:LeaderReaction|null):LeaderGesture{
 if(last){if(!last.ok)return 'shake';if(last.action==='tribute')return 'point';return 'nod';}
 if(mood==='hostile')return manner==='guarded'?'fold':'point';
 if(manner==='proud'||manner==='guarded')return 'fold';
 if(mood==='friendly'||mood==='allied'||manner==='warm')return 'welcome';
 return 'still';
}
/** Option order: what a player most plausibly wants first, by mood. Leave is always last and always present. */
const ORDER:Record<LeaderMood,readonly LeaderActionId[]>={
 hostile:['accept-peace','peace','tribute','decline-peace','talk','more'],
 wary:['accept-peace','greet','talk','peace','gift','trade','land','ally','marry','tribute','decline-peace','more'],
 unknown:['greet','talk','trade','land','peace','gift','ally','marry','tribute','more'],
 neutral:['accept-peace','talk','trade','gift','land','ally','marry','greet','peace','tribute','decline-peace','more'],
 friendly:['accept-peace','trade','ally','marry','talk','gift','land','greet','peace','tribute','decline-peace','more'],
 allied:['trade','marry','talk','gift','land','greet','ally','tribute','more'],
};
const LABEL:Record<LeaderActionId,string>={greet:'Greet them',talk:'Ask about their people',trade:'Propose a trade',gift:'Offer a gift',peace:'Ask for peace',land:'Buy or sell a town','accept-peace':'Accept their peace','decline-peace':'Refuse their offer',tribute:'Demand tribute',ally:'Propose an alliance',marry:'Arrange a marriage',more:'More options…',leave:'Leave'};
const TONE:Record<LeaderActionId,LeaderTone>={greet:'friendly',talk:'neutral',trade:'neutral',gift:'friendly',peace:'friendly',land:'neutral','accept-peace':'friendly','decline-peace':'firm',tribute:'hostile',ally:'friendly',marry:'friendly',more:'neutral',leave:'neutral'};
/** Proud and stern leaders hear demands differently: label it so the player knows the risk. */
const tributeHint=(m:LeaderManner)=>m==='proud'||m==='stern'?'They will not forget this':'They may give, but will resent it';

export function leaderScreenView(i:LeaderScreenInput):LeaderScreenView{
 const manner=mannerOf(i.manner),culture=cultureOf(i.culture),mood=i.mood,seed=i.seed??0;
 const byId=new Map<LeaderActionId,LeaderAction>();for(const a of i.actions)if(!byId.has(a.id))byId.set(a.id,a);
 const toOption=(a:LeaderAction):LeaderOption=>{const hint=a.hint??(a.id==='tribute'?tributeHint(manner):undefined);
  return {id:a.id,label:a.label??LABEL[a.id],tone:TONE[a.id],disabled:!a.available,...(hint?{hint}:{}),...(!a.available&&a.reason?{reason:a.reason}:{})};};
 const order=[...ORDER[mood],...(Object.keys(LABEL) as LeaderActionId[])].filter((id,ix,arr)=>id!=='leave'&&arr.indexOf(id)===ix);
 const slots=MAX_OPTIONS-1;
 const open=order.map(id=>byId.get(id)).filter((a):a is LeaderAction=>!!a&&a.available);
 const blocked=order.map(id=>byId.get(id)).filter((a):a is LeaderAction=>!!a&&!a.available&&!!a.reason);
 let chosen=open.slice(0,slots);
 // 'more' must survive the cut when it is offered: it is the door to everything else.
 const more=byId.get('more');
 if(more?.available&&!chosen.includes(more)){chosen=[...chosen.slice(0,slots-1),more];}
 if(chosen.length<slots)chosen=[...chosen,...blocked.slice(0,slots-chosen.length)];
 const leave=byId.get('leave')??{id:'leave' as const,available:true};
 const options=[...chosen.map(toOption),toOption({...leave,available:true})];
 if(options.length<MIN_OPTIONS)options.unshift(toOption({id:'greet',available:true}));
 let line:string,source:LeaderLineContext['source']='opening';
 if(i.last){
  const r=REPLY[i.last.action],pool=r?(i.last.ok?r.yes:r.no):null;
  line=i.last.text||(pool?pick(pool,seed+i.last.action.length):'');source=i.last.text?'game':'reply';
  if(!line){line=pick(OPENING[manner][mood],seed);source='opening';}
 }else line=pick(OPENING[manner][mood],seed);
 line=fill(line,i);
 if(i.wrapLine){try{const w=i.wrapLine(line,{speaker:i.name,society:i.society,culture,manner,mood,source});if(typeof w==='string'&&w)line=w;}catch{/* a broken wrapper never hides the line */}}
 return {line,expression:expressionFor(mood,manner,i.last),gesture:gestureFor(mood,manner,i.last),faceMood:FACE[mood],backdrop:{culture,sky:SKY[mood]},options};
}
/** Face drawing mood for an expression (the portrait has four mouths/brows). */
export const faceForExpression=(e:LeaderExpression):LeaderScreenView['faceMood']=>e==='smile'?'friendly':e==='angry'?'hostile':e==='wary'||e==='frown'?'wary':'neutral';
