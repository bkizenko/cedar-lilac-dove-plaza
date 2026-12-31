/** Adjustable game coefficients; material/load units are not historical kilograms. */
export const ARMOR_RULES={version:1,maximumAssets:2048,cloth:8,cordage:2,workSeconds:120,loadUnits:2,movementMultiplier:.94,protection:.22,conditionLossPerIncomingDamage:.004,pickupRadius:1.8} as const;

export type ArmorKind='paddedTorso'|'hideCuirass'|'scaleCuirass'|'mail'|'plate'|'vest'|'helmet'|'shell';
/** What a soldier wears comes out of what his people have: hides, then cloth, bronze, iron, steel. `protection` is the share of a blow it stops while whole; `pace` how it slows him. Best first. `shot` is how much of that is left against a bullet. */
export const ARMOR_MAKES={
 castShell:{kind:'shell',name:'Press an armour shell',workplace:'forge',inputs:{steel:4,cloth:2},age:10,protection:.4,pace:.97,shot:1.2,seconds:90},
 sewVest:{kind:'vest',name:'Sew armour vests',workplace:'tailor',inputs:{cloth:4,steel:1},age:8,protection:.36,pace:.95,shot:1.2,seconds:60},
 forgePlate:{kind:'plate',name:'Hammer plate armour',workplace:'forge',inputs:{steel:3,charcoal:1},age:4,protection:.44,pace:.9,shot:.45},
 linkMail:{kind:'mail',name:'Link a mail shirt',workplace:'forge',inputs:{ironMetal:4,charcoal:1},age:2,protection:.36,pace:.92,shot:.15},
 /** stamped out of sheet: against splinters, and nearly for nothing */
 stampHelmet:{kind:'helmet',name:'Stamp steel helmets',workplace:'forge',inputs:{steel:1},age:7,protection:.12,pace:1,shot:1.2,seconds:30},
 lashScales:{kind:'scaleCuirass',name:'Lash bronze scale armour',workplace:'forge',inputs:{bronze:3,cordage:1},age:1,protection:.3,pace:.92,shot:.15},
 sewPaddedArmor:{kind:'paddedTorso',name:'Sew padded armour',workplace:'tailor',inputs:{cloth:ARMOR_RULES.cloth,cordage:ARMOR_RULES.cordage},age:0,protection:ARMOR_RULES.protection,pace:ARMOR_RULES.movementMultiplier,shot:.15},
 sewHideArmor:{kind:'hideCuirass',name:'Sew hide armour',workplace:'tailor',inputs:{rawHide:3},age:0,protection:.18,pace:.96,shot:.1},
} as const;
export type ArmorRecipe=keyof typeof ARMOR_MAKES;
export const ARMOR_RECIPES=Object.keys(ARMOR_MAKES) as ArmorRecipe[];
export const isArmorRecipe=(r:string):r is ArmorRecipe=>Object.hasOwn(ARMOR_MAKES,r);
export type ArmourWorth={name:string;age:number;protection:number;pace:number;shot:number};
export const ARMOR_BY_KIND=Object.fromEntries(ARMOR_RECIPES.map(r=>[ARMOR_MAKES[r].kind,ARMOR_MAKES[r]])) as unknown as Record<ArmorKind,ArmourWorth>;
export const armorSeconds=(r:ArmorRecipe):number=>(ARMOR_MAKES[r] as {seconds?:number}).seconds??ARMOR_RULES.workSeconds;
