/** WHAT STANDS IN THE WORKPLACES. Every building with walls and a roof has its own inside: looms in a weaving hall, a press and type in a printing shop, turbines in a power station, bars in a prison.
 *  A room is told as lists: along the back wall, along the two sides, and down the middle. They are set out here so that nothing stands in the way of anything else, whatever the size of the house. Yards, wells, fields and mines are open to the sky and have none. */
import type {Building} from './types';
import type {ThingKind,Thing} from './roomPlan';
export type WorkThing='bookcase'|'schooldesk'|'board'|'vat'|'pool'|'cell'|'printpress'|'screwpress'|'mill'|'turbine'|'switches'|'servers'|'telescope'|'bell'|'greatlamp'|'furnace'|'ladle'|'spinframe'|'tank'|'rocket'|'belt'|'bricks'|'scales'|'stage'|'cabinet'|'centrifuge'|'labbench'|'tree'|'filter'|'reel'|'solarpanels'|'wastecask'|'wheels'|'counter'|'typedesk'|'potwheel'|'fuller'|'sickbed'|'throne'|'ovens'|'coinpress'|'pumpset'|'cartwheel'|'rollers';
/** A thing, what the eye reads on it, and how many. */
type Item=ThingKind|readonly [ThingKind,string?,number?];
export type WorkRoom={h:number;/** how the walls are: a craftsman's house, a works, a public hall */look:'craft'|'works'|'public';back?:readonly Item[];left?:readonly Item[];right?:readonly Item[];mid?:readonly Item[];/** what those who work here are seen doing */does?:readonly string[];/** no smaller than this: what stands in here is big */min?:readonly [number,number]};
const R=(look:WorkRoom['look'],h:number,o:Omit<WorkRoom,'look'|'h'>):WorkRoom=>({look,h,...o});
export const WORK_ROOMS:Readonly<Record<string,WorkRoom>>={
 fibreWorkshop:R('craft',2.6,{back:[['bale','Flax and hemp'],['basket','Spindles']],left:[['loom','Loom']],right:[['chest','Cloth']],does:['spin','weave','sew']}),
 potter:R('craft',2.6,{back:[['shelf','Pots, drying'],['jar']],left:[['potwheel','Potter\'s wheel']],right:[['jar','Wet clay'],['jar']],does:['knead']}),
 press:R('craft',2.8,{back:[['casks','Wine and oil',5]],left:[['jar'],['jar','Oil']],right:[['basket','Grapes and olives'],['jar']],mid:[['screwpress','The press']],does:['crank']}),
 keep:R('public',4.6,{back:[['banner'],['throne','The lord\'s seat'],['banner']],left:[['rack','Weapons',7],['chest'],['bed']],right:[['casks','Stores for a siege',5],['sack','Grain'],['sack']],mid:[['bigfire'],['table']],does:['talk','eat']}),
 watermill:R('craft',3,{back:[['sack','Flour'],['sack'],['sack']],left:[['sack','Grain'],['basket']],right:[['chest'],['sack']],mid:[['mill','The wheel outside turns the stones']],does:['grindRotary']}),
 windmill:R('craft',3.4,{back:[['sack','Flour'],['sack']],left:[['sack','Grain']],right:[['basket']],mid:[['mill','The sails above turn the stones']],does:['grindRotary']}),
 tabletHouse:R('craft',2.7,{back:[['bookcase','Tablets of clay'],['bookcase','Tablets of clay']],left:[['jar','Wet clay'],['bookcase']],right:[['bookcase']],mid:[['table','A tablet, half written']],does:['sit','listen']}),
 pumpHouse:R('works',3.2,{back:[['pumpset','Pump'],['pumpset','Pump']],left:[['toolbench']],right:[['valves','Valves']],mid:[['pipes']],does:['crank']}),
 wheelwright:R('craft',2.8,{back:[['wheels','Wheels'],['logs','Seasoned wood']],left:[['toolbench','Tools']],right:[['wheels']],mid:[['cartwheel','A wheel, being made']],does:['build']}),
 mootHall:R('public',4.4,{back:[['banner'],['throne','The speaker sits here'],['banner']],left:[['bench'],['bench'],['bench']],right:[['bench'],['bench'],['bench']],mid:[['bigfire']],does:['sitTalk','listen']}),
 weavingHall:R('craft',2.9,{back:[['loom','Loom'],['bale','Wool']],left:[['loom'],['basket']],right:[['loom'],['basket','Yarn']],does:['weave','spin']}),
 dyeHouse:R('craft',2.8,{back:[['bale','Undyed cloth'],['shelf','Colours']],left:[['vat','Dye',0]],right:[['vat','Dye',1]],does:['stir']}),
 bathhouse:R('public',4,{back:[['bench'],['jar','Oil for the skin'],['bench']],left:[['bench'],['basket','Towels']],right:[['bench'],['jar']],mid:[['pool','Warm water: the fire is under the floor']],does:['sitTalk','sit']}),
 theatre:R('public',4.8,{back:[['stage','The stage']],left:[['chest','Masks and costumes']],right:[['drum']],mid:[['bench'],['bench'],['bench']],does:['listen','play']}),
 mint:R('craft',3,{back:[['chest','Silver'],['furnace','Metal is melted here']],left:[['coinpress','Coins are struck here'],['scales','Scales']],right:[['chest','New coins'],['chest']],does:['smith']}),
 schoolhouse:R('public',3.2,{back:[['bookcase','Books'],['board','Today\'s lesson'],['bookcase']],left:[['bench'],['bench']],right:[['bench'],['bench']],mid:[['desk'],['schooldesk'],['schooldesk'],['schooldesk']],does:['talk','sit','listen']}),
 university:R('public',4.2,{back:[['bookcase','Books'],['board','A proof, half finished'],['bookcase']],left:[['bookcase'],['labbench','Glass and scales'],['bookcase']],right:[['bookcase'],['maptable','The stars, as measured'],['bookcase']],mid:[['schooldesk'],['schooldesk'],['schooldesk']],does:['talk','sit','listen']}),
 hospital:R('public',3.2,{back:[['cabinet','Medicines'],['cabinet','Bandages']],left:[['sickbed'],['sickbed'],['sickbed']],right:[['sickbed'],['sickbed'],['sickbed']],mid:[['table']],does:['nurse']}),
 lazaret:R('public',3,{back:[['cabinet','Vinegar and herbs'],['chest']],left:[['sickbed','Kept apart until well'],['sickbed'],['sickbed']],right:[['sickbed'],['sickbed'],['sickbed']],does:['nurse']}),
 lighthouse:R('craft',3.4,{back:[['barrel','Lamp oil'],['barrel']],left:[['coil']],right:[['bed','The keeper sleeps by day']],mid:[['greatlamp','The light']],does:['tend']}),
 fullingMill:R('craft',3,{back:[['bale','Rough cloth'],['bale','Finished cloth']],left:[['fuller','Hammers beat the cloth close']],right:[['vat','Fuller\'s earth and water',2]],does:['stir']}),
 bellTower:R('craft',4.2,{back:[['chest']],left:[['coil','Spare rope']],right:[['bench']],mid:[['bell','Pull, and all hear it']],does:['hang']}),
 blastForge:R('works',4,{back:[['furnace','Iron runs from here'],['furnace']],left:[['coal','Charcoal'],['toolbench']],right:[['ladle','Molten iron'],['crate','Pig iron']],mid:[['anvil']],does:['smith']}),
 inkhouse:R('craft',2.7,{back:[['shelf','Inks and colours']],left:[['vat','Lampblack and oil',3]],right:[['jar','Gum'],['jar']],does:['stir','grind']}),
 ironworks:R('works',4.6,{back:[['furnace','The furnace'],['furnace']],left:[['coal','Coke'],['ladle','Molten iron'],['toolbench']],right:[['crate','Pig iron'],['crate'],['wheels','Iron wheels']],mid:[['rollers','Rollers'],['anvil']],does:['smith','crank']}),
 brickworks:R('works',3.4,{back:[['ovens','Kilns'],['ovens']],left:[['bricks','Bricks'],['bricks']],right:[['bricks','Bricks, drying'],['jar','Clay']],mid:[['table','Moulds']],does:['knead']}),
 colliery:R('works',4,{back:[['lift','The cage down to the coal']],left:[['coal','Coal'],['lockers','Miners\' clothes']],right:[['steamengine','It winds the cage']],does:['crank']}),
 powerStation:R('works',5,{back:[['boiler','Boiler'],['boiler']],left:[['coal','Coal'],['gauges','Steam pressure']],right:[['switches','To the town']],mid:[['turbine','Generator'],['pipes']],does:['crank'],min:[10,9.6]}),
 machineShop:R('works',3.8,{back:[['toolbench','Lathe'],['toolbench']],left:[['toolbench','Drills'],['crate','Parts']],right:[['lockers'],['crate']],mid:[['belt','Parts on their way']],does:['build','crank']}),
 telegraphOffice:R('public',2.9,{back:[['switches','The lines']],left:[['typedesk','The key']],right:[['bench','People wait for news']],does:['sit']}),
 oilWell:R('works',3.6,{back:[['pumpset','The pump goes day and night']],left:[['drums','Oil']],right:[['toolbench']],does:['crank']}),
 refinery:R('works',5,{back:[['filter','Hot oil parts into fuels'],['filter'],['filter']],left:[['drums','Fuel'],['drums']],right:[['gauges'],['valves','Valves']],mid:[['pipes']],does:['crank']}),
 substation:R('works',3,{back:[['switches','Danger']],left:[['capacitor']],right:[['capacitor']],does:['crank']}),
 waterworks:R('works',4.2,{back:[['filter','Sand filters'],['filter'],['filter']],left:[['pumpset','Pumps'],['pumpset']],right:[['valves'],['gauges']],mid:[['pool','Clean water']],does:['crank']}),
 sewageWorks:R('works',3.8,{back:[['filter'],['filter']],left:[['pumpset','Pumps']],right:[['valves']],mid:[['pool','It settles here']],does:['crank']}),
 drainWorks:R('works',3.6,{back:[['pumpset','Pumps'],['pumpset']],left:[['toolbench']],right:[['valves']],mid:[['steamengine','It drives the pumps']],does:['crank']}),
 nitrogenWorks:R('works',4.8,{back:[['filter','Air goes in, fertiliser comes out'],['filter'],['filter']],left:[['gauges'],['valves']],right:[['pallet','Fertiliser'],['pallet']],mid:[['pipes']],does:['crank']}),
 radioStation:R('public',3,{back:[['radio','On the air'],['cabinet','Records']],left:[['typedesk']],right:[['sofa']],does:['sitTalk']}),
 armourWorks:R('works',5,{back:[['toolbench'],['shells','Shells',4],['toolbench']],left:[['crate','Tracks'],['lockers']],right:[['drums','Fuel'],['crate','Armour plate']],mid:[['tank','Nearly finished']],does:['build']}),
 airfield:R('works',5,{back:[['toolbench'],['propeller','Spare propeller'],['toolbench']],left:[['bombs','Bombs'],['drums','Fuel']],right:[['lockers','Flying clothes'],['crate']],mid:[['aircraft','Being made ready']],does:['build']}),
 airport:R('public',4.4,{back:[['desk','Tickets'],['board','To and from'],['desk']],left:[['sofa'],['sofa']],right:[['crate','Bags'],['pallet','For the hold']],mid:[['sofa']],does:['sitTalk']}),
 arsenal:R('works',3.6,{back:[['shells','Shells',5],['powdercase','Powder']],left:[['rack','Rifles',8],['crate','Cartridges']],right:[['shells',undefined,5],['bombs']],does:['build']}),
 observatory:R('public',4.4,{back:[['bookcase','Star tables']],left:[['desk']],right:[['bookcase']],mid:[['telescope','Tonight\'s sky']],does:['listen']}),
 reactor:R('works',5,{back:[['switches'],['reactordoor','Only with a badge'],['switches']],left:[['console','Control rods'],['console']],right:[['gauges'],['console']],mid:[['core','The core']],does:['sit']}),
 uraniumMine:R('works',3.8,{back:[['lift','Down to the ore']],left:[['lockers','Suits']],right:[['drums','Ore, in drums']],does:['crank']}),
 enrichmentWorks:R('works',4,{back:[['switches'],['console','All must turn alike'],['switches']],left:[['centrifuge','They spin day and night'],['centrifuge'],['centrifuge'],['centrifuge'],['centrifuge']],right:[['centrifuge'],['centrifuge'],['centrifuge'],['centrifuge'],['centrifuge']],mid:[['pipes']],does:['listen']}),
 weaponsLab:R('works',3.2,{back:[['board','Do not wipe']],left:[['labbench']],right:[['console'],['reactordoor']],does:['listen']}),
 rocketBase:R('works',5,{back:[['switches']],left:[['console','Two keys']],right:[['drums']],mid:[['rocket','It waits']],does:['listen']}),
 radarStation:R('public',3,{back:[['bigscreen','Everything in the air']],left:[['console']],right:[['console']],does:['sit']}),
 hotline:R('public',2.9,{back:[['typedesk','A line that is never cut']],left:[['plant']],right:[['sofa']],does:['sit']}),
 wasteVault:R('works',4,{back:[['reactordoor','Not to be opened for ten thousand years']],left:[['wastecask','Spent fuel'],['wastecask'],['wastecask']],right:[['wastecask'],['wastecask'],['wastecask']],does:['listen']}),
 chipWorks:R('works',3.6,{back:[['console'],['filter','Not one grain of dust'],['console']],left:[['labbench','Chips, under glass'],['labbench'],['labbench']],right:[['loader','It never drops one'],['labbench']],mid:[['belt']],does:['listen']}),
 dataHall:R('works',3.2,{back:[['servers'],['servers'],['servers']],left:[['servers','Everything we know'],['servers'],['servers']],right:[['servers'],['servers'],['servers']],mid:[['console']],does:['sit']}),
 cableHouse:R('works',2.9,{back:[['servers'],['servers']],left:[['reel','It runs under the sea']],right:[['switches']],does:['listen']}),
 newsroom:R('public',3,{back:[['bookcase'],['bigscreen','Tomorrow\'s first page'],['bookcase']],left:[['typedesk'],['typedesk'],['typedesk']],right:[['typedesk'],['typedesk'],['typedesk']],mid:[['maptable','Pictures for the page']],does:['sitTalk','talk','sit']}),
 robotWorks:R('works',3.4,{back:[['console']],left:[['loader','A robot, building robots']],right:[['loader'],['crate','Joints']],mid:[['belt']],does:['listen'],min:[8,7.6]}),
 spaceport:R('works',5,{back:[['console'],['bigscreen','All systems ready'],['console']],left:[['console'],['lockers','Suits']],right:[['console'],['pod','For the long sleep']],mid:[['rocket','The next one up']],does:['sit','talk']}),
 batteryHouse:R('works',3.2,{back:[['switches']],left:[['capacitor','Sunshine, kept for the night'],['capacitor'],['capacitor'],['capacitor']],right:[['capacitor'],['capacitor'],['capacitor'],['capacitor']],does:['listen']}),
 panelWorks:R('works',3.6,{back:[['solarpanels','Finished panels'],['solarpanels']],left:[['loader']],right:[['labbench','Cells'],['crate']],mid:[['belt']],does:['listen']}),
 dome:R('public',5,{back:[['garden'],['reactordoor','The lock. Outside there is no air'],['garden']],left:[['sofa'],['pod']],right:[['pod'],['console','Air: good']],mid:[['tree','It was carried here as a seed'],['table']],does:['sitTalk','talk']}),
 airWorks:R('works',4,{back:[['filter','Breath'],['filter'],['filter']],left:[['gauges'],['garden']],right:[['valves'],['garden']],mid:[['pipes']],does:['listen']}),
 iceWorks:R('works',3.8,{back:[['filter','Ice becomes water'],['filter']],left:[['pumpset']],right:[['valves']],mid:[['pool','Meltwater']],does:['crank']}),
 growHouse:R('works',3.2,{back:[['garden'],['garden']],left:[['garden','Beans and greens'],['garden']],right:[['garden'],['garden']],does:['pick']}),
 closedGarden:R('public',4.4,{back:[['garden'],['garden']],left:[['tree','Apples'],['garden']],right:[['tree'],['garden']],mid:[['pool','Fish'],['bench']],does:['pick','sit']}),
 prison:R('public',3.2,{back:[['cell','Behind bars'],['cell']],left:[['cell'],['cell']],right:[['cell'],['rack',undefined,4]],mid:[['table']],does:['guard']}),
 exchange:R('public',4.2,{back:[['bookcase'],['board','Prices'],['bookcase']],left:[['typedesk'],['typedesk']],right:[['typedesk'],['typedesk']],mid:[['counter','Buying and selling']],does:['talk','sitTalk']}),
 countingHouse:R('public',3.4,{back:[['chest','Coins'],['bookcase','Who owes what'],['chest']],left:[['desk'],['bookcase']],right:[['desk'],['scales','Scales']],mid:[['counter']],does:['sit','talk']}),
 powderMill:R('works',2.8,{back:[['keg','No flame in here'],['keg'],['keg']],left:[['sack','Saltpetre']],right:[['sack','Charcoal and sulphur']],mid:[['mill','It grinds the powder']],does:['grindRotary']}),
 mercuryWorks:R('works',2.9,{back:[['ovens','The ore is roasted']],left:[['jar','Quicksilver']],right:[['jar','Do not breathe here']],does:['tend']}),
 printShop:R('craft',3,{back:[['cabinet','Letters of lead'],['bookcase','Printed sheets']],left:[['typedesk']],right:[['bale','Paper']],mid:[['printpress','The press']],does:['crank','listen']}),
 cottonMill:R('works',4,{back:[['steamengine','One engine moves it all']],left:[['spinframe','Threads'],['spinframe'],['spinframe']],right:[['spinframe'],['spinframe'],['bale','Cotton']],does:['spin','weave']}),
 steelworks:R('works',5,{back:[['furnace','Air is blown through the iron'],['furnace']],left:[['ladle','Steel'],['coal']],right:[['crate','Steel bars'],['toolbench']],mid:[['rollers','Rails and beams']],does:['smith']}),
 workersHall:R('public',4,{back:[['banner'],['counter','Dues, and help for the sick'],['banner']],left:[['bench'],['bookcase','A library of our own']],right:[['bench'],['bench']],mid:[['table'],['table']],does:['talk','listen','sitTalk']}),
};
export const WORK_SIZE:Record<WorkThing,[number,number]>={bookcase:[1.6,.42],schooldesk:[1.9,1],board:[2.2,.1],vat:[1.2,1.2],pool:[2.6,2.6],cell:[1.8,1.7],printpress:[1.2,1.8],screwpress:[1.5,1.2],mill:[1.7,1.7],turbine:[1.7,3],switches:[1.9,.4],servers:[1.2,.8],telescope:[1.5,1.9],bell:[1.3,1.3],greatlamp:[1.3,1.3],furnace:[1.9,1.5],ladle:[1.2,1.2],spinframe:[2.1,.8],tank:[2.3,3.5],rocket:[1.9,1.9],belt:[1,2.8],bricks:[1.2,.8],scales:[.9,.5],stage:[4.2,1.6],cabinet:[1.1,.42],centrifuge:[.6,.6],labbench:[1.7,.65],tree:[1.2,1.2],filter:[1.2,1.2],reel:[1.4,1.1],solarpanels:[1.6,.7],wastecask:[1.1,1.1],wheels:[1.5,.5],counter:[2.3,.7],typedesk:[1.4,.8],potwheel:[1,1],fuller:[1.8,1],sickbed:[1,2.1],throne:[1.2,1],ovens:[1.7,1.3],coinpress:[1,1],pumpset:[1.5,1],cartwheel:[1.3,1.3],rollers:[1.7,2.2]};
/** Hung on the wall or from the roof: they take a stretch of wall, but no floor. */
const FLAT:Partial<Record<ThingKind,number>>={banner:.95,bigscreen:2.6};
const AIR=new Set<ThingKind>(['pipes','conduit','hammock','lamp','net']);
export const workRoomOf=(b:Pick<Building,'type'>)=>WORK_ROOMS[b.type];
/** Sets the lists out in a room of w by d: nothing touches anything, the way in stays free, and there is a path on both sides of what stands in the middle. What finds no place is left out, the last named first. */
export function layRoom(r:WorkRoom,w:number,d:number,size:(k:ThingKind)=>[number,number]):{things:Thing[];stand:{x:number;z:number;yaw:number}[]}{
 const X=w/2,Z=d/2,things:Thing[]=[],stand:{x:number;z:number;yaw:number}[]=[],norm=(q:Item):{k:ThingKind;word?:string;n?:number}=>typeof q==='string'?{k:q}:{k:q[0],...(q[1]?{word:q[1]}:{}),...(q[2]!==undefined?{n:q[2]}:{})};
 /** a bed that shuts lies along the wall */const along=(k:ThingKind)=>k==='pod';const side=(k:ThingKind):[number,number]=>{const [a,b]=size(k);return along(k)?[b,a]:[a,b];};
 const fit=(list:readonly Item[]|undefined,room:number,flank=false)=>{const l=(list??[]).map(norm).map(t=>({t,len:FLAT[t.k]??(flank?side(t.k):size(t.k))[0],deep:(flank?side(t.k):size(t.k))[1]}));while(l.length&&l.reduce((n,q)=>n+q.len+.12,.12)>room){/* a named thing stays longer than a nameless one */let i=l.length-1;while(i>0&&l[i].t.word)i--;l.splice(l[i].t.word?l.length-1:i,1);}return l;};
 const back=fit(r.back,w-.1);{const gap=(w-back.reduce((n,q)=>n+q.len,0))/(back.length+1);let x=-X+gap;for(const q of back){const f=FLAT[q.t.k]!==undefined;things.push({...q.t,x:x+q.len/2,z:-Z+(f||q.deep<.2?.12:.08+q.deep/2)});x+=q.len+gap;}}
 // the sides begin where that which stands in the corner ends
 const deepAt=(s:number,reach:number)=>Math.max(0,...back.filter((q,i)=>!FLAT[q.t.k]&&s*things[i].x+q.len/2>X-.2-reach).map(q=>q.deep)),depth=[0,0];
 for(const s of[-1,1] as const){const list=(s<0?r.left:r.right)?.filter(q=>side(norm(q).k)[1]<X-.75),from=-Z+deepAt(s,Math.max(0,...(list??[]).map(q=>side(norm(q).k)[1])))+.22,to=Z-(X>2.7?.35:1.5),l=fit(list,to-from,true),gap=(to-from-l.reduce((n,q)=>n+q.len,0))/(l.length+1);let z=from+gap;
  for(const q of l){things.push({...q.t,x:s*(X-.08-q.deep/2),z:z+q.len/2,r:along(q.t.k)?0:s<0?1:3});depth[s<0?0:1]=Math.max(depth[s<0?0:1],q.deep);z+=q.len+gap;const sx=s*(X-.08-q.deep-.36);if(Math.abs(sx)>.45)stand.push({x:sx,z:z-gap-q.len/2,yaw:s*Math.PI/2});}}
 const lo=-X+.08+depth[0],hi=X-.08-depth[1],cx=(lo+hi)/2,mids=(r.mid??[]).map(norm);for(const t of mids.filter(t=>AIR.has(t.k)))things.push({...t,x:X>2.6?-X*.45:0,z:0});
 const deepBack=Math.max(0,...back.filter(q=>!FLAT[q.t.k]).map(q=>q.deep)),a=-Z+deepBack+.8,e=Z-1.75,floor=mids.filter(t=>!AIR.has(t.k)).map(t=>({t,s:size(t.k)})).filter(q=>q.s[0]+1.3<=hi-lo);
 while(floor.length&&floor.reduce((n,q)=>n+q.s[1]+.7,-.7)>e-a)floor.pop();
 {const gap=(e-a-floor.reduce((n,q)=>n+q.s[1],0))/(floor.length+1);let z=a+gap;for(const q of floor){things.push({...q.t,x:cx,z:z+q.s[1]/2});if(gap>.45||floor.length===1)stand.unshift({x:cx+(q.s[0]/2+.38),z:z+q.s[1]/2,yaw:-Math.PI/2});z+=q.s[1]+gap;}}
 return{things,stand};
}
