/** Adjustable game coefficients; material/load units are not historical kilograms. */
export const ARMOR_RULES={version:1,maximumAssets:2048,cloth:8,cordage:2,workSeconds:120,loadUnits:2,movementMultiplier:.94,protection:.22,conditionLossPerIncomingDamage:.004,pickupRadius:1.8} as const;

export type ArmorKind='paddedTorso'|'hideCuirass'|'scaleCuirass'|'mail'|'plate';
/** What a soldier wears comes out of what his people have: hides, then cloth, bronze, iron, steel. `protection` is the share of a blow it stops while whole; `pace` how it slows him. Best first. */
export const ARMOR_MAKES={
 forgePlate:{kind:'plate',name:'Hammer plate armour',workplace:'forge',inputs:{steel:3,charcoal:1},age:4,protection:.44,pace:.9},
 linkMail:{kind:'mail',name:'Link a mail shirt',workplace:'forge',inputs:{ironMetal:4,charcoal:1},age:2,protection:.36,pace:.92},
 lashScales:{kind:'scaleCuirass',name:'Lash bronze scale armour',workplace:'forge',inputs:{bronze:3,cordage:1},age:1,protection:.3,pace:.92},
 sewPaddedArmor:{kind:'paddedTorso',name:'Sew padded armour',workplace:'tailor',inputs:{cloth:ARMOR_RULES.cloth,cordage:ARMOR_RULES.cordage},age:0,protection:ARMOR_RULES.protection,pace:ARMOR_RULES.movementMultiplier},
 sewHideArmor:{kind:'hideCuirass',name:'Sew hide armour',workplace:'tailor',inputs:{rawHide:3},age:0,protection:.18,pace:.96},
} as const;
export type ArmorRecipe=keyof typeof ARMOR_MAKES;
export const ARMOR_RECIPES=Object.keys(ARMOR_MAKES) as ArmorRecipe[];
export const isArmorRecipe=(r:string):r is ArmorRecipe=>Object.hasOwn(ARMOR_MAKES,r);
export const ARMOR_BY_KIND=Object.fromEntries(ARMOR_RECIPES.map(r=>[ARMOR_MAKES[r].kind,ARMOR_MAKES[r]])) as Record<ArmorKind,(typeof ARMOR_MAKES)[ArmorRecipe]>;
