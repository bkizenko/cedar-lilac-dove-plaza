/** Arrows and shields as things: made at a bench, kept in the stores, carried, worn out, picked up again. Item names only; no imports, so any table may use it. */
export const ARMS_ITEMS=['arrows','hideShield','woodShield','bronzeShield'] as const;
export const ARMS_ITEM_NAMES={arrows:'arrows',hideShield:'hide shields',woodShield:'wooden shields',bronzeShield:'metal-faced shields'} as const;
export const ARMS_LITERS={arrows:.3,hideShield:12,woodShield:16,bronzeShield:16} as const;
export type ShieldKind='hideShield'|'woodShield'|'bronzeShield';
export const SHIELD_KINDS:readonly ShieldKind[]=['bronzeShield','woodShield','hideShield'];
