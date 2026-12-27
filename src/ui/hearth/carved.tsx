import {SIGNS,type Sign,type SignName} from './signs';
/** One set of plain signs for goods, prices and the main buttons. What each means is on the control that shows it. */
export type Relief=SignName;
let count=0;const masks=new Map<string,string>();
export function Carved({name,size=32}:{name:Relief;size?:number}){
 const sign:Sign=SIGNS[name],id=masks.get(name)??(masks.set(name,`sign-cut-${name}-${++count}`),masks.get(name)!),holes=!!(sign.cut||sign.cutLine);
 return <svg aria-hidden="true" className="hw-sign" viewBox="0 0 24 24" width={size} height={size} fill="none" strokeLinecap="round" strokeLinejoin="round">
  {holes&&<mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/>{sign.cut&&<path d={sign.cut} fill="#000"/>}{sign.cutLine&&<path d={sign.cutLine} stroke="#000" strokeWidth={1.7}/>}</mask>}
  <g mask={holes?`url(#${id})`:undefined}>{sign.marks.map((m,i)=>m.f?<path key={i} d={m.f} fill={m.c??'currentColor'}/>:<path key={i} d={m.s} stroke={m.c??'currentColor'} strokeWidth={m.w??2}/>)}</g>
 </svg>;
}
const resource={food:'food',wood:'wood',stone:'stone',water:'water',people:'people',copper:'copper',iron:'iron',seeds:'grain',stability:'heart'} as const;
export function SupplyIcon({kind,size}:{kind:keyof typeof resource;size:number}){
 return <Carved name={resource[kind]} size={size}/>;
}
const art:Record<string,string>={"hut": "brush_hut", "warehouse": "raised_store", "hearth": "campfire", "dryrack": "meat_rack", "workshop": "toolmaking_spot", "tanner": "tanning_yard"};
export function portrait(type:string|undefined,size:number){
 const id=type&&art[type];
 return id?<img className="hw-building-art" src={`/hearth/dec22/${id}.png`} width={size} height={size} alt="" draggable={false}/>:null;
}
