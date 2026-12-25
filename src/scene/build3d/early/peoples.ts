/** How each people builds, age by age: which plans, which stuffs, which habits. Plans are plans.ts; what the ground and digs behind each choice are
 *  is written down in docs/BUILDINGS-EARLY.md. `hut` is the plain dwelling, `house` the better one of the same age. */
import type {CivId} from '../../civStyles';
import type {Ground} from '../materials';
import type {Build} from '../shell';
import type {Local} from '../materials';
import {court,flat,pitched,pitHouse,roundHouse,stilt,tent,tower,yurt,type CourtOpts,type DoorLook,type FlatOpts,type PitchOpts,type Site,type StiltOpts} from './plans';

export type Drawn={line?:unknown;[k:string]:unknown};
export type Plan=(b:Build,S:Site)=>Drawn;
type W=readonly [Plan,number];
/** What a household keeps by the wall. */
export type Yard='wood'|'jars'|'bigjar'|'basket'|'quern'|'mortar'|'bench'|'ledge'|'loom'|'hide'|'fish'|'herbs'|'garden'|'yarn'|'hurdle'|'shield'|'ladder'|'boat'|'saddle'|'stones'|'hay'|'sack'|'meat';
export type People={ground:Ground;own:Partial<Local>&{lime?:string;tile?:string;brick?:string};yard:readonly Yard[];hut:readonly (readonly W[])[];house:readonly (readonly W[])[]};
const R=(o:Parameters<typeof roundHouse>[2])=>(b:Build,S:Site)=>roundHouse(b,S,o) as Drawn;
const P=(o:PitchOpts)=>(b:Build,S:Site)=>pitched(b,S,o) as Drawn;
const F=(o:FlatOpts)=>(b:Build,S:Site)=>flat(b,S,o) as Drawn;
const C=(o:CourtOpts)=>(b:Build,S:Site)=>court(b,S,o) as Drawn;
const K=(o:StiltOpts)=>(b:Build,S:Site)=>stilt(b,S,o) as Drawn;
const T=(o:Parameters<typeof tent>[2])=>(b:Build,S:Site)=>tent(b,S,o) as Drawn;
const Pit=(o:Parameters<typeof pitHouse>[2])=>(b:Build,S:Site)=>pitHouse(b,S,o) as Drawn;
const Y=(o:Parameters<typeof yurt>[2])=>(b:Build,S:Site)=>yurt(b,S,o) as Drawn;
const Tw=(o:Parameters<typeof tower>[2])=>(b:Build,S:Site)=>tower(b,S,o) as Drawn;
const hide:DoorLook={leaf:'hide'},mat:DoorLook={leaf:'mat'},plank:DoorLook={leaf:'plank'},painted:DoorLook={leaf:'plank',frame:'paint'},stoneDoor:DoorLook={leaf:'plank',frame:'stone'};

/** First camps, by the land they stand in. */
export const CAMP:Record<Ground,readonly W[]>={
 cold:[[T({form:'cone',hem:'stones'}),3],[T({form:'bone',hem:'bones'}),2],[T({form:'dome',cover:'hide',hem:'stones'}),2],[T({form:'ridge',hem:'stones'}),1]],
 temperate:[[T({form:'dome',cover:'thatch',hem:'none'}),3],[T({form:'cone',hem:'stones'}),2],[T({form:'dome',cover:'bark',hem:'logs'}),2],[T({form:'lean',cover:'bark'}),1]],
 wet:[[T({form:'lean',cover:'thatch'}),2],[T({form:'dome',cover:'reed',hem:'none'}),3],[T({form:'dome',cover:'bark',hem:'logs'}),1],[T({form:'ridge',cover:'reed',hem:'none'}),1]],
 arid:[[T({form:'dome',cover:'reed',hem:'stones'}),3],[T({form:'lean',cover:'reed'}),2],[T({form:'ridge',cover:'hide',hem:'stones'}),2],[T({form:'dome',cover:'hide',hem:'stones'}),1]],
};
const same=(a:readonly W[]):readonly (readonly W[])[]=>[a,a,a,a];void same;
export const PEOPLES3D:Record<CivId,People>={
 // cold coast: turf and stave longhouses
 skoldar:{ground:'cold',own:{turf:'#6d7650'},yard:['wood','fish','hide','sack','bench','stones','shield'],
  hut:[[[P({wall:'daub',roof:'thatch',ends:'round',pitch:1.05,h:2.1,door:hide,windows:0}),3],[T({form:'cone',hem:'stones'}),1],[Pit({roof:'turf',form:'square',bank:'b.stone'}),2]],
   [[P({wall:'daub',roof:'thatch',ends:'hip',pitch:1.05,h:2.1,windows:0}),2],[P({wall:'turf',roof:'turf',pitch:.85,h:2.15,windows:0,verge:.12,eave:.3}),3]],
   [[P({wall:'turf',roof:'turf',pitch:.8,h:2.15,windows:0,verge:.12,eave:.3}),3],[P({wall:'stone',roof:'thatch',ends:'round',pitch:.95,h:2.1,windows:0}),2]],
   [[P({wall:'turf',roof:'turf',pitch:.85,h:2.2,windows:1,verge:.14,eave:.3}),2],[P({wall:'plank',roof:'turf',pitch:.8,socle:'b.stone',windows:1}),2]]],
  house:[[[P({wall:'plank',roof:'thatch',ends:'hip',pitch:1.05,windows:0}),2],[P({wall:'daub',roof:'thatch',ends:'round',pitch:1.05,windows:0}),2]],
   [[P({wall:'plank',roof:'thatch',ends:'round',pitch:1.0,socle:'b.stone',porch:'none',windows:1}),2],[P({wall:'turf',roof:'turf',pitch:.85,windows:0,verge:.14}),2]],
   [[P({wall:'stone',roof:'thatch',ends:'hip',pitch:1.0,windows:1}),2],[P({wall:'plank',roof:'turf',pitch:.85,socle:'b.stone',porch:'front',windows:1}),3]],
   [[P({wall:'plank',roof:'plank',pitch:1.15,socle:'b.stone',hood:.35,porch:'front',windows:2,winLook:'shutter'}),3],[P({wall:'stone',roof:'turf',pitch:.85,windows:1}),2]]]},
 // misty hill country: round houses of wattle and drystone
 brythen:{ground:'temperate',own:{mud:'#a98f68',thatch:'#9c8a62'},yard:['wood','quern','wood','garden','hide','basket','jars','loom'],
  hut:[[[R({wall:'daub',pitch:1.05,sag:.03,door:hide}),4],[T({form:'dome',cover:'thatch',hem:'none'}),1],[P({wall:'weave',roof:'thatch',ends:'round',pitch:1.1,h:2.05,door:hide,windows:0}),1]],
   [[R({wall:'daub',pitch:1.1,porch:.75}),2],[R({wall:'stone',pitch:1.05,apex:'tuft'}),2],[R({wall:'weave',pitch:1.1,door:hide}),1]],
   [[R({wall:'daub',pitch:1.12,porch:.8,courses:3}),3],[R({wall:'stone',pitch:1.1}),2]],
   [[R({wall:'lime',pitch:1.1,porch:.8,courses:3,paint:0}),3],[R({wall:'stone',pitch:1.12,porch:.7}),2],[P({wall:'daub',roof:'thatch',pitch:1.05}),1]]],
  house:[[[P({wall:'daub',roof:'thatch',ends:'hip',pitch:1.1,windows:0}),2],[R({wall:'daub',pitch:1.1,porch:.7}),2]],
   [[R({wall:'daub',pitch:1.15,porch:.95,courses:2}),3],[R({wall:'stone',socle:false,pitch:1.1,porch:.8}),2]],
   [[R({wall:'daub',pitch:1.15,porch:1,courses:4,apex:'plait'}),3],[Tw({wall:'stone',size:.86}),1],[R({wall:'stone',pitch:1.15,porch:.9,courses:3}),2]],
   [[R({wall:'lime',paint:1,pitch:1.15,porch:1,courses:4,apex:'plait'}),3],[Tw({wall:'stone',size:.9}),1],[P({wall:'frame',roof:'thatch',socle:'b.stone',pitch:1.1,windows:2}),2]]]},
 // sunny coast: stone foot, mud brick, porch with two posts, then tiled courts
 aureline:{ground:'temperate',own:{mud:'#c2a47a',stone:'#bdb39d',lime:'#e9dfc9',tile:'#b0623f'},yard:['jars','bigjar','bench','garden','loom','basket','quern'],
  hut:[[[P({axis:'z',wall:'daub',socle:'b.stone',roof:'thatch',pitch:.95,porch:'none',door:mat,windows:0}),3],[R({wall:'daub',socle:'b.stone',pitch:.9,door:mat}),1],[P({axis:'x',ends:'apse',wall:'daub',socle:'b.stone',roof:'thatch',pitch:.9,door:mat}),1]],
   [[F({wall:'lime',lower:'b.stone',upper:'none',stair:'ladder',parapet:.2}),2],[P({axis:'z',wall:'mudbrick',socle:'b.stone',roof:'thatch',pitch:.8,porch:'columns',d:1}),2]],
   [[P({ends:'apse',wall:'mudbrick',socle:'b.stone',roof:'thatch',pitch:.95,d:.8}),2],[P({axis:'z',wall:'lime',socle:'b.stone',roof:'thatch',pitch:.85,porch:'columns',d:1}),2]],
   [[P({wall:'lime',socle:'b.block',roof:'tile',pitch:.48,windows:1,winLook:'shutter',eave:.32,verge:.16}),3],[P({axis:'z',wall:'lime',socle:'b.block',roof:'tile',pitch:.46,porch:'columns',d:1,colMat:'b.trim',eave:.3,verge:.16}),1]]],
  house:[[[P({axis:'z',wall:'daub',socle:'b.stone',roof:'thatch',pitch:.95,porch:'columns',d:1}),3],[P({axis:'z',wall:'mudbrick',socle:'b.stone',roof:'thatch',pitch:.85,d:1}),2]],
   [[F({wall:'lime',lower:'b.stone',upper:'room',stair:'none',winLook:'lattice',parapet:.22,cornice:'b.timber'}),3],[F({wall:'stone',upper:'half',stair:'ladder',parapet:.2,soft:0}),1]],
   [[P({axis:'z',wall:'lime',socle:'b.stone',roof:'thatch',pitch:.8,porch:'columns',d:1,paint:0}),2],[C({wall:'lime',socle:'b.stone',roof:'thatch',door:plank}),2]],
   [[C({wall:'lime',socle:'b.block',roof:'tile',colMat:'b.block',pool:true,winLook:'shutter',gate:'porch'}),3],[P({wall:'lime',paint:1,roof:'tile',pitch:.46,porch:'veranda',colMat:'b.block',windows:2,winLook:'shutter',eave:.28,verge:.14}),2]]]},
 // boreal forest: logs
 rusvolt:{ground:'cold',own:{timber:'#86664a',mud:'#8f7a60'},yard:['wood','wood','hay','sack','bench','fish','basket'],
  hut:[[[Pit({roof:'bark',form:'square',bank:'b.daub'}),2],[Pit({roof:'turf',form:'square'}),2],[T({form:'cone',cover:'bark',hem:'logs'}),1]],
   [[P({wall:'logs',roof:'bark',pitch:.8,h:2.15,windows:0}),2],[Pit({roof:'turf',form:'long'}),2]],
   [[P({wall:'logs',roof:'thatch',pitch:1.0,h:2.15,windows:0}),2],[P({wall:'logs',roof:'turf',pitch:.8,h:2.15,windows:0}),2]],
   [[P({wall:'logs',roof:'plank',pitch:.95,windows:1}),3],[P({wall:'logs',roof:'thatch',pitch:1.0,windows:1}),2]]],
  house:[[[P({wall:'daub',roof:'thatch',pitch:1.05,axis:'z',d:1,windows:0}),2],[Pit({roof:'turf',form:'long'}),1],[P({wall:'pole',roof:'bark',pitch:.95,windows:0}),2]],
   [[P({wall:'logs',roof:'bark',pitch:.85,porch:'front',windows:0}),2],[P({wall:'logs',roof:'thatch',pitch:1.0,socle:'b.stone'}),2]],
   [[P({wall:'logs',roof:'plank',pitch:.95,porch:'front',windows:1}),3],[P({axis:'z',wall:'logs',roof:'thatch',pitch:1.05,d:.95,porch:'none',windows:1}),1]],
   [[P({axis:'z',wall:'logs',roof:'plank',pitch:1.15,d:1,porch:'columns',colMat:'b.trim',windows:2,winLook:'shutter',hood:.3,plinth:.3,plinthMat:'b.stone'}),3],[P({wall:'logs',roof:'plank',pitch:1.05,porch:'veranda',windows:2,winLook:'shutter'}),2]]]},
 // red canyon country: field stone, then dressed blocks and shaded roofs
 sandrill:{ground:'arid',own:{mud:'#c08a62',stone:'#c0906c',lime:'#d9b48f'},yard:['jars','ledge','quern','basket','stones','hide','bigjar'],
  hut:[[[R({wall:'stone',roof:'reed',pitch:.42,h:2.2,eave:.18,apex:'none',door:mat}),2],[F({wall:'stone',soft:.45,parapet:.18,h:2.35}),2],[T({form:'dome',cover:'hide',hem:'stones'}),1]],
   [[F({wall:'stone',soft:.2,parapet:.25,stair:'ladder'}),3],[F({wall:'stone',soft:.4,parapet:.2,awning:'b.hide'}),1]],
   [[F({wall:'stone',soft:0,parapet:.35,awning:'b.hide',stair:'ladder'}),3],[F({wall:'mudbrick',lower:'b.stone',parapet:.35,stair:'outside'}),1]],
   [[F({wall:'block',soft:0,parapet:.45,cren:'steps',awning:'b.cloth2',beams:false}),3],[F({wall:'lime',lower:'b.block',soft:0,parapet:.4,stair:'outside'}),2]]],
  house:[[[F({wall:'stone',soft:.3,parapet:.2,upper:'half'}),2],[F({wall:'stone',soft:.2,parapet:.25,stair:'ladder'}),2]],
   [[F({wall:'stone',soft:0,upper:'half',parapet:.3,stair:'ladder',awning:'b.hide'}),3],[C({wall:'stone',roof:'flat',h:2.35}),1]],
   [[F({wall:'stone',soft:0,upper:'room',parapet:.35,stair:'outside',winLook:'stone'}),2],[C({wall:'stone',roof:'flat',colMat:'b.timber'}),2]],
   [[F({wall:'block',soft:0,upper:'room',cren:'steps',cornice:'b.block',door:stoneDoor,winLook:'stone',beams:false,awning:'b.cloth'}),3],[C({wall:'block',roof:'flat',colMat:'b.block',door:stoneDoor}),2],[Tw({wall:'block',square:true,h:5.4,bat:.05,roof:'flat',size:.85}),1]]]},
 // flat river plain: reeds and brick
 tigrane:{ground:'arid',own:{mud:'#b48d60',brick:'#a8764c',lime:'#d4bd94',thatch:'#ab996c'},yard:['jars','bigjar','basket','ledge','quern','fish','sack'],
  hut:[[[P({axis:'z',wall:'reed',roof:'reed',pitch:1.0,d:1,sag:-.16,porch:'none',door:mat,windows:0}),3],[F({wall:'mudbrick',soft:.3,parapet:.2}),2],[R({wall:'mudbrick',roof:'thatch',pitch:.85,door:mat}),1]],
   [[F({wall:'mudbrick',soft:.18,parapet:.3,stair:'ladder'}),3],[P({axis:'z',wall:'reed',roof:'reed',pitch:1.0,d:1,sag:-.16,door:mat,windows:0}),1]],
   [[F({wall:'mudbrick',soft:.1,parapet:.4,cren:'none',awning:'b.reed'}),3],[C({wall:'mudbrick',roof:'flat',h:2.4}),1]],
   [[F({wall:'brick',soft:0,parapet:.45,cren:'teeth',awning:'b.reed',pilasters:3}),2],[C({wall:'mudbrick',roof:'vault',h:2.4}),2]]],
  house:[[[F({wall:'mudbrick',soft:.2,parapet:.25,pilasters:4,stair:'ladder'}),3],[F({wall:'lime',soft:.2,parapet:.25,upper:'half'}),1]],
   [[C({wall:'mudbrick',roof:'flat',h:2.5}),3],[F({wall:'mudbrick',soft:.08,parapet:.35,upper:'room',stair:'none',pilasters:4}),2]],
   [[C({wall:'lime',socle:'b.brick',roof:'flat',colMat:'b.timber',parapet:.45}),3],[F({wall:'brick',soft:0,parapet:.45,cren:'teeth',upper:'half',pilasters:4}),2]],
   [[C({wall:'brick',roof:'vault',gate:'pylon',h:2.6}),3],[C({wall:'brick',roof:'flat',colMat:'b.block',colCap:'flare',parapet:.5,gate:'pylon'}),2]]]},
 // white river towns: battered mud walls, roof life, palm and reed
 nilemark:{ground:'arid',own:{mud:'#b08a63',lime:'#e8dfcb',reed:'#b0a176',thatch:'#b09c6c'},yard:['jars','jars','bigjar','basket','quern','ledge','mortar'],
  hut:[[[R({oval:1.15,wall:'daub',roof:'reed',pitch:.6,h:2.1,eave:.25,apex:'none',door:mat}),3],[P({wall:'reed',roof:'reed',pitch:.55,ends:'round',door:mat,windows:0}),2]],
   [[F({wall:'daub',batter:.075,soft:.2,parapet:.3,cren:'horns',stair:'ladder'}),3],[F({wall:'mudbrick',batter:.07,parapet:.3,awning:'b.reed'}),2]],
   [[F({wall:'lime',batter:.07,parapet:.35,upper:'loggia',stair:'outside'}),2],[F({wall:'daub',batter:.075,parapet:.35,cren:'horns',awning:'b.reed'}),2]],
   [[F({wall:'lime',batter:.06,parapet:.4,cornice:'b.paint',awning:'b.reed',stair:'outside'}),3],[F({wall:'mudbrick',batter:.06,upper:'half',parapet:.35}),2]]],
  house:[[[F({wall:'daub',batter:.07,soft:.3,parapet:.25,awning:'b.reed'}),3],[C({wall:'daub',roof:'reed',soft:.2}),1]],
   [[F({wall:'lime',batter:.075,parapet:.35,upper:'loggia',stair:'outside',cornice:'b.timber'}),3],[F({wall:'daub',batter:.075,parapet:.3,cren:'horns',upper:'half',stair:'outside'}),2]],
   [[F({wall:'lime',batter:.07,upper:'room',stair:'outside',cornice:'b.paint',door:painted,winLook:'lattice'}),3],[C({wall:'lime',roof:'flat',paint:1,colMat:'b.lime',colCap:'reed',gate:'pylon'}),2]],
   [[F({wall:'lime',batter:.055,upper:'half',cornice:'b.paint',door:painted,winLook:'lattice',paint:1,awning:'b.cloth2'}),2],[C({wall:'lime',roof:'flat',paint:1,colMat:'b.lime',colCap:'reed',gate:'pylon',pool:true}),3]]]},
 // red savanna: moulded earth, round rooms and conical thatch, then towers with timber teeth
 sahelan:{ground:'arid',own:{mud:'#b3714a',lime:'#c98a5e',thatch:'#a5946a'},yard:['mortar','jars','bigjar','basket','ledge','quern','sack'],
  hut:[[[R({wall:'daub',pitch:1.05,h:2.05,eave:.4,sag:.05,apex:'plait',door:mat}),4],[R({wall:'weave',pitch:1.1,h:2,door:mat,apex:'tuft'}),1]],
   [[R({wall:'daub',paint:1,pitch:1.1,h:2.1,eave:.4,apex:'plait',door:mat}),3],[R({wall:'mudbrick',pitch:1.0,h:2.1,apex:'pot',door:mat}),1]],
   [[R({wall:'daub',paint:1,pitch:1.15,eave:.42,apex:'pot',door:mat,courses:3}),3],[F({wall:'daub',soft:.4,parapet:.4,cren:'horns',batter:.06}),2]],
   [[F({wall:'daub',soft:.35,parapet:.5,cren:'horns',batter:.055,pilasters:3}),3],[R({wall:'lime',paint:1,pitch:1.15,apex:'pot',courses:3,door:mat}),2]]],
  house:[[[R({wall:'daub',pitch:1.1,porch:.6,apex:'plait',door:mat}),2],[R({oval:1.1,wall:'daub',pitch:1.05,apex:'plait',door:mat}),2]],
   [[F({wall:'daub',soft:.45,parapet:.4,cren:'horns',batter:.06,stair:'ladder'}),3],[R({wall:'daub',paint:1,pitch:1.15,porch:.6,apex:'pot',door:mat}),2]],
   [[F({wall:'daub',soft:.4,parapet:.5,cren:'horns',batter:.055,pilasters:3,upper:'half'}),3],[F({wall:'daub',soft:.4,parapet:.45,cren:'horns',batter:.06,stair:'ladder',paint:1}),2]],
   [[F({wall:'lime',soft:.35,parapet:.55,cren:'horns',batter:.05,pilasters:4,upper:'room',door:painted}),3],[C({wall:'daub',roof:'flat',soft:.3,gate:'pylon',parapet:.5}),2]]]},
 // timber valley: sunken huts, then post halls on beaten terraces, then tile
 hanrei:{ground:'wet',own:{mud:'#b08e64',lime:'#dccfae',tile:'#767a78',thatch:'#978460'},yard:['jars','garden','basket','wood','mortar','bench','yarn'],
  hut:[[[Pit({form:'round',pitch:1.15}),3],[Pit({form:'square',pitch:1.15}),3]],
   [[R({wall:'daub',pitch:1.05,door:mat}),1],[P({wall:'daub',roof:'thatch',ends:'hip',pitch:1.0,door:mat}),3],[Pit({form:'square',pitch:1.1}),1]],
   [[P({wall:'daub',roof:'thatch',ends:'hip',pitch:.95,plinth:.25,plinthMat:'b.earth'}),3],[P({wall:'frame',roof:'thatch',pitch:.95}),1]],
   [[P({wall:'frame',roof:'tile',pitch:.62,sag:.05,windows:2,winLook:'lattice',eave:.45,verge:.3,plinth:.22}),3],[P({wall:'daub',roof:'thatch',ends:'hip',pitch:.95,plinth:.2,windows:1}),2]]],
  house:[[[P({wall:'daub',roof:'thatch',ends:'hip',pitch:1.1,windows:0}),2],[Pit({form:'long',pitch:1.15}),2]],
   [[P({wall:'daub',roof:'thatch',ends:'hip',pitch:1.0,plinth:.35,plinthMat:'b.earth',porch:'veranda',w:1}),3],[P({wall:'frame',roof:'thatch',ends:'hip',pitch:1.0,plinth:.25,plinthMat:'b.earth'}),1]],
   [[P({wall:'frame',roof:'thatch',ends:'hip',pitch:.95,plinth:.4,plinthMat:'b.earth',porch:'veranda',colMat:'b.trim'}),3],[C({wall:'daub',roof:'thatch',gate:'porch'}),1]],
   [[P({wall:'frame',ends:'hip',roof:'tile',pitch:.72,sag:.08,curl:.22,plinth:.38,plinthMat:'b.block',porch:'none',windows:2,winLook:'lattice',eave:.62,colMat:'b.trim'}),3],[C({wall:'frame',roof:'tile',gate:'porch',colMat:'b.timber',curl:.08}),2]]]},
 // monsoon plain: bent bamboo and thatch, brick courts, barrel roofs of thatch
 vedara:{ground:'wet',own:{mud:'#b27c52',brick:'#ad5f41',lime:'#e2c89c',tile:'#b0683f',stone:'#b08a6a',thatch:'#9b8760'},yard:['jars','jars','basket','mortar','garden','ledge','bench'],
  hut:[[[R({wall:'daub',pitch:.95,sag:-.06,door:mat,apex:'pot'}),3],[P({wall:'daub',roof:'thatch',ends:'round',pitch:.95,sag:-.1,door:mat,windows:0}),2]],
   [[F({wall:'mudbrick',soft:.12,parapet:.25,stair:'ladder'}),2],[P({wall:'daub',roof:'thatch',ends:'round',pitch:.95,sag:-.12,door:mat}),2],[R({wall:'daub',pitch:.95,sag:-.06,apex:'pot',door:mat}),1]],
   [[R({wall:'daub',paint:1,pitch:.95,sag:-.08,apex:'pot',door:mat}),2],[P({wall:'daub',roof:'thatch',pitch:.95,sag:-.14,windows:1}),2]],
   [[P({axis:'z',d:1,wall:'plank',roof:'thatch',pitch:.95,sag:-.2,porch:'columns',colMat:'b.trim',socle:'b.brick'}),2],[P({wall:'lime',paint:1,roof:'tile',pitch:.6,porch:'veranda',colMat:'b.trim'}),2]]],
  house:[[[P({wall:'daub',roof:'thatch',ends:'round',pitch:1,sag:-.1,porch:'none',door:mat}),2],[F({wall:'mudbrick',soft:.15,parapet:.2}),2]],
   [[C({wall:'brick',roof:'flat',h:2.45}),3],[F({wall:'brick',soft:0,upper:'room',parapet:.25,stair:'outside'}),2]],
   [[P({wall:'daub',roof:'thatch',pitch:1,sag:-.16,porch:'veranda',plinth:.3,plinthMat:'b.brick'}),3],[C({wall:'daub',roof:'thatch',colMat:'b.timber'}),1]],
   [[P({axis:'z',d:1,wall:'plank',roof:'thatch',pitch:1,sag:-.22,porch:'columns',colMat:'b.trim',plinth:.45,plinthMat:'b.brick',windows:2,winLook:'lattice'}),3],[C({wall:'brick',roof:'tile',colMat:'b.timber',pool:true}),2]]]},
 // open grass: tents, sunken winter houses, felt
 steppan:{ground:'cold',own:{turf:'#7f855c',mud:'#9c8260',timber:'#87694a'},yard:['saddle','hide','sack','meat','yarn','basket','wood'],
  hut:[[[T({form:'cone',hem:'stones',poles:12}),3],[Pit({form:'round',roof:'turf',pitch:.9}),2]],
   [[Pit({form:'long',roof:'turf',pitch:.85}),2],[T({form:'cone',hem:'stones',paint:true}),2]],
   [[Y({ropes:true,size:.95}),3],[T({form:'cone',hem:'stones',paint:true,cover:'felt'}),1]],
   [[Y({ropes:true,band:true}),4],[P({wall:'mudbrick',roof:'turf',pitch:.4,windows:0}),1]]],
  house:[[[Pit({form:'round',roof:'turf',pitch:1}),3],[Pit({form:'square',roof:'hide',pitch:1.1}),1]],
   [[P({wall:'pole',roof:'turf',pitch:.7,ends:'gable',windows:0,socle:'b.stone'}),2],[Pit({form:'long',roof:'turf',pitch:.9}),2]],
   [[Y({ropes:true,band:true,size:1}),3],[P({wall:'logs',roof:'turf',pitch:.6,windows:0}),1]],
   [[Y({ropes:true,band:true,painted:true}),4],[C({wall:'mudbrick',roof:'flat',parapet:.4}),1]]]},
 // warm wetland and shore: stilts, woven walls, soaring roofs
 mekhari:{ground:'wet',own:{thatch:'#857354',timber:'#7a5a3c',reed:'#aa986c'},yard:['fish','fish','boat','basket','jars','mortar'],
  hut:[[[K({lift:.7,pitch:1.15,saddle:0,wall:'weave',roof:'thatch'}),3],[K({lift:.6,pitch:1.05,ends:'hip',wall:'reed'}),2]],
   [[K({lift:.85,pitch:1.25,saddle:.2,lean:.12}),3],[K({lift:.8,pitch:1.15,ends:'hip'}),1]],
   [[K({lift:.95,pitch:1.35,saddle:.4,lean:.22}),3],[K({lift:.9,pitch:1.2,wall:'plank'}),1]],
   [[K({lift:1.05,pitch:1.4,saddle:.45,lean:.25,wall:'plank',paint:true}),2],[K({lift:1,pitch:1.3,saddle:.25,lean:.15}),2]]],
  house:[[[K({lift:.85,pitch:1.25,saddle:.15,lean:.1}),3],[K({lift:.8,pitch:1.1,ends:'hip',wall:'bark'}),1]],
   [[K({lift:1,pitch:1.4,saddle:.4,lean:.22}),3],[K({lift:.95,pitch:1.3,wall:'plank',axis:'z'}),1]],
   [[K({lift:1.1,pitch:1.5,saddle:.6,lean:.3,wall:'plank',horns:true}),3],[K({lift:1,pitch:1.35,saddle:.3,lean:.2,axis:'z'}),1]],
   [[K({lift:1.2,pitch:1.55,saddle:.75,lean:.34,wall:'plank',horns:true,paint:true}),3],[K({lift:1.1,pitch:1.4,saddle:.4,lean:.25,axis:'z',horns:true,wall:'plank'}),1]]]},
 // high valleys: fitted stone, steep grass roofs, walled yards
 quillan:{ground:'cold',own:{stone:'#8c867a',mud:'#a5835b',thatch:'#9f8f66',lime:'#cdb58a'},yard:['stones','yarn','jars','quern','sack','garden','hide'],
  hut:[[[R({wall:'stone',pitch:1.05,h:2.05,eave:.32,apex:'cross',door:hide}),4],[Pit({form:'round',bank:'b.stone',pitch:1.1}),1]],
   [[R({wall:'stone',pitch:1.15,h:2.05,eave:.34,apex:'cross',door:hide}),3],[P({wall:'stone',roof:'thatch',pitch:1.2,ends:'hip',windows:0,eave:.34}),2]],
   [[P({wall:'stone',roof:'thatch',pitch:1.35,windows:1,winLook:'none',eave:.34,ridge:'spars'}),3],[R({wall:'stone',pitch:1.2,apex:'cross',courses:3}),1]],
   [[P({wall:'block',roof:'thatch',pitch:1.4,windows:1,winLook:'none',eave:.36,ridge:'spars'}),3],[P({wall:'lime',socle:'b.stone',roof:'thatch',pitch:1.3,windows:1,ridge:'spars'}),2]]],
  house:[[[P({wall:'stone',roof:'thatch',pitch:1.15,ends:'round',windows:0,eave:.34}),2],[R({wall:'stone',pitch:1.15,apex:'cross'}),2]],
   [[P({wall:'stone',roof:'thatch',pitch:1.3,windows:1,winLook:'none',eave:.36,ridge:'spars'}),3],[F({wall:'stone',soft:.1,parapet:.25}),1]],
   [[P({wall:'block',roof:'thatch',pitch:1.4,windows:2,winLook:'none',plinth:.4,ridge:'spars',door:stoneDoor}),3],[C({wall:'stone',roof:'thatch'}),2]],
   [[C({wall:'block',roof:'thatch',h:2.4,door:stoneDoor}),3],[P({wall:'block',paint:1,roof:'thatch',pitch:1.45,windows:2,winLook:'none',plinth:.55,plinthMat:'b.block',ridge:'spars',door:stoneDoor}),3]]]},
 // rain forest: pole walls, palm thatch, low plaster platforms
 kaaltun:{ground:'wet',own:{lime:'#dccfab',stone:'#b3a98c',thatch:'#96835c',mud:'#b79a6c'},yard:['jars','basket','garden','quern','mortar','bench','herbs'],
  hut:[[[P({ends:'round',wall:'pole',roof:'thatch',pitch:1.25,windows:0,door:mat,ridge:'spars'}),3],[P({ends:'round',wall:'daub',roof:'thatch',pitch:1.25,windows:0,door:mat}),2]],
   [[P({ends:'round',wall:'daub',roof:'thatch',pitch:1.3,windows:0,door:mat,plinth:.22,ridge:'spars'}),3],[P({ends:'round',wall:'pole',roof:'thatch',pitch:1.3,windows:0,door:mat}),2]],
   [[P({ends:'round',wall:'lime',roof:'thatch',pitch:1.35,windows:0,door:mat,plinth:.32,ridge:'spars'}),3],[P({ends:'hip',wall:'daub',roof:'thatch',pitch:1.3,windows:0,plinth:.25}),1]],
   [[P({ends:'round',wall:'lime',paint:2,roof:'thatch',pitch:1.4,windows:0,door:mat,plinth:.42,ridge:'spars'}),3],[P({ends:'hip',wall:'lime',socle:'b.block',roof:'thatch',pitch:1.35,windows:0,plinth:.4}),2]]],
  house:[[[P({ends:'round',wall:'daub',roof:'thatch',pitch:1.3,windows:0,door:mat,plinth:.2}),3]],
   [[P({ends:'hip',wall:'daub',roof:'thatch',pitch:1.35,windows:0,door:mat,plinth:.4,plinthMat:'b.lime',ridge:'spars'}),3],[P({ends:'round',wall:'lime',roof:'thatch',pitch:1.3,windows:0,plinth:.35}),1]],
   [[P({ends:'hip',wall:'lime',paint:2,roof:'thatch',pitch:1.4,windows:0,plinth:.6,plinthMat:'b.lime',ridge:'spars',door:painted}),3]],
   [[F({wall:'lime',paint:1,soft:0,h:2.4,parapet:.55,cornice:'b.lime',beams:false,batter:.01,door:painted}),2],[P({ends:'hip',wall:'lime',paint:2,socle:'b.block',roof:'thatch',pitch:1.45,windows:0,plinth:.75,plinthMat:'b.lime',ridge:'spars',door:painted}),3]]]},
};
