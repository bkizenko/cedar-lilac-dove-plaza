/** ERA-TRUE LOOK, the one data table (DESIGN-PRINCIPLES rule 5). Pure data: no Game, no three.js.
 *
 * What a society may paint, dye and build is EARNED from its real state: goods it holds, batches it has really made, methods that
 * work among its people, cloth it has hung. Nothing here is unlocked by age alone, except in worlds that do not have the system at
 * all (classic games and old saves without methods or without the dye ladders): there the row's `legacyAge` is the gate, the same
 * convention the methods table uses for its legacy gates (eraHint).
 *
 * EVERY historical statement in this file is a design assumption, not a sourced fact. Each is tagged
 * [UNVERIFIED - orchestrator to source from Britannica/university]. Correct the table here; nothing else needs to change.
 */

/** A clause reads one real fact of a society. */
export type Clause=
 |{item:string;min?:number}      // goods in the society's stores (tribe.items, or a numeric stock on the tribe)
 |{practice:string}              // at least one finished batch of this recipe (tribe.productionPractice)
 |{method:string}                // this method is working among its people (state.methods)
 |{hanging:string}               // this dyed cloth hangs in its hall (ladderCWorks.hangings)
 |{pigment:string};              // another pigment of this table is already earned
/** Earned when ANY group is satisfied; a group is satisfied when ALL its clauses are. */
export type EarnRule=readonly (readonly Clause[])[];
/** World system a row depends on. When the world lacks it, the row falls back to `legacyAge`. */
export type PaletteSystem='methods'|'ladderC'|'ladderD';
export type PigmentUse='cloth'|'paint';
export type PigmentId='ochreRed'|'ochreYellow'|'umber'|'charcoal'|'chalk'|'limeWhite'|'woadBlue'|'murexPurple'|'copperGreen'|'dyeGreen'|'blueFrit'|'madderRed'|'redLead';
export type PigmentRow={id:PigmentId;
 /** short name shown in the 'Colours shown' line */name:string;
 /** where it can go: dyed cloth (banners, garments) and/or paint on wood, plaster and tile */uses:readonly PigmentUse[];
 /** the colour it gives at full strength (used when a banner takes the best dye a society owns) */hex:string;
 /** empty = always available (earths, soot, raw materials) */earn:EarnRule;
 system?:PaletteSystem;legacyAge?:number;
 /** prestige points while the society shows it (0 for the earths everyone has) */prestige:number;
 note:string};

const copper:readonly Clause[][]=[[{method:'metal.oreSmelting'}],[{practice:'smeltCopper'}],[{item:'copperMetal'}]];
const lime:readonly Clause[][]=[[{item:'lime'}],[{practice:'burnLime'}],[{method:'build.limeBurning'}]];

export const PIGMENTS:readonly PigmentRow[]=[
 // ---- baseline: every people has these from the first day
 {id:'ochreRed',name:'red ochre',uses:['cloth','paint'],hex:'#9c4a2e',earn:[],prestige:0,
  note:'Red iron-oxide earth, ground and mixed with fat or water. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'ochreYellow',name:'yellow ochre',uses:['cloth','paint'],hex:'#c29a4a',earn:[],prestige:0,
  note:'Yellow iron-oxide earth; burns to red. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'umber',name:'umber',uses:['cloth','paint'],hex:'#6b4a2d',earn:[],prestige:0,
  note:'Brown manganese-iron earth; also bark and walnut-type browns on cloth and hide. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'charcoal',name:'charcoal black',uses:['cloth','paint'],hex:'#2e2924',earn:[],prestige:0,
  note:'Soot and ground charcoal. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'chalk',name:'chalk',uses:['cloth','paint'],hex:'#d8ccb0',earn:[],prestige:0,
  note:'Chalk and pale clay give a dull off-white wash, not a bright white. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 // ---- earned
 {id:'limeWhite',name:'lime white',uses:['paint'],hex:'#f0e9d8',earn:lime,system:'methods',legacyAge:2,prestige:1,
  note:'Bright limewash needs burnt lime. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'copperGreen',name:'copper green',uses:['paint'],hex:'#3f8a6a',earn:copper,system:'methods',legacyAge:1,prestige:3,
  note:'Strong greens and turquoise on wood, plaster and tile come from copper minerals and copper corrosion (malachite, verdigris), so they need copper working. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'woadBlue',name:'woad blue',uses:['cloth'],hex:'#34577f',earn:[[{item:'blueCloth'}],[{item:'woad'}],[{practice:'dyeBlueCloth'}],[{method:'fibre.woadDyeing'}],[{hanging:'blueCloth'}]],system:'ladderC',legacyAge:2,prestige:5,
  note:'Blue cloth comes from a woad vat; blue was hard to get and there is no blue earth. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'dyeGreen',name:'dyed green',uses:['cloth'],hex:'#4d6f3c',earn:[[{pigment:'woadBlue'}]],prestige:2,
  note:'Strong green cloth is blue cloth dyed over with a plant yellow; there is no single strong green dye. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'madderRed',name:'fast red',uses:['cloth'],hex:'#a8322c',earn:[[{item:'alum'}],[{item:'broadcloth'}],[{practice:'fixBroadcloth'}],[{method:'fibre.alumFixing'}]],system:'ladderD',legacyAge:4,prestige:4,
  note:'A bright red that holds on cloth needs a plant red fixed with an alum mordant; without it cloth reds are ochre-dull. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'redLead',name:'red lead',uses:['paint'],hex:'#c4472c',earn:[[{item:'lead'}],[{practice:'smeltLead'}],[{method:'metal.leadSmelting'}]],system:'methods',legacyAge:3,prestige:3,
  note:'A bright orange-red paint beyond ochre is roasted lead (minium). [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'blueFrit',name:'blue frit',uses:['paint'],hex:'#2e5f9a',earn:[[{pigment:'copperGreen'},{pigment:'limeWhite'}],[{item:'glassPane'}],[{practice:'blowGlass'}],[{method:'kiln.windowGlass'}]],system:'methods',legacyAge:3,prestige:6,
  note:'The game has no mineral blue good. Blue paint and blue glaze are modelled as a kiln-made copper-lime-sand frit, so they need copper working and burnt lime together, or glassmaking. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'murexPurple',name:'murex purple',uses:['cloth','paint'],hex:'#6b2f6a',earn:[[{item:'purpleCloth'}],[{item:'murex'}],[{practice:'dyePurpleCloth'}],[{method:'fibre.murexPurple'}],[{hanging:'purpleCloth'}]],system:'ladderC',legacyAge:3,prestige:11,
  note:'Purple comes from murex shellfish, thousands of shells to a garment; the rarest colour. [UNVERIFIED - orchestrator to source from Britannica/university]'},
];

export type FormId='ridge'|'hip'|'conicalThatch'|'leanTo'|'flatEarth'|'trueArch'|'vault'|'dome';
export type FormRow={id:FormId;name:string;earn:EarnRule;system?:PaletteSystem;legacyAge?:number;note:string};
/** NOTE: the methods table has NO vault or dome method (src/game/methods/defs*: the only arch is 'build.stoneArch', the stone arch bridge).
 *  Until one exists, a vault or dome is earned by the stone arch AND burnt lime working together. */
export const FORMS:readonly FormRow[]=[
 {id:'ridge',name:'ridge roof',earn:[],note:'Two slopes on a ridge pole. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'hip',name:'hip roof',earn:[],note:'Slopes on all four sides, thatch or turf. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'conicalThatch',name:'conical thatch',earn:[],note:'Rafters leaning to a point over a round wall; also hide and felt tents. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'leanTo',name:'lean-to',earn:[],note:'One slope against posts. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'flatEarth',name:'flat earth roof',earn:[],note:'Beams, brush and packed earth; no arch involved. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'trueArch',name:'true arch',earn:[[{method:'build.stoneArch'}]],system:'methods',legacyAge:2,
  note:'A round arch of wedge stones needs centring and cut stone; before it, openings are posts and lintels. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'vault',name:'vault',earn:[[{method:'build.stoneArch'},{method:'build.limeBurning'}],[{method:'build.stoneArch'},{item:'lime'}]],system:'methods',legacyAge:3,
  note:'A vault is an arch drawn out in depth; modelled as arch plus lime mortar. [UNVERIFIED - orchestrator to source from Britannica/university]'},
 {id:'dome',name:'dome',earn:[[{method:'build.stoneArch'},{method:'build.limeBurning'}],[{method:'build.stoneArch'},{item:'lime'}]],system:'methods',legacyAge:3,
  note:'A built round dome (timber, brick or stone) is an arch turned about its centre; modelled as arch plus lime mortar. Small clay ovens and kilns are not architecture and are exempt. [UNVERIFIED - orchestrator to source from Britannica/university]'},
];

/** Which pigment a colour needs, by hue family. Hue in degrees, saturation and lightness 0..1 (HSL).
 *  `free` = the strongest saturation the earths and raw materials give in that family without any earned pigment
 *  (grey slate, olive turf, weathered wood). Above it the colour is a paint or a dye and must be earned.
 *  `earth` = the earth tone a colour falls back to while its pigment is not earned (hue, saturation cap). */
export type HueFamily={id:string;from:number;to:number;free:number;
 /** lightness above which the free colours of this family stop (bright reds are paint, dark reds are ochre) */freeLight?:number;
 cloth:readonly PigmentId[];paint:readonly PigmentId[];earth:{hue:number;sat:number}};
export const HUE_FAMILIES:readonly HueFamily[]=[
 {id:'red',from:345,to:15,free:.6,freeLight:.5,cloth:['madderRed','murexPurple'],paint:['redLead'],earth:{hue:14,sat:.55}},
 {id:'earth',from:15,to:64,free:.72,cloth:[],paint:[],earth:{hue:30,sat:.6}},
 {id:'green',from:64,to:165,free:.3,cloth:['dyeGreen'],paint:['copperGreen'],earth:{hue:44,sat:.42}},
 {id:'teal',from:165,to:200,free:.2,cloth:['dyeGreen','woadBlue'],paint:['copperGreen','blueFrit'],earth:{hue:32,sat:.28}},
 {id:'blue',from:200,to:262,free:.2,cloth:['woadBlue'],paint:['blueFrit'],earth:{hue:26,sat:.22}},
 {id:'purple',from:262,to:345,free:.18,cloth:['murexPurple'],paint:['murexPurple'],earth:{hue:10,sat:.45}},
];
/** Whites: above this lightness a near-neutral colour is a bright limewash and needs lime; without it it is pulled down to chalk. */
export const WHITE_RULE={minLight:.84,pigment:'limeWhite' as PigmentId,chalkLight:.78} as const;
/** Lightness range of earth fallbacks (a fallback is never black and never white). */
export const EARTH_LIGHT={min:.16,max:.74} as const;
