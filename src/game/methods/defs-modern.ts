/** Renaissance and Industrial crafts beyond the ladder rows (docs/eras). Each is pressed for by its own trouble, learned, copied and lost like every other.
 *  Not counted toward an age, so having more to learn never holds a people back. */
import type {MethodDef} from './schema';
const ALL=['scarcity','loss','rivalry','market','patronage','problem','slack'] as MethodDef['incentives'];
const row=(d:Omit<MethodDef,'incentives'|'needs'|'effect'|'anyAge'|'evidence'>&{opens:string;evidence:[string,number][]}):MethodDef=>{const{opens,evidence,...rest}=d;
 return{...rest,incentives:ALL,needs:{},evidence:evidence.map(([counter,amount])=>({counter,amount})),effect:{kind:'openBuilding',types:[opens as never]},anyAge:true};};
export const MODERN_METHOD_DEFS:readonly MethodDef[]=[
 row({id:'record.printing',family:'record',name:'Printing with movable type',parents:['record.papermaking'],skill:'toolmaking',minMastery:.35,evidence:[['practice:pressPaper',3],['stock:ink',1]],trial:{prototype:{wood:20,items:{paper:2,ink:1},seconds:120}},opens:'printShop',scarce:['book'],eraHint:5}),
 row({id:'power.steamMill',family:'power',name:'Spinning and weaving by steam',parents:['power.steamEngine'],skill:'toolmaking',minMastery:.45,evidence:[['stock:steamEngine',1],['stock:coal',6]],trial:{prototype:{wood:30,items:{pigIron:2,coal:4},seconds:160}},opens:'cottonMill',scarce:['cloth','woolCloth'],eraHint:6}),
 row({id:'metal.blownSteel',family:'metal',name:'Blowing steel',parents:['metal.blastFurnace'],skill:'smithing',minMastery:.5,evidence:[['practice:smeltPigIron',6],['stock:steamEngine',1]],trial:{prototype:{items:{pigIron:4,coke:2},seconds:140,site:'ironworks'}},opens:'steelworks',scarce:['steel'],eraHint:6}),
 row({id:'build.brickDrains',family:'build',name:'Brick drains',parents:['brick.firing'],skill:'building',minMastery:.35,evidence:[['town:foul',10],['stock:brick',4]],trial:{prototype:{wood:6,items:{brick:6},seconds:100}},opens:'drainWorks',eraHint:6}),
];
