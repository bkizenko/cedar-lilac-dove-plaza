/**
 * Site quest templates (Q2). Plain data: where a kind of site can lie (province, age), who it concerns, and the ways to answer it.
 * Each answer names what it needs (skills, courage, arms, goods), what it risks, and what follows in three branches (good, fair, bad).
 * No monsters: the worst threat is a raging animal. No religion except a violent cult to put down. Goods, crafts and ages are the
 * game's own (a hermit shows a craft that is learnable from what the society already works; no iron before the Iron Age).
 * {actor} and {other} in the words are the societies' names. Items must be real item kinds (a test checks them).
 */
import type {SkillId} from '../skills';
import type {ProvinceKind} from '../ecologicalProvinces';

export type ResFx=Partial<Record<'food'|'wood'|'stone'|'copper'|'iron',number>>;
/** One thing that follows. method: a craft copied (insight only, so it still has to be tried and proved); fam '*' means any learnable family. */
export type Fx={res?:ResFx;item?:readonly [string,number];seeds?:number;trust?:number;grievance?:number;otrust?:number;ogrievance?:number;
 method?:{fam:readonly string[];n:number;ch:'lesson'|'example'|'record'|'watching'};people?:number;/** fraction of full health every member loses */hurt?:number;/** one member does not come home */lose?:boolean;glory?:readonly [string,number]};
export type Out={text:string;fx:Fx};
export type Need={skills:readonly (readonly [SkillId,number])[];/** courage 0..1 wanted of the party (soft: it lowers the odds) */courage?:number;
 /** armed people required (hard: the answer is blocked without them) */armed?:number;/** people required */min?:number;food?:number;wood?:number;stone?:number;item?:readonly [string,number]};
export type Approach={id:string;label:string;note:string;need:Need;/** 0 none, 1 someone may be hurt, 2 someone may not come home */risk:0|1|2;/** time spent at the site */seconds:number;good:Out;fair:Out;bad:Out};
export type Biome=ProvinceKind;
export type Template={id:string;title:string;/** what is found on the spot */clue:string;/** what is heard from afar: a bearing and nothing else */rumour:string;
 biomes:readonly Biome[];/** trees within 14 m: forest sites want a real wood */trees?:number;minAge:number;weight:number;actor:'none'|'one'|'two';approaches:readonly Approach[]};

const o=(text:string,fx:Fx={}):Out=>({text,fx});
const WOOD:readonly Biome[]=['mixed-woodland','conifer-forest'];
const HIGH:readonly Biome[]=['alpine','conifer-forest'];
const FARM:readonly Biome[]=['meadow','mixed-woodland','wetland','dry-scrub'];
const ALL:readonly Biome[]=['meadow','mixed-woodland','conifer-forest','alpine','wetland','dry-scrub','arid','warm-coast'];

export const SITE_TEMPLATES:readonly Template[]=[
 {id:'hermitCraft',title:'A hermit with a craft',clue:'A thread of smoke rises from a hollow where no village stands. An old person lives there alone, and the herders say they work a craft nobody else knows.',
  rumour:'Herders speak of an old hermit living apart, with a craft of their own.',biomes:[...WOOD,'alpine','meadow'],trees:4,minAge:0,weight:3,actor:'none',approaches:[
  {id:'bring',label:'Bring food and ask to be shown',note:'Takes 12 food and someone who can talk. They teach those they trust.',need:{skills:[['leading',1],['cooking',.5]],food:12,min:1},risk:0,seconds:30,
   good:o('The hermit lets your people sit at the fire and shows them the craft, step by step. They carry it home in their hands.',{method:{fam:['*'],n:.45,ch:'lesson'},glory:['scholarHosted',.5]}),
   fair:o('The hermit shows a little, then falls quiet. Your people remember what they saw.',{method:{fam:['*'],n:.2,ch:'example'}}),
   bad:o('The hermit takes the food and says nothing. The door stays shut.')},
  {id:'watch',label:'Watch from the trees and copy what you can',note:'Costs nothing. Watching never teaches the whole of it.',need:{skills:[['hunting',.6],['toolmaking',.6]],min:1},risk:0,seconds:40,
   good:o('Two days among the trees. Your people saw how it is done, and cannot yet say why.',{method:{fam:['*'],n:.18,ch:'watching'}}),
   fair:o('They see the hands, not the reasons. A little carries home.',{method:{fam:['*'],n:.08,ch:'watching'}}),
   bad:o('The hermit sees them, and leaves the hollow by night. Nothing is learned.')}]},
 {id:'hermitSmith',title:'A smith who left the towns',clue:'Slag lies in the leaf mould and a bloom of iron sits cooling on a stump. One smith lives here, apart from every village, and keeps the way of it to themself.',
  rumour:'Travellers tell of a smith living apart in the hills, who will not work for any village.',biomes:[...HIGH,'mixed-woodland'],trees:3,minAge:2,weight:3,actor:'none',approaches:[
  {id:'bring',label:'Bring charcoal and ask to be shown',note:'Takes 8 wood for the fire and someone who has worked metal.',need:{skills:[['smithing',1],['leading',.4]],wood:8,min:1},risk:0,seconds:40,
   good:o('The smith takes your best hand to the hearth and shows the heat, the hammer and the quench.',{method:{fam:['metal','arms'],n:.5,ch:'lesson'},glory:['scholarHosted',.5]}),
   fair:o('The smith lets them watch one heat and will not say more.',{method:{fam:['metal','arms'],n:.2,ch:'example'}}),
   bad:o('The smith takes the wood, and your people are walked back to the path.')}]},
 {id:'hermitPapermaker',title:'A maker of paper, alone',clue:'Wet sheets hang drying on lines across a mill-race at the end of a track. One person lives here and has made paper for years without telling anyone how.',
  rumour:'A carrier of letters says there is a paper-maker living alone by a stream.',biomes:['mixed-woodland','meadow','wetland'],trees:2,minAge:4,weight:2,actor:'none',approaches:[
  {id:'bring',label:'Bring cloth and ask to be shown',note:'Takes 8 wood and someone who works fibre or tools.',need:{skills:[['toolmaking',1],['weaving',.6]],wood:8,min:1},risk:0,seconds:40,
   good:o('The paper-maker shows the vat, the mould and the press, and sells nothing.',{method:{fam:['record','fibre','power'],n:.5,ch:'lesson'},glory:['scholarHosted',.5]}),
   fair:o('One sheet is made while they watch. They copy the motion.',{method:{fam:['record','fibre','power'],n:.2,ch:'example'}}),
   bad:o('The paper-maker bars the door. A dog barks until they are gone.')}]},
 {id:'bearDen',title:'A ruin that moans at night',clue:'Tumbled stones stand on the slope. {actor} will not go near it: they say it moans at night and lights move inside. There are claw marks on the lintel.',
  rumour:'{actor} avoid a ruin up in the high ground. They say it is haunted.',biomes:[...HIGH,'mixed-woodland'],minAge:0,weight:4,actor:'one',approaches:[
  {id:'smoke',label:'Smoke the den and wait at the mouth',note:'Takes 6 wood. Slow and careful: someone may be hurt.',need:{skills:[['hunting',1],['woodcutting',.3]],courage:.35,armed:1,min:2,wood:6},risk:1,seconds:35,
   good:o('Smoke drives out an old she-bear and her cubs, who go off up the hill. The moaning was the wind in her den. {actor} are told.',{trust:.12,grievance:-.04,res:{food:12},glory:['battleWon',.3]}),
   fair:o('The bear breaks out past them, and one person is scratched. The den is empty and the stones are only stones.',{trust:.07,hurt:.2}),
   bad:o('The bear comes out in a rage and mauls two before she is gone. The den is empty, but nobody is cheered.',{hurt:.5})},
  {id:'spears',label:'Go in with torches and spears',note:'Needs at least two armed people and a steady nerve. Someone may not come home.',need:{skills:[['fighting',.6],['hunting',.6]],courage:.5,armed:2,min:3},risk:2,seconds:25,
   good:o('A big boar of a bear is killed in her den, and the meat and hide are carried out. {actor} are told the ruin is quiet.',{trust:.18,grievance:-.06,res:{food:30},item:['rawHide',4],glory:['battleWon',.6]}),
   fair:o('The bear is driven off, with blood on both sides. Your people limp home with her hide.',{trust:.1,hurt:.3,item:['rawHide',2]}),
   bad:o('The bear is in a rage and will not be turned. One of your people is killed and the rest carry out the wounded.',{hurt:.4,lose:true,grievance:.02})}]},
 {id:'lostTraveller',title:'A traveller lost in the woods',clue:'A coat hangs on a branch and the grass is trodden flat. Someone from {actor} went this way, alone, and has not been seen since.',
  rumour:'{actor} say a traveller of theirs went into the woods and did not come out.',biomes:[...WOOD,'alpine','wetland'],trees:3,minAge:0,weight:4,actor:'one',approaches:[
  {id:'search',label:'Search the woods with a line of people',note:'Needs people who can track and call. Slow, but nobody is at risk.',need:{skills:[['hunting',.7],['foraging',.6]],min:2},risk:0,seconds:30,
   good:o('The traveller is found at dusk, cold and lame, and carried home. {actor} send word of thanks.',{trust:.15,grievance:-.05,res:{food:10},glory:['festival',.5]}),
   fair:o('The traveller is found, but the days out have been hard and they cannot say thanks. {actor} hear who found them.',{trust:.07}),
   bad:o('The search finds a camp, cold ashes, and no one. {actor} are told what was seen.',{trust:.02})},
  {id:'fetch',label:'Bring food and a litter',note:'Takes 8 food. For someone who knows where to look and can tend the weak.',need:{skills:[['healing',1],['foraging',.5]],min:2,food:8},risk:0,seconds:30,
   good:o('Your healer finds them under a windfall, weak and alive. The litter does the rest.',{trust:.18,grievance:-.06,glory:['festival',.5]}),
   fair:o('They are found, but too late to walk. They are carried home and recover slowly.',{trust:.09}),
   bad:o('Too late. Your people bury what they find and take the coat home to {actor}.',{trust:.03})}]},
 {id:'hiddenFamily',title:'A family hiding in a hollow',clue:'A thin trail of smoke from a sinkhole, a snare line, a child\'s footprint. A family is living in the hollow and does not want to be found.',
  rumour:'Hunters say they saw smoke where nobody lives.',biomes:[...WOOD,'alpine'],trees:5,minAge:0,weight:3,actor:'none',approaches:[
  {id:'greet',label:'Show open hands and offer food',note:'Takes 10 food. Nothing is forced.',need:{skills:[['leading',.7],['cooking',.3]],min:1,food:10},risk:0,seconds:25,
   good:o('They have lost their village to hunger and fear. After a long night two of them come home with your people.',{people:2,glory:['festival',.5]}),
   fair:o('They keep their distance, but one young hand comes with you.',{people:1}),
   bad:o('They are gone by morning. The food is left by the fire, untouched.')},
  {id:'tend',label:'Bring a healer and a pot of broth',note:'Takes 10 food. For someone who can tend the sick.',need:{skills:[['healing',1],['cooking',.5]],min:1,food:10},risk:0,seconds:30,
   good:o('A child with a fever is brought through. The family comes down from the hollow and takes a place at your hearths.',{people:3,glory:['festival',.5]}),
   fair:o('The child lives. The parents will not leave the hollow, but one of the older ones comes.',{people:1}),
   bad:o('The fever is past help. They send your people away.')}]},
 {id:'ragingBeast',title:'A beast that will not be turned',clue:'Fences are down at the edge of {actor}\'s hamlet and two people are dead. A great old boar, wild with a festered wound, is killing whatever it meets.',
  rumour:'{actor} are afraid. Something big is killing in the thickets near their hamlet.',biomes:[...WOOD,'meadow','wetland'],minAge:0,weight:4,actor:'one',approaches:[
  {id:'hunt',label:'Hunt it down with spears',note:'Needs at least three armed people. Someone may not come home.',need:{skills:[['hunting',1],['fighting',.6]],courage:.5,armed:3,min:3},risk:2,seconds:25,
   good:o('The boar is killed at a ford, in one rush. The hamlet gets the meat and your people get the thanks.',{trust:.22,grievance:-.08,res:{food:30},item:['rawHide',3],glory:['battleWon',.6]}),
   fair:o('It is killed, but it takes two spears and a bad wound. {actor} are glad.',{trust:.14,hurt:.3,res:{food:15}}),
   bad:o('The boar breaks the line and kills one of your people before it falls to a spear. {actor} are still grateful, but the hamlet is quiet.',{trust:.08,hurt:.35,lose:true})},
  {id:'pit',label:'Dig a pit on its trail and bait it',note:'Takes 8 wood and some digging skill. Slower, and safer.',need:{skills:[['toolmaking',.6],['hunting',.7]],courage:.3,armed:1,min:3,wood:8},risk:1,seconds:45,
   good:o('The boar falls into the pit in the night and is speared at dawn. Nobody is hurt.',{trust:.18,grievance:-.06,res:{food:25},item:['rawHide',3],glory:['battleWon',.4]}),
   fair:o('It avoids the pit once, then falls in. A man is knocked down in the finish.',{trust:.12,hurt:.15,res:{food:12}}),
   bad:o('It goes round the pit and comes through the hamlet again. It is killed in the end, and not by you.',{trust:.01,hurt:.2})}]},
 {id:'sickHamlet',title:'A hamlet with the sickness',clue:'No smoke from the roofs of {actor}\'s hamlet, and a cart left standing in the lane. People lie inside, too weak to come out.',
  rumour:'{actor} say a hamlet of theirs has gone quiet.',biomes:FARM,minAge:0,weight:3,actor:'one',approaches:[
  {id:'tend',label:'Bring a healer, food and water',note:'Takes 15 food. Someone may carry the sickness home.',need:{skills:[['healing',1],['cooking',.4]],min:2,food:15},risk:1,seconds:40,
   good:o('The sick are nursed through the worst of it. The hamlet will not forget who came.',{trust:.25,grievance:-.1,glory:['festival',.5]}),
   fair:o('Some are saved. One of yours is ill for days after.',{trust:.14,hurt:.15}),
   bad:o('Too many are gone already. The sickness comes home with your people.',{trust:.05,hurt:.3})},
  {id:'water',label:'Leave food and water at the lane end',note:'Takes 15 food. Nobody goes in.',need:{skills:[['hauling',.5]],min:1,food:15},risk:0,seconds:20,
   good:o('The strong find it and share it. By the next moon the hamlet is on its feet.',{trust:.12}),
   fair:o('It helps a little. {actor} are told who left it.',{trust:.07}),
   bad:o('It sits there. The dogs get most of it.',{})}]},
 {id:'failedHarvest',title:'A failed harvest',clue:'The barley stands thin and black on the stalk at {actor}\'s fields. The seed they sowed was bad and there will be no winter store.',
  rumour:'{actor} had a bad harvest and are going hungry.',biomes:['meadow','mixed-woodland','wetland'],minAge:0,weight:4,actor:'one',approaches:[
  {id:'grain',label:'Send grain for the winter',note:'Takes 30 food. Trust grows with the gift.',need:{skills:[['hauling',.5],['farming',.5]],min:1,food:30},risk:0,seconds:20,
   good:o('The grain gets in before the first snow. {actor} will remember this winter.',{trust:.25,grievance:-.1,glory:['surplusMilestone',.5]}),
   fair:o('The load comes late, but it comes. {actor} get through the winter on it.',{trust:.14}),
   bad:o('The cart sticks in the mud and half the grain spoils. {actor} are grateful for the half.',{trust:.07})},
  {id:'seed',label:'Walk the fields and teach sound seed',note:'Takes 10 food. Best with someone who has farmed.',need:{skills:[['farming',1],['leading',.4]],min:2,food:10},risk:0,seconds:40,
   good:o('Your farmers show how to pick seed from the heaviest ears. {actor} send back a bag of their own.',{trust:.2,grievance:-.06,seeds:4,glory:['surplusMilestone',.5]}),
   fair:o('They learn a little, and so do you.',{trust:.1,seeds:2}),
   bad:o('{actor} do not take advice from strangers. They thank you and plough the same seed in.',{trust:.02})}]},
 {id:'quarrelHamlets',title:'Two hamlets at odds',clue:'A boundary cairn has been thrown down on the ridge between two hamlets. One belongs to {actor} and one to {other}, and both say the other did it.',
  rumour:'{actor} and {other} are quarrelling over a boundary.',biomes:['meadow','mixed-woodland','conifer-forest','dry-scrub'],minAge:0,weight:3,actor:'two',approaches:[
  {id:'mediate',label:'Walk the line with both elders',note:'Needs a good talker. Both sides remember who was fair.',need:{skills:[['leading',1],['trading',.6]],min:2},risk:0,seconds:45,
   good:o('The cairn is raised again where the old stones show it was. Both hamlets feast on it.',{trust:.12,otrust:.12,grievance:-.05,ogrievance:-.05,glory:['festival',1]}),
   fair:o('The line is fixed, with grumbling. Neither side is happy and neither side is hurt.',{trust:.05,otrust:.05}),
   bad:o('Both sides decide you took the other\'s part, and say so.',{trust:-.06,otrust:-.06,grievance:.04,ogrievance:.04})},
  {id:'side-a',label:'Stand with {actor}',note:'{actor} gain a friend. {other} will not forget it.',need:{skills:[['leading',.6],['fighting',.4]],min:2},risk:1,seconds:25,
   good:o('{other} give way. {actor} owe you the boundary.',{trust:.2,grievance:-.08,otrust:-.12,ogrievance:.1}),
   fair:o('{other} give way, but not for long.',{trust:.12,otrust:-.08,ogrievance:.06}),
   bad:o('A stone is thrown and a lip is split. Both hamlets think less of you.',{trust:.03,otrust:-.14,ogrievance:.12,hurt:.1})},
  {id:'side-b',label:'Stand with {other}',note:'{other} gain a friend. {actor} will not forget it.',need:{skills:[['leading',.6],['fighting',.4]],min:2},risk:1,seconds:25,
   good:o('{actor} give way. {other} owe you the boundary.',{trust:-.12,grievance:.1,otrust:.2,ogrievance:-.08}),
   fair:o('{actor} give way, but not for long.',{trust:-.08,grievance:.06,otrust:.12}),
   bad:o('A stone is thrown and a lip is split. Both hamlets think less of you.',{trust:-.14,grievance:.12,otrust:.03,hurt:.1})}]},
 {id:'missingHerders',title:'Herders who did not come down',clue:'A bell goat stands alone on the pass with a broken tether. The herders of {actor} went up with the flock and have not come down.',
  rumour:'{actor} are worried: their herders went up to the high pasture and are overdue.',biomes:[...HIGH,'meadow','dry-scrub'],minAge:0,weight:4,actor:'one',approaches:[
  {id:'search',label:'Go up with food and a rope',note:'Takes 8 food. Someone who can climb and herd leads.',need:{skills:[['herding',1],['hunting',.5]],courage:.3,min:2,food:8},risk:1,seconds:35,
   good:o('The herders are found in a rock shelter, snowed in and sound. The flock is gathered and everyone comes down together.',{trust:.2,grievance:-.06,res:{food:15},glory:['festival',.5]}),
   fair:o('The herders are found, but half the flock is lost. They come down grateful, with one lame.',{trust:.1,hurt:.1}),
   bad:o('Your people find the flock scattered and the shelter empty. The herders come home by themselves a week later.',{trust:.02})}]},
 {id:'oldWorkings',title:'Old workings under the moss',clue:'Pits and slag heaps under the roots: someone smelted here long ago. There are shaped stones, broken moulds, and charcoal in the ground.',
  rumour:'Foragers say there are old pits in the hills with burnt stone and green earth.',biomes:[...HIGH,'dry-scrub','mixed-woodland'],minAge:1,weight:3,actor:'none',approaches:[
  {id:'dig',label:'Dig and copy what the moulds show',note:'Takes 6 wood. Needs a smith or a toolmaker.',need:{skills:[['smithing',1],['toolmaking',.6],['mining',.4]],min:2,wood:6},risk:0,seconds:45,
   good:o('Your people lift out a good mould and a crucible, and work out how they were used. The ore heap still has copper in it.',{method:{fam:['metal','kiln'],n:.4,ch:'record'},res:{copper:8},item:['copperOre',4],glory:['scholarHosted',.5]}),
   fair:o('Only scraps. They sketch the moulds on bark and take a basket of ore.',{method:{fam:['metal','kiln'],n:.15,ch:'record'},item:['copperOre',2]}),
   bad:o('A pit wall gives way. Nothing is found, and someone is bruised.',{hurt:.15})}]},
 {id:'cultHollow',title:'A cult\'s hollow',clue:'Skulls on poles and a ring of ash in a hollow far from any path. A band of raiders keeps captives here and calls it an offering. They hold it by force.',
  rumour:'Travellers speak of a band that takes people in the night and keeps them in the hills.',biomes:[...WOOD,'alpine','dry-scrub'],trees:3,minAge:1,weight:3,actor:'one',approaches:[
  {id:'raid',label:'Strike at dawn and free the captives',note:'Needs at least three armed people and nerve. Someone may not come home.',need:{skills:[['fighting',1],['hunting',.4]],courage:.55,armed:3,min:4},risk:2,seconds:20,
   good:o('The camp is taken before it wakes. The captives are freed, and two of them come home with your people.',{people:2,trust:.18,grievance:-.06,glory:['battleWon',1]}),
   fair:o('The raiders break and run, leaving the captives. There are wounded on both sides.',{people:1,trust:.1,hurt:.3,glory:['battleWon',.5]}),
   bad:o('The raiders were ready. One of yours is killed and the rest barely get out.',{hurt:.4,lose:true})},
  {id:'warn',label:'Take word to {actor} and watch the paths',note:'Nobody fights. {actor} deal with it themselves.',need:{skills:[['hunting',.7],['leading',.4]],min:2},risk:0,seconds:30,
   good:o('{actor} send their spears at once, on your word. The hollow is cleared and the captives are home.',{trust:.2,grievance:-.08}),
   fair:o('{actor} are warned, and keep their children in. The band moves on.',{trust:.1}),
   bad:o('The band sees your people and is gone before {actor} arrive.',{trust:.02})}]},
 {id:'coastWreck',title:'A wreck on the shingle',clue:'A boat lies on its side above the tideline with the planks still sound, and sea-chests half buried in the shingle. Nobody has come for it.',
  rumour:'Fishers say a boat went onto the rocks down the coast.',biomes:['warm-coast','wetland'],minAge:0,weight:3,actor:'none',approaches:[
  {id:'salvage',label:'Salvage what the tide has left',note:'Takes some hauling and a steady hand.',need:{skills:[['hauling',1],['building',.5]],min:2},risk:0,seconds:35,
   good:o('Timber, rope and a chest of something useful are carried above the waterline and home.',{res:{wood:18},item:['cordage',4]}),
   fair:o('Planks and a coil of rope; the chests were swept out.',{res:{wood:10},item:['cordage',2]}),
   bad:o('A wave takes the chests as they are lifted. Your people come home wet.',{res:{wood:4}})}]},
 {id:'jammedMill',title:'A mill that will not turn',clue:'The wheel stands still in the race and the miller of {actor} cannot free it. The whole district is eating raw grain.',
  rumour:'{actor} say their mill has stopped and nobody can mend it.',biomes:['meadow','mixed-woodland','wetland'],minAge:3,weight:3,actor:'one',approaches:[
  {id:'mend',label:'Send builders to free the wheel',note:'Takes 8 wood and someone who builds.',need:{skills:[['building',1],['toolmaking',.5]],min:2,wood:8},risk:0,seconds:40,
   good:o('A broken paddle and a shifted axle. Your builders mend both, and see how the whole wheel hangs.',{trust:.18,grievance:-.05,method:{fam:['power'],n:.3,ch:'example'},glory:['buildingComplete',1]}),
   fair:o('The wheel turns again, if not as true as it did.',{trust:.1}),
   bad:o('The axle is cracked through. {actor} will need a new one, and thank you for trying.',{trust:.04})}]},
];
export const TEMPLATE_BY_ID:ReadonlyMap<string,Template>=new Map(SITE_TEMPLATES.map(t=>[t.id,t]));
export const siteTemplate=(id:string)=>TEMPLATE_BY_ID.get(id);
export {ALL as ALL_BIOMES};
