import type { Unit } from "./types";
import {cultureGivenName} from "./cultureNaming";
const cache = new WeakMap<Unit, ReturnType<typeof calculate>>();
export function predisposition(u:Unit) {
  let value=cache.get(u);if(!value){value=calculate(u);cache.set(u,value);}return value;
}
/** Stable identity-based predispositions: no random rerolls on loading or changing jobs. */
function calculate(u: Unit) {
  const sample=(salt:number)=>{
    let n=Math.imul(u.id ^ salt, 0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((n^(n>>>16))>>>0)/4294967295;
  };
  const bell=(salt:number)=>(sample(salt)+sample(salt+1)+sample(salt+2))/3;
  const size=0.88+bell(101)*0.24;
  return {size, appetite:size*size, strength:size*(0.9+bell(201)*0.2),
    speed:(0.9+bell(301)*0.2)/size, fighting:0.85+bell(401)*0.3,
    trading:0.8+bell(501)*0.4};
}

export function personName(u:Unit) {
  const base=baseName(u);
  return u.originTribe?`${base} (${u.originTribe.name})`:base;
}
function baseName(u:Unit) {
  if(u.name)return u.name;
  const given=["Aren","Bela","Cora","Dara","Eren","Fara","Galen","Hana","Iven","Jora","Kelan","Lina","Maren","Nara","Orin","Pera","Rian","Sela","Taren","Vela"];
  return given[u.id%given.length];
}

/** Given names now come from the per-society culture phonologies (cultureNaming.ts); no surnames. */
export function citizenName(seed:number,id:number,team:number) {
  return cultureGivenName(seed,id,team);
}

/** Invented phonologies, rather than modern English place names or surnames. */
export function prehistoricName(seed:number,identity:number) {
  const languages=[
    [["Ak","Ur","En","Shur","Tal","Or","Khur","Nim"],["ara","umu","esh","aku","on","ila","un","eth"]],
    [["Tu","Ka","Ou","Na","Sha","Ku","Ar","Esh"],["raka","lun","mar","nak","aru","mai","ruk","ana"]],
    [["Ish","Ush","Kar","Thur","Oru","Aga","Kel","Mok"],["enna","ush","ani","ara","um","esh","aku","or"]],
  ];
  let h=Math.imul(seed^identity,0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);h=(h^(h>>>16))>>>0;
  const [starts,ends]=languages[(seed>>>0)%languages.length];
  return starts[h%starts.length]+ends[(h>>>8)%ends.length];
}
const grit=new WeakMap<Unit,number>();
/** How long this body lasts without food, against the common run. Hunger takes the frail first and leaves the tough to eat what little still comes in, so a famine thins a people instead of ending it in an hour.
 *  Drawn once from who they are, like the other gifts. */
export function endurance(u:Unit):number{
  let v=grit.get(u);if(v===undefined){let n=Math.imul(u.id^911,0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);const s=((n^(n>>>16))>>>0)/4294967295;grit.set(u,v=.75+2.6*s*s);}return v;
}
