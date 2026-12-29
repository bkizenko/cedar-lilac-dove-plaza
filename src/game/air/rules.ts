/** What flies over a battle, for every people. Pure data. Speeds and heights are squeezed like the rest of the field: a biplane is some five times as fast as a running man here, not thirty. */
export const AIR_KINDS=['balloon','biplane','biplaneBomber','fighter','bomber','helicopter','jet','wingBomber','drone'] as const;
export type AirKind=typeof AIR_KINDS[number];
export type AirDef={name:string;/** what the player reads */line:string;/** first and last age it is offered in */age:number;until:number;/** metres a second, radians a second, metres of climb a second */speed:number;turn:number;climb:number;/** usual height */high:number;hp:number;
 /** machine guns that shoot forward: bullets a second, share of a man's health, rounds for one flight */guns?:{rate:number;hit:number;rounds:number;/** harm to another craft */bite:number};/** shoots back at whoever is behind it */tail?:number;
 /** bombs for one flight, how many in one go, and whose shell they burst like */bombs?:{n:number;stick:number;as:'mortar'|'modernHowitzer'};/** stands in the air this far from its mark, nose to it */hover?:number;/** rockets that find another craft: how many, from how far, what one does */missiles?:{n:number;reach:number;bite:number};/** hard to see: the share of the usual distance at which guns below find it */unseen?:number;/** seconds on its own ground for shot, bombs and patches */ready:number;/** half the wing span, for the eye and for what hits it */span:number};
export const AIRCRAFT:Readonly<Record<AirKind,AirDef>>=Object.freeze({
 balloon:{name:'Balloon',line:'Sees far. Your guns shoot straighter while it is up',age:6,until:7,speed:1.6,turn:.5,climb:2,high:24,hp:55,ready:0,span:3.4},
 biplane:{name:'Biplane',line:'Hunts other planes and balloons, and shoots up columns',age:7,until:7,speed:21,turn:1.25,climb:7,high:19,hp:70,guns:{rate:9,hit:.42,rounds:150,bite:3.2},ready:11,span:3.6},
 biplaneBomber:{name:'Biplane bomber',line:'Slow, with four bombs and a gunner behind',age:7,until:7,speed:16,turn:.7,climb:4,high:23,hp:130,tail:2.6,bombs:{n:4,stick:2,as:'mortar'},ready:16,span:5.4},
 fighter:{name:'Fighter',line:'Fast and well armed. Takes the sky first',age:8,until:8,speed:34,turn:1.45,climb:15,high:23,hp:180,guns:{rate:13,hit:.6,rounds:240,bite:5},ready:10,span:4.6},
 bomber:{name:'Bomber',line:'A row of heavy bombs. Needs fighters near it',age:8,until:8,speed:25,turn:.55,climb:7,high:29,hp:320,tail:5,bombs:{n:10,stick:5,as:'modernHowitzer'},ready:18,span:7.6},
 helicopter:{name:'Helicopter',line:'Stands in the air and fires rockets. Good against tanks',age:8,until:10,speed:17,turn:1.7,climb:7,high:15,hp:210,guns:{rate:9,hit:.5,rounds:260,bite:3},bombs:{n:12,stick:1,as:'mortar'},hover:30,ready:14,span:4.4},
 jet:{name:'Jet fighter',line:'Rockets that find other planes from far off',age:9,until:10,speed:50,turn:1.5,climb:24,high:27,hp:230,guns:{rate:16,hit:.65,rounds:220,bite:6},missiles:{n:4,reach:95,bite:95},ready:12,span:4.4},
 wingBomber:{name:'Flying wing',line:'Guns on the ground see it late. Many bombs',age:9,until:10,speed:31,turn:.6,climb:9,high:33,hp:340,bombs:{n:14,stick:7,as:'modernHowitzer'},unseen:.55,ready:20,span:8.2},
 drone:{name:'Drone',line:'Small, cheap, nobody on board. Send many',age:10,until:10,speed:21,turn:2.6,climb:12,high:10,hp:55,guns:{rate:4,hit:.3,rounds:90,bite:2.6},hover:22,ready:7,span:1.3},
});
export const isAirKind=(k:unknown):k is AirKind=>typeof k==='string'&&Object.hasOwn(AIRCRAFT,k);
export const AIR_RULES={mostCraft:24,/** they see each other, and what is on the ground, this far */sight:170,/** a bullet carries */bullets:40,/** a burst is let go when the aim is this near, radians */aim:.2,
 /** a dive goes down to this, and pulls away at this distance */low:7,away:11,awaySeconds:2.3,/** hurt more than this they fly home */limp:.32,/** patched up on the ground to */patch:.75,
 /** share of the spread that is left to guns whose fall of shot is seen from above, and how far that eye reaches */spotted:.55,eye:140,/** how long a wreck lies */wreck:45,
 /** people under an attack: how near it frightens them out of their place, and how far they jump */scatter:8,jump:4,
 /** hand guns against the sky: share of a craft each hit takes in points, and the odds at the edge of what they reach */up:{rifle:{odds:.05,bite:6,reach:48},machine:{odds:.13,bite:4.5,reach:62}},
 /** the anti-aircraft gun: how near its shell bursts, how wide, what it does in the middle */flak:{reach:120,wide:7,off:8,bite:26}} as const;
