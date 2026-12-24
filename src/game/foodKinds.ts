import type{FoodKind}from'./types';
/** Leaf catalogue: safe for module-initialization consumers such as camp cargo keys. */
export const FOOD_KINDS: FoodKind[]=["provisions","berries","fish","meat","grain","pulses","tubers","milk","bread","driedMeat","driedFish","smokedMeat","smokedFish","cookedFish","porridge","fermentedMilk","freshCurd","whey","smallBeer","beer","driedBerries","jam","tallow","eggs","cheese"];
/** Salted, dried, smoked: light, and good for a season on the road. */
export const KEEPING_FOOD: readonly FoodKind[]=["driedMeat","driedFish","smokedMeat","smokedFish","cheese"];
