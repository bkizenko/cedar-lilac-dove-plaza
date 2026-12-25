/** How a leader stands before you, from how things are between the two peoples. Pure numbers: the drawing only follows them.
 * The game's own relation decides; the sandbox moves the same numbers by hand. */
export type Feeling={/** 0..1 */trust:number;/** 0..1 how much they fear you */fear:number;/** 0..1 old hurts */quarrel:number;war:boolean;/** 0..1 what you have just given them */gift:number;/** 0..1 how much of their speech you follow */tongue:number};
export type Offer='gift'|'trade'|'peace'|'pact'|'threat';
export type Move='nod'|'refuse'|'rise'|'open'|'weapon'|'bow';
export type Bearing={/** 0 sits, 1 stands */stand:number;/** body turned away from you, radians */turn:number;/** forward lean: + bows, - leans back */lean:number;/** chin: + down, - up */chin:number;/** hands open towards you, 0..1 */open:number;/** hand on the weapon, 0..1 */weapon:number;/** 0 still .. 1 restless */unrest:number;sky:'day'|'dusk'|'storm'};
const c=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
/** -1 hates you .. 1 loves you. */
export const warmth=(f:Feeling)=>c(f.trust*1.1+f.gift*.3-f.quarrel*.9-(f.war?.7:0)-.15,-1,1);
/** Who fears you and does not love you bends; who fears nothing and hates you shows it. */
export function bearing(f:Feeling):Bearing{
 const w=warmth(f),bend=c(f.fear-.35)*c(1-w)*(f.war?.6:1),defiant=c(-w)*c(1-f.fear);
 return{stand:f.war||defiant>.25||bend>.3?1:0,turn:.62*defiant*(f.war?.5:1),lean:.32*bend-.06*defiant,chin:.3*bend-.14*defiant,open:c(w*1.3-.25)*.75,weapon:f.war?c(.45+defiant-bend*.8):c(defiant*1.3-.75),unrest:c(f.fear*.6+(f.war?.4:0)),sky:f.war?'storm':w<-.12?'dusk':'day'};
}
/** The sandbox's answer, on the same footing as the game's: a gift is refused only in hatred, trade needs little, a pact needs trust, peace needs weariness or fear. */
export function answers(f:Feeling,o:Offer):boolean{const w=warmth(f);
 return o==='gift'?w>-.6:o==='trade'?!f.war&&w>-.2:o==='peace'?w+f.fear*.8>-.35:o==='pact'?!f.war&&w>.3:/* a threat works on those who fear you */f.fear>.55&&f.fear>f.trust*.5;}
/** What the body says to an answer. */
export function moveFor(f:Feeling,o:Offer,yes:boolean):Move[]{
 if(o==='threat')return yes?['bow']:['rise','weapon'];
 if(!yes)return f.war||warmth(f)<-.45?['rise','refuse','weapon']:['refuse'];
 return o==='gift'?['rise','open']:o==='pact'?['rise','open','nod']:['nod'];
}
export const after=(f:Feeling,o:Offer,yes:boolean):Feeling=>({...f,...(o==='gift'&&yes?{gift:c(f.gift+.35),trust:c(f.trust+.08),quarrel:c(f.quarrel-.06)}:o==='trade'&&yes?{trust:c(f.trust+.05)}:o==='peace'&&yes?{war:false,quarrel:c(f.quarrel-.15)}:o==='pact'&&yes?{trust:c(f.trust+.12)}:o==='threat'?{fear:c(f.fear+.1),trust:c(f.trust-.2),quarrel:c(f.quarrel+(yes?.1:.25))}:{})});
/** From the game's relation (trust and grievance 0..1) to a feeling. `fear` is how much stronger you look than they. */
export const feelingOf=(r:{trust?:number;grievance?:number;hostile?:boolean;fear?:number;tongue?:number}):Feeling=>({trust:c(r.trust??0),quarrel:c(r.grievance??0),war:!!r.hostile,fear:c(r.fear??.2),gift:0,tongue:c(r.tongue??1)});
