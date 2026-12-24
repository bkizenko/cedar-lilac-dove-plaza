/** Crafts that belong to no age (docs/DESIGN-ERAS-AND-PEOPLES.md, 7b). They come when their trouble is there: stores that outgrow memory, hills stripped for charcoal.
 *  Learned, copied and lost like every other method; never counted toward an age. */
import type {MethodDef} from './schema';
const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];
const row=(d:Omit<MethodDef,'incentives'|'needs'|'effect'|'anyAge'|'evidence'>&{gates:string[];evidence:[string,number][];needs?:MethodDef['needs']}):MethodDef=>{
 const{gates,evidence,needs,...rest}=d;return{...rest,incentives:ALL,needs:needs??{},evidence:evidence.map(([counter,amount])=>({counter,amount})),effect:{kind:'openGate',gates},anyAge:true};
};
export const ERAS_METHOD_DEFS:readonly MethodDef[]=[
 row({id:'field.coppice',family:'field',name:'Cutting woods in turn',parents:['kiln.charcoalClamp'],skill:'woodcutting',minMastery:.1,evidence:[['practice:makeCharcoal',6],['woods:bare',35]],trial:{prototype:{wood:4,seconds:50}},gates:['woods:coppice'],scarce:['charcoal'],eraHint:1}),
 row({id:'record.seals',family:'record',name:'Marks and seals',parents:['kiln.pitFiring'],skill:'toolmaking',minMastery:.05,evidence:[['memory:load',5]],trial:{prototype:{items:{clay:1},seconds:40,site:'townhall'}},gates:['write:seals'],eraHint:0}),
 row({id:'record.tallies',family:'record',name:'Tallies',parents:['record.seals'],skill:'toolmaking',minMastery:.1,evidence:[['memory:load',8]],trial:{prototype:{wood:1,items:{clay:2},seconds:50,site:'townhall'}},gates:['write:tallies'],eraHint:1}),
 row({id:'record.lists',family:'record',name:'Written lists',parents:['record.tallies'],skill:'toolmaking',minMastery:.2,evidence:[['memory:load',12]],trial:{prototype:{wood:2,items:{clay:3},seconds:80,site:'townhall'}},gates:['building:tabletHouse','recipe:keepAccounts','recipe:copyTablet'],eraHint:1}),
 row({id:'record.letters',family:'record',name:'Letters and laws',parents:['record.lists'],skill:'toolmaking',minMastery:.25,evidence:[['practice:keepAccounts',3]],needs:{site:'tabletHouse'},trial:{prototype:{items:{clay:3},seconds:80,site:'tabletHouse'}},gates:['recipe:writeLetters'],eraHint:1}),
 row({id:'record.alphabet',family:'record',name:'A script of few signs',parents:['record.lists','record.tallies'],skill:'toolmaking',minMastery:.15,evidence:[['memory:foreign',1],['memory:load',8]],trial:{prototype:{items:{clay:2},seconds:70}},gates:['write:alphabet'],alsoOpens:['building:tabletHouse','recipe:keepAccounts','recipe:copyTablet'],eraHint:1}),
 row({id:'power.steamToy',family:'power',name:'The steam ball',parents:['metal.bronzeCasting'],skill:'toolmaking',minMastery:.35,evidence:[['practice:castBronze',8]],needs:{items:['bronze'],site:'forge'},trial:{prototype:{items:{bronze:2,charcoal:1},seconds:90,site:'forge'}},gates:['steam:toy'],eraHint:2}),
 row({id:'power.steamPump',family:'power',name:'Steam pump',parents:['power.steamToy'],skill:'toolmaking',minMastery:.45,evidence:[['pits:flooded',1],['pits:coal',1],['pits:hands',1],['stock:ironMetal',20]],needs:{items:['bronze','nails'],site:'forge'},trial:{prototype:{wood:16,stone:10,items:{bronze:6,nails:8},seconds:150,site:'forge'}},gates:['building:pumpHouse','recipe:pumpMine'],scarce:['ironOre','copperOre'],eraHint:3}),
];
