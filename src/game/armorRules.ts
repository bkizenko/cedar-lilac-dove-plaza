/** Adjustable game coefficients; material/load units are not historical kilograms. */
export const ARMOR_RULES={version:1,maximumAssets:2048,cloth:8,cordage:2,workSeconds:120,loadUnits:2,movementMultiplier:.94,protection:.22,conditionLossPerIncomingDamage:.004,pickupRadius:1.8} as const;

export type ArmorKind='paddedTorso'|'hideCuirass'|'scaleCuirass'|'mail'|'plate'|'vest'|'helmet'|'shell';
/** What a soldier wears comes out of what his people have: hides, then cloth, bronze, iron, steel. `protection` is the share of a blow it stops while whole; `pace` how it slows him. Best first. `shot` is how much of that is left against a bullet. */
export const ARMOR_MAKES={
 sewVest:{kind:'vest',name:'Sew armour vests',workplace:'tailor',inputs:{cloth:4,steel:1},age:8,protection:.36,pace:.95,shot:1.2},
 forgePlate:{kind:'plate',name:'Hammer plate armour',workplace:'forge',inputs:{steel:3,charcoal:1},age:4,protection:.44,pace:.9,shot:.45},
 linkMail:{kind:'mail',name:'Link a mail shirt',workplace:'forge',inputs:{ironMetal:4,charcoal:1},age:2,protection:.36,pace:.92,shot:.15},
 lashScales:{kind:'scaleCuirass',name:'Lash bronze scale armour',workplace:'forge',inputs:{bronze:3,cordage:1},age:1,protection:.3,pace:.92,shot:.15},
 sewPaddedArmor:{kind:'paddedTorso',name:'Sew padded armour',workplace:'tailor',inputs:{cloth:ARMOR_RULES.cloth,cordage:ARMOR_RULES.cordage},age:0,protection:ARMOR_RULES.protection,pace:ARMOR_RULES.movementMultiplier,shot:.15},
 sewHideArmor:{kind:'hideCuirass',name:'Sew hide armour',workplace:'tailor',inputs:{rawHide:3},age:0,protection:.18,pace:.96,shot:.1},
} as const;
export type ArmorRecipe=keyof typeof ARMOR_MAKES;
export const ARMOR_RECIPES=Object.keys(ARMOR_MAKES) as ArmorRecipe[];
export const isArmorRecipe=(r:string):r is ArmorRecipe=>Object.hasOwn(ARMOR_MAKES,r);
type Worth={name:string;age:number;protection:number;pace:number;shot:number};
/** Nobody makes these one by one: they come with the soldier. A helmet against splinters; and at the last a hard shell from head to knee. */
export const ISSUE_ONLY={helmet:{name:'Steel helmet',age:7,protection:.1,pace:1,shot:1.2},shell:{name:'Armour shell',age:10,protection:.4,pace:.97,shot:1.2}} as const satisfies Partial<Record<ArmorKind,Worth>>;
export const ARMOR_BY_KIND={...Object.fromEntries(ARMOR_RECIPES.map(r=>[ARMOR_MAKES[r].kind,ARMOR_MAKES[r]])),...ISSUE_ONLY} as Record<ArmorKind,Worth>;
