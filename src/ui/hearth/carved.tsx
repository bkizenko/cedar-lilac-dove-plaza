/** Carved reliefs from the original Hearthwild art batch on f015a8fe.
 * Use one shared sheet for resources, construction prices and dock controls.
 * The underlying label and keyboard target stay on the Hearth control. */
const cells={"build": [6, 0], "people": [0, 5], "ages": [0, 0], "council": [1, 2], "column": [7, 1], "map": [4, 4], "castle": [2, 1], "food": [2, 3], "wood": [5, 7], "stone": [5, 6], "iron": [1, 4], "copper": [0, 2], "grain": [4, 3], "water": [3, 7], "heart": [6, 3], "stores": [6, 6], "person": [1, 5], "scroll": [7, 5], "bow": [5, 0]} as const;
export type Relief=keyof typeof cells;
export function Carved({name,size=32}:{name:Relief;size?:number}){
 const [x,y]=cells[name];
 return <i aria-hidden="true" className="hw-relief" style={{width:size,height:size,backgroundPosition:`${x*100/7}% ${y*100/7}%`}}/>;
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
