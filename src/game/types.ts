import type {PackJourneySupplies} from './packJourneyCare';
import type {PackedFoodCustody} from './packedFoodCustody';
import type {WildPlantState} from "./ecology";
import type {ConflictIntent,OccupationControl} from './conflictIntent';
import type {PrisonerCustody} from './captivity';
import type {ConflictJournal} from './conflictMetrics';
import type {FarmToolKind,FarmToolWork} from "./farmTools";
import type {HaulageKind,HaulageWork} from "./haulage";
import type {HorseKind} from "./horseKinds";
export type UnitType =
  "worker" | "spearman" | "archer" | "swordsman" | "cavalry" | "leader" | "warden" | "ranger" | "hoplite" | "pikeman" | "arquebusier" | "rifleman" | "fieldGun" | "tank" | "gunner";

export type BldType =
  | "trainingGround" | "threshingFloor" | "fibreWorkshop" | "potter" | "kiln" | "smokehouse" | "grindingStone" | "oven" | "hearth" | "butcher" | "dryrack" | "tanner" | "tailor" | "snare" | "stakePit" | "graves" | "henhouse" | "vineyard" | "press"
  | "townhall"
  | "cornerstone"
  | "hut"
  | "house"
  | "farm"
  | "pen"
  | "lumber"
  | "quarry"
  | "dock"
  | "bridge"
  | "warehouse"
  | "barracks"
  | "forge"
  | "workshop"
  | "watchtower"
  | "temple"
  | "market"
  | "keep"
  | "stables"
  | "university"
  | "inkhouse"
  | "ironworks"
  | "brickworks"
  | "colliery"
  | "powerStation"
  | "machineShop"
  | "telegraphOffice"
  | import("./ages/table").AgeBldType
  | "cairn"
  | "grove"
  | "well" | "cistern" | "greatCistern" | "watermill" | "windmill" | "aqueduct" | "canal"
  | "palisade" | "gate" | "stonewall" | "trench" | "moat";

export type ResKind = "food" | "wood" | "stone" | "copper" | "iron";
export type FoodKind = "provisions" | "berries" | "fish" | "meat" | "grain" | "pulses" | "tubers" | "milk" | "bread" | "driedMeat" | "driedFish" | "smokedMeat" | "smokedFish" | "cookedFish" | "porridge" | "fermentedMilk" | "freshCurd" | "whey" | "smallBeer" | "beer" | "driedBerries" | "jam" | "tallow" | "eggs" | "cheese";
export type CropKind = "grain" | "pulses" | "tubers";
export type Order =
  | "idle"
  | "move"
  | "gather"
  | "return"
  | "attack"
  | "attackmove"
  | "hold"
  | "trade"
  | "explore"
  | "build";

export type Weather =
  "clear" | "mist" | "rain" | "storm" | "frost" | "golden" | "flood" | "drought";

export type SeasonName = "Spring" | "Summer" | "Autumn" | "Winter";

export type SeasonMix = {
  name: SeasonName;
  spring: number;
  summer: number;
  autumn: number;
  winter: number;
  snow: number;
  yearFrac: number;
};

export type Cost = {
  seeds?: number;
  food?: number;
  wood?: number;
  stone?: number;
  copper?: number;
  iron?: number;
  pop?: number;
};

export type TradeDeal = { give: ResKind; giveAmt: number; get: ResKind; getAmt: number };

export type TradeRoute = {
  caravan?: {size:number;guards:number;transport:'any'|'pack'|'cart';workerIds:number[];trips:number;losses:number;received:Partial<Record<ResKind,number>>;refunded:number;lastResult?:string};
  paused?: boolean;
  workerId?: number;
  status?: string;
  id: number;
  team: number;
  rival: string;
  give: ResKind;
  giveAmt: number;
  get: ResKind;
  getAmt: number;
  interval: number;
  t: number;
};

export type RouteOffer = {
  team: number;
  rival: string;
  color: string;
  give: ResKind;
  giveAmt: number;
  get: ResKind;
  getAmt: number;
  interval: number;
};

export type Region = {
  id: number;
  name: string;
  x: number;
  z: number;
  r: number;
  res: ResKind;
  owner: number;
  cluster: number;
  clusterName: string;
};

export type CritterKind = "deer" | "boar" | "goat" | "sheep" | "horse" | "cattle" | "donkey" | "camel" | "ox" | "pig" | "bird" | "wolf" | import("./fauna").FaunaId;

export type Critter = {
  /** Optional activity/herd state; present only in games started with animalBehaviourVersion 1. */
  beh?:import("./animalBehaviour").AnimalBeh;
  domestication?:import("./domestication").DomesticationMemory;
  huntDefense?:{hunterId:number;expiresAt:number;nextAttackAt:number;lastX:number;lastZ:number};
  grazing?: {x:number;z:number};
  carcass?: {meat:number;diedAt:number;hides?:number;bones?:number;ivory?:number;prepared?:true;preparationWork?:number;skinningWork?:number};
  id: number;
  species: CritterKind;
  fleece?:import('./sheep').SheepFleece;
  x: number;
  y: number;
  z: number;
  facing: number;
  vx: number;
  vz: number;
  wanderT: number;
  hp: number;
  maxHp: number;
  fly: number;
  scale: number;
};

export type Livestock = Critter & {
  packHarness?:import('./packAnimalState').PackHarness;
  foodConsumed?:number;waterConsumedLiters?:number;
  adultScale?:number;
  team: number; pen: number; sex: 'female' | 'male';
  /** Exclusive live escort custody; ownership changes only on physical pen delivery. */
  ledBy?:number;
  born: number; tamedAt: number; hunger: number; milk: number;
  thirstSeconds?:number; pregnancy: number; lactatingUntil?: number; stuckT?: number;
};

export type Unit = import("./communityHandoverTypes").HandoverProvenance&{
  /** Owned, unpaid recruitment; released on interruption. */
  recruitingAt?:number;
  /** Saved once-only death observation for retained corpses. */
  demographyDeathRecorded?:true;
  nextManualJob?: ResKind|"hold"|"hunt"|"drill"|"rest"|"auto";
  domesticationPractice?:import("./domestication").DomesticationPractice;
  waterCargoEvidence?:import('./boatPractice').WaterCargoEvidence;
  practicalHelper?:import('./practicalHelpers').PracticalHelper;
  structureReportCargo?:import('./structureKnowledge').StructureReport[];
  tradeIntelCargo?:import('./tradeIntel').PartnerTradeReport[];
  visitorRefusalCargo?:import('./visitorRefusals').VisitorRefusalCargo;
  societyMissionId?:number;
  coastalVoyageId?:number;
  coastalCommissionId?:number;
  seaExplorationId?:number;
  /** on a train (trains.ts) */
  ride?:{train:number;seat:number;/** high in the air: nobody below reaches him */air?:true};
  tradeNeedsId?:number;
  cargoRecoveryId?:number;
  portWorkId?:number;
  /** SHP1: the sectional hull build (state.ships.builds) this person works on. */
  shipSectionId?:number;
  /** bringing goods or clearing ground for this building to grow (biggerTaller.ts) */
  fetchFor?:number;
  /** laying the road on this worn way (routeWear corridor id) */
  roadWorkId?:number;
  tradeCargoPending?:true;
  fibreWork?:import('./fibre').FibreWork;
  basket?:import('./fibre').OwnedBasket;
  clayWork?:import('./pottery').ClayWork;
  /** out with a herd on the open grass (commons.ts) */
  herdWork?:{x:number;z:number};
  /** away at a season camp (foragers/camps.ts) */
  seasonCampId?:number;
  waterVessel?:import('./pottery').WaterVessel;
  sitePreparationId?:number;
  productionProjectId?:number;
  wildWorkId?:number;
  wildWorkPaused?:true;
  productionSkills?:Partial<Record<import('./production').ProductionRecipe,import('./productionPractice').ProductionSkill>>;
  tradedTeaching?:import('./tradedTeaching').TradedTeachingOrder;
  productionApprentice?:import('./productionPractice').ProductionApprentice;
  weaponCargo?:import('./weaponCargo').WeaponCargo;
  armorCargoId?:number;
  /** Unpaid armor requisition; only collection reserves the resident. */
  armorRequested?:true;
  armorCollectId?:number;
  itemCargo?:import('./production').ItemStock;
  rawHuntMeat?:true;
  armorRepair?:import('./armorRepair').ArmorRepair;
  garmentRepair?:import('./garmentRepair').GarmentRepair;
  garment?:import('./textiles').Garment;
  spareGarment?:import('./textiles').Garment;
  manualDressWeather?:'cold'|'mild'|'hot';
  exploreAfterDelivery?:true;
  campMoveId?:number;
  contactDemand?:{targetId:number;lastTimeSeconds:number;forced?:true};
  contactAttackTargetId?:number;
  contactSurrender?:{team:number;until:number};
  conflictIntent?:ConflictIntent;
  captureTargetId?:number;
  prisoner?:PrisonerCustody;
  waterWork?:import('./survivalNeeds').WaterWork;
  thirstSeconds?:number;
  coldSeconds?:number;
  name?: string;
  id: number;
  kind: "unit";
  type: UnitType;
  /** what kind of horseman: none is an ordinary rider */horse?:HorseKind;/** how well each shape is known, 0..1 (formations.ts) */ranks?:Partial<Record<import('./formations').FormationKind,number>>;/** a long spear or a curved blade (meleeKinds.ts) */make?:'long'|'curved';
  team: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  speed: number;
  range: number;
  dmg: number;
  rof: number;
  cd: number;
  r: number;
  selected: boolean;
  order: Order;
  stationOnArrival?: boolean;
  campSupport?:import('./finiteCamp').CampSupport;
  campTrip?:import('./finiteCamp').CampTrip;
  campReport?:import('./finiteCamp').CampReport;
  campObserveAt?:number;
  homeCamp?: number;
  goatSearchPen?: number;
  searchJob?: "wood" | "food" | "hunt" | "stone";
  recalled?: boolean;
  demobilizing?: boolean;
  returnAfterCombat?: boolean;
  massRaidTarget?: number;
  /** Marches in the host of this campaign (campaign/host.ts): under its commander's orders until the campaign ends. */
  host?: number;
  /** the piece this person serves (guns/) */
  gunId?: number;
  /** on a wall, or on the way up (wallTop.ts) */
  /** thrown off their feet: since when, and when they are up again (guns/flight.ts) */
  floored?: {at:number;until:number;/** badly wounded: lies where he fell, some crawl */hurt?:true;crawl?:true};
  /** sent at a wall: they go back to it after every scuffle, until told otherwise (wallTop.ts) */
  storm?: {b:number;team:number;x:number;z:number;in?:true};
  wallStand?: import('./wallTop').WallStand;
  enslavedFrom?: number;
  /** A person from a conquered society: the tribe's name shows after theirs for one more generation (gen 0 = the captured, 1 = their children). `rebel` marks people spared after conquest who may rise later. */
  originTribe?: { name: string; gen: 0 | 1; rebel?: boolean };
  repatriating?: boolean;
  captivityUnrest?: number;
  tributeJourney?: {phase:"pickup"|"deliver"|"return"; amount:number};
  settlementJourney?: {version:1;owner:number;siteId?:number;x:number;z:number;recordedAt:number};
  diplomaticAccount?:import('./diplomaticKnowledge').DiplomaticAccount;
  envoy?: {team:number; kind:"peace"|"trade"|"gift"|"compact"; term?:PeaceTerm;
    treaty?:'peace'|'truce'; reply?:'accepted'|'refused'|'counter'|'expired'|'missed'; reason?:string;/** what the peace costs whom (campaign/terms.ts) */terms?:import('./campaign/terms').PeaceTerms;
    phase:"outbound"|"return"; talk:number; report?: {time:number; offers:TradeDeal[]}};
  sickUntil?: number;
  /** a lasting injury: walks with a limp, or lost the use of a hand */lame?: 'leg'|'hand';
  /** Expecting until this game time; the birth uses her as parent. Slows travel (healthRisk.ts). */
  pregnantUntil?: number;
  maturesAt?: number;
  workReason?: string;
  /** Long-lived civilian profession; manual orders and emergencies do not erase it. */
  profession?:import("./skills").SkillId;
  /** Permanent capital guard, unless the player gives a new direct order. */
  standingGuard?:true;
  workCheckAt?: number;
  blockedTask?: number;
  retryWorkAt?: number;
  emergency?: { /** snatched up to fight with, dropped when the alarm is over */grab?:'stick'|'stone'; until: number; job: ResKind | null; jobLock: boolean; autoArmed: boolean; defending?: boolean; rallyHall?: number; rush?: boolean; /** answering the horn: where the enemy was last seen, or where to keep watch */horn?:{x:number;z:number;fetch?:true};
    fieldId?: number;
    resume?: { order: "move" | "hold" | "explore" | "trade"; tx: number; tz: number; station: boolean } };
  attackDestination?: { x: number; z: number } | null;
  playerTactical?:import("./playerTactical").PlayerTacticalOrder;
  /** Courage left in a fight, 0..1; absent means steady. */
  nerve?:number;
  /** Broken and running for safety. */
  rout?:import("./battleState").Rout;
  pursuit?:import("./battleState").Pursuit;
  /** Told to attack: fights on, foe after foe, until ordered otherwise or broken. */
  assault?:{x:number;z:number;/** strikes this people's buildings too */town?:number;/** gathers the plunder and comes home when the work is done */home?:true};
  /** Sent out of the army; the kit goes back to the stores. */
  disbanding?:true;
  /** Arms kept at home by someone back at ordinary work. */
  reserve?:import("./soldierLife").Reserve;
  /** Took the kept arms up for an alarm; puts them away after it. */
  onCall?:true;
  /** Called to arms with no order yet, and the work to go back to. */
  called?:import("./calledUp").CalledUp;
  /** Practising on open ground with others. */
  drilling?:import("./soldierLife").Drilling;
  /** 0..1: how well this person keeps rank and answers an order, won by drill and slowly lost */discipline?:number;
  /** What this fighter was sent at a town to do. */
  townGoal?:import("./townGoal").TownGoal;
  /** Out to steal or to burn, unseen if it can be; and those who run after such a one. */
  prowl?:import("./nightRaid").Prowl;nab?:import("./nightRaid").Nab;
  /** Falling back in good order. */
  withdraw?:import("./battleState").Withdrawal;
  tx: number;
  tz: number;
  job: ResKind | null;
  drill?: number;
  /** waits for the word to shoot; `at`: when it was given (arms/fireWord.ts) */
  holdFire?:{at?:number};
  /** down on a knee or lying, just now; what he was told; bows just now, and told, to shoot high (arms/cover.ts) */
  posture?:'kneel'|'prone';stance?:'kneel'|'prone';lofting?:true;highShot?:true;
  drillHall?: number;
  drillField?:{x:number;z:number};
  node: ResourceNode | Building | Critter | null;
  gatherT: number;
  carry: number;
  carryType: ResKind | null;
  carryFood?: FoodKind;
  carryFoodLots?:import("./tradeFood").CarriedFoodLots;
  seedSamples?: Partial<Record<CropKind,number>>;
  studyCrop?: CropKind;
  /** at a try of a new way, or puzzling over it for `left` seconds (methods/tries.ts) */tryWork?: {method:string;left?:number};
  methodRecordCargoId?:number;
  methodRecordPickupId?:number;
  methodRecordTrade?:import('./methodRecordTrade').MethodRecordTradeOrder;
  farmToolCargoId?:number;
  townEquipmentRun?:import('./townEquipment').TownEquipmentRun;
  farmTool?: FarmToolKind;
  farmToolCondition?:number;
  farmToolQuality?:import('./equipmentCraft').EquipmentQuality;
  equipmentPractice?:import('./equipmentCraft').EquipmentPractice;
  /** Crafted axe/pickaxe/fishing tool issued from stores, with remaining work seconds. */
  workTools?:import('./workTools').UnitWorkTools;
  /** Actual productive seconds guiding a horse-drawn ard; not an age grant. */
  draftPracticeSeconds?:number;
  farmToolWork?: FarmToolWork;
  packAnimal?: import('./packAnimalState').PackAnimal;
  draftCart?:import('./draftCart').CartIdentity;
  cartIdentity?:import('./draftCart').CartIdentity;
  draftCartOrder?:import('./draftCart').DraftCartOrder;
  draftCartPartner?:number;
  packPastureOrder?:{version:1;pen:number;animal:number;requestedAt:number;phase:'queued'|'unloading'|'returning';reason?:string};
  tamingWork?: {trial?:import("./domestication").DomesticationTrial;animal:number;progress:number;paused?:boolean;pen?:number;penGateReached?:boolean};
  husbandryWork?: {harvest?:'shear'|'slaughter';stable?:number;pen:number;progress:number;action:"care"|"slaughter"|"pack"|"shear";phase:"pen"|"fetch"|"feed"|"deliver"|"waterFetch"|"waterDeliver"|"waterReturn"|"beddingFetch"|"beddingDeliver"|"beddingLay"|"beddingReturn";beddingUnits?:number;beddingProgress?:number;releaseAfterBedding?:true;waterLiters?:number;waterTeam?:number;releaseAfterWater?:true;animal?:number;paused?:boolean};
  haulage?: HaulageKind;
  /** the cart has an engine: loads it still has fuel for */
  motor?: number;
  haulageWork?: HaulageWork;
  seaRaidReturn?: import("./seaRaiderReturn").SeaRaiderReturn;
  /** the ship this person came ashore from in a war (sea/landings.ts) */
  cameBy?: number;
  frontierArrival?: import('./frontierRaids').FrontierArrival;
  seaRaid?: {plan?:import('./raidIntent').RaidPlan;x:number;z:number;goalX:number;goalZ:number;/** the people this raid is against */team?:number;phase:"raid"|"retreat";thinkAt:number;departAt:number};
  /** The raider band this person belongs to (src/game/bands). */
  raiderBand?: number;
  siegeRamId?:number;
  craftingXP?: number;
  /** Per-person skill record (skills.ts); present only when state.skillModel is on. */
  skills?:import('./skills').SkillRecord;
  craftingPractice?:{toolmaking?:import("./crafting").ToolmakingPractice};
  copperStudy?:import('./materialStudy').CopperStudy;
  caravanRoute?:number;
  hullRecovery?:import('./hullLossRecovery').HullLossRecovery;
  boat?: {id:number;phase:'boarding'|'aboard'|'landing';x?:number;z?:number};
  plantingWork?: {treeId:number;progress:number};
  /** weapons on the back, besides the one in the hand */pack?:import('./arms/spoils').PackedArm[];
  /** arrows in the quiver; not counted yet = full */arrows?:number;
  /** Trigger pulls already spent from the current load, including partial bursts. */
  gunLoadSpent?:number;/** which hand gun; the usual one of the age until named */firearm?:import('./arms/firearms').FirearmKind;/** the bow put by while a knife is out */bowAside?:import('./arms/quiver').BowAside;shield?:import('./arms/shields').Shield;
  /** Rounds remaining for the belt gun. Older saves have no count until the first shot. */
  sidearmRounds?:number;
  weaponWork?: {kind: "spear" | "bow" | "blade" | "arrows" | "shield"; material?:import('./arms/goods').ShieldKind; progress:number; duration:number; workplace:number; paused?:boolean};
  combatXP?: number;
  target: Unit | Building | null;
  wanderT: number;
  aggroT: number;
  stride: number;
  trade: TradeDeal | null;
  tradeLoading?:true;
  foodRole?:true;
  tradeTeam: number;
  tradeReservation?: {team:number;kind:ResKind;amount:number;foodLots?:import("./tradeFood").CarriedFoodLots};
  ageT: number;
  hunger?: number;
  customOffer?: boolean;
  procurement?: { minimum: number };
  homeHall?: number;
  /** the camp this person has made their home (ownCamp.ts) */camper?:number;
  /** One physically carried raw material shipment between owned halls. */
  townResourceDelivery?:import('./townResourceDelivery').TownResourceDelivery|null;
  parents?: number[];
  /** woman or man, and the one they are married to (couples.ts) */sex?: 'f'|'m';mate?: number;
  /** household it belongs to, and dyed cloth it wears (src/game/wealth) */
  house?:number;fine?:import('./wealth/state').FineDress;
  /** carrying food out and goods back between two towns of one people */
  townRun?:import('./settlements/townRuns').TownRun;
  foundingJourney?: {x:number;z:number;leader:boolean;timber?:number;rations?:number;reclaimId?:number;/** the ship these settlers cross the water in (settlements/overseas.ts) */ship?:import('./settlements/overseas').Passage};
  /** hunger refugee of another society walking to the player's hall (src/game/refugees.ts); rides the foundingJourney slot */
  refugee?: {home:number;phase:'walking'|'waiting'|'home';year:number};
  /** real food carried on foot to a house as blood-price (src/game/bloodPrice.ts); rides the foundingJourney slot */
  bloodPrice?: {to:number;from?:number;phase:'going'|'home';lots:Partial<Record<FoodKind,number>>};
  packJourneySupplies?:PackJourneySupplies;
  expedition?: {food:number;returning:boolean;forage:number;raftWork?:number;foodUsed?:number;foodCustody?:PackedFoodCustody};
  scout?: {legs:number;returning:boolean;preparing?:true};
  scoutProvisions?: import('./scoutProvisions').ScoutProvisions;
  fatigue?: number;
  /** Kept food in a fighter's pack (ladder/saltUses.ts). */
  ration?: import('./ladder/saltUses').FieldRation;
  resting?: boolean;
  shelterId?: number;
  /** A named, actual dwelling in the resident's current assigned hall. */
  homeDwelling?:import('./settlements/householdHomes').HomeDwelling;
  visit?: {phase:"outbound"|"waiting"|"return";wait:number;team?:number;wanted?:ResKind;/** Exact offer, carried with the trader. */quote?:TradeDeal;/** brought without asking anything back */gift?:true;/** Unpaid intent; goods stay in their own store until physical loading. */loading?:{offered:ResKind;amount:number;until:number}};
  housingWorkId?:number;
  housingCargo?:import('./housingTypes').HousingCargo;
  housingSkill?:import('./housingTypes').HousingSkill;
  housingUse?:import('./housingTypes').HousingUse;
  buildingRepairId?:number;
  buildOrder?: number;
  constructionQueue?: {sites:number[];paused?:true};
  jobLock: boolean;
  huntOnly: boolean;
  /** Temporary hunting assignment owned by auto defense, persisted through a raid. */
  autoDefenseHunt?: boolean;
  /** Return borrowed gear once this injured automatic hunter is clear of its retreat. */
  wildlifeStandDown?: true;
  huntTrail?:{animal:number;x:number;z:number;seenAt:number;expiresAt:number;searchStartedAt?:number};
  stuckT: number;
  pillage: number;
  stature: number;
  tint: number;
  militia: boolean;
  /** Explicit physical blade borrowed from the item store. Older generic weapons remain compatible. */
  fullWeaponKit?:true; // One bow, spear and short sword, including the active weapon.
  bladeMaterial?: "bronzeBlade"|"ironBlade"|"steelBlade";
  caravanArmed?: boolean;
  escortId?: number;
};

export type QueueItem = { unit: UnitType; t: number; max: number; recruit?:{adultId:number|null;horseId?:number} };

export type Building = {
  /** put up by this people, though another owns it now (raisedBy.ts) */
  raisedBy?:number;
  continuousMining?: import("./mining").MineKind[];
  /** Deliberately dismantled structures do not become intact archaeological ruins. */
  dismantled?:true;
  /** Only a player-placed additional hall. Zero awaits a crew, positive is its home until the site stands. */
  settlerOrigin?:number;
  /** Date of recognition of an urban community, retained through setbacks. */
  citySince?:number;
  /** Most recent community gathering, prevents repeat festivals after reload. */
  lastFeastAt?:number;
  /** Later-age buildings (ages/table.ts): the service this building was last worked for lasts until this time. */
  service?:{until:number};
  /** Local craft practice stays with the town hall, independent of realm-wide tradition. */
  localPractice?:import('./settlements/schema').SettlementPractice;
  equipmentPractice?:import('./equipmentCraft').EquipmentPractice;
  /** Bounded delivered-food history, not an independent inventory. */
  localFoodFlow?:import('./settlements/economy').HallFoodFlow;
  /** what a town is there for, and what lies in it (settlements/purpose.ts, townRuns.ts) */
  townPurpose?:import('./settlements/purpose').TownPurpose;
  townHold?:import('./settlements/townRuns').TownHold;
  /** what it and the others of its people have given each other (settlements/bonds.ts), and that it chooses its own leader */
  townBond?:import('./settlements/bonds').TownBond;
  townFree?:true;
  /** Cumulative actual inter-town raw material receipts, never stock. */
  townResourceFlow?:import('./townResourceDelivery').TownResourceFlow;
  /** Stone building hardened once with dressed stone and lime (masonry.ts); absent on old saves. */
  faced?:boolean;
  /** blackened by fire this far, 0..1 (forces/fire.ts) */
  charred?:number;
  /** Halls only: the peoples it belonged to before, the last one last. */
  pastTeams?:number[];
  /** Earth piled behind and before a wall, 0..1: it swallows cannon balls (siege/banks.ts). */
  banked?:number;
  /** A way over this wall stands here now: anyone can cross (siege/defence.ts). */
  crossing?:'ladder'|'tower'|'ramp';
  fabric?:import('./buildingFabric').BuildingFabric;
  sitePreparation?:import('./sitePreparation').SitePreparation;
  renovation?:import('./housingTypes').HousingRenovation;
  housingReceipt?:import('./housingTypes').HousingReceipt;
  maintenance?:import('./buildingMaintenance').BuildingCare;
  repair?:import('./buildingMaintenance').BuildingRepair;
  /** Snare structures only: held catches and the last roll window (absent on every other building and on old saves). */
  snare?:import('./snares').SnareState;
  /** a camp of tents, not a built outpost (ownCamp.ts) */ownCamp?:1;/** a stake pit: how many have gone through, and when last */pit?:{n:number;at:number};/** a burial ground: how many lie here */buried?:number;
  hen?:import('./hens').HenState;
  /** Vineyards only: establishment and ripening record (absent elsewhere and on old saves). */
  vine?:import('./vineyards').VineState;
  excavationDepth?:number;
  excavationVolume?:number;
  excavationWorkSeconds?:number;
  towerPlatform?:import('./towerPlatforms').TowerPlatform;
  /** Graded slope model: the foundation this site needs and the extra goods/labour it was charged (optional; absent on level sites and old saves). */
  site?:import('./slopeTiers').SiteRecord;
  /** Forces layer only (F3): structure state when not Sound, storeys when raised, bracing, and a pending raise/brace job. Absent elsewhere. */
  stress?:import('./forces/buildings').BuildingStress;/** aisledVersion worlds: rows of interior posts a wide hall stands on (see buildingTraits AISLE_RULES); absent = clear span */aisled?:number;storeys?:number;/** upper floors over a workplace that people live on (townDensity.ts) */lodging?:number;braced?:true;frameJob?:'raise'|'brace';
  id: number;
  kind: "building";
  type: BldType;
  team: number;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  hp: number;
  maxHp: number;
  selected: boolean;
  bridge?: import('./transport').BridgeSpan;
  excavation?: {remaining:number;dug:number;quality:number;prospected?:number};
  queue: QueueItem[];
  rally: { x: number; z: number } | null;
  cd: number;
  build: number;
  reclaimed: boolean;
  growWish?:import('./biggerTaller').GrowWish;
  expansion?: {w:number;d:number;/** its own middle when it grows to one side */x?:number;z?:number;progress:number;paid:boolean;/** logs for interior posts under a wider roof */posts?:number;
    /** Whole goods moved out of stores, refundable until work starts. Absent on old plans. */
    reserved?: {wood:number;stone:number}};
  townTrade?:import('./townExchange').TownTrade;
  plannedCost?: Cost;
  /** Exact paid construction receipt for a cancellable new hall. */
  hallPaidCost?: Cost;
  planPaused?: boolean;
  constructionPriority?:0|1|2;
  gateOpen?: boolean;
  gateMode?: "auto" | "open" | "closed";
  gateFacing?: "north" | "east" | "south" | "west";
  /** Player-chosen orientation in quarter turns (0..3). Absent = default facing. */
  turn?: 0 | 1 | 2 | 3;
  /** Size tier (buildingTraits.ts). Absent = small. */
  tier?: "medium" | "large";
  raiderCamp?: boolean;
  /** a fish pond's stock (sea/ponds.ts) */
  pond?: import('./sea/ponds').Pond;
  /** How many raiders the player's people last counted here, and when. */
  campSeen?: {count:number;at:number};
  /** people are arming themselves to attack this camp */
  campCall?: {count:number;until:number};
  nextRecruitAt?:number;
  campEconomy?:import('./finiteCamp').CampEconomy;
  lootClaimed?: boolean;
  raidLoot?: Partial<Record<ResKind,number>>;
  lootTeam?: number;
  storeCare?: number;
  /** Cistern only: litres of stored fresh water (absent = empty). */
  cisternLiters?:number;
  penPolicy?:import('./penPolicy').PenPolicy;
  keeperPaused?:true;
  goatSearch?:import('./animalOrders').GoatSearchOrder;
  penBedding?:import('./penBedding').PenBedding;
  penWater?:import('./penWater').PenWater;
  grazing?:import('./grazing').GrazingState;
  pasture?: {condition:number;feed:number;care:number;initialFeed?:number;feedDelivered?:number;feedConsumed?:number;grazedFood?:number};
  fertility?: number;
  /** Painted field footprint (farm only; w/d are its bounding box). Absent = rectangle. See fieldShape.ts. */
  shape?:import('./fieldShape').FieldShape;
  /** Fraction of the soil washed off this field by erosion (terrain model v2); lowers the harvest by that share. */
  soilLoss?: number;
  fallowYear?: number;
  cerealProcessingVersion?:1;
  cropType?: CropKind;
  crop?: { year: number; planted: number; tended: number; remaining: number; ripened: boolean;/** the first frost has been at what still stands */ frosted?:true; /** game time sowing began; the crop needs a fixed growing time after this */ sownAt?: number; water?:number; kind?:CropKind };
};

export type ResourceNode = {
  /** fish kept in a pond: the building that owns them (sea/ponds.ts) */
  pond?: number;
  planted?: boolean;
  id: number;
  kind: "tree" | "stone" | "forage" | "farm" | "fish" | "copper" | "iron" | "tin" | "brine" | "silverLead" | "resinPine" | "hemp" | "sulphur" | "woad" | "murex" | "marble" | "alum" | "sand" | "gall" | "coal" | "gold" | "oil" | "uranium" | "flint";
  x: number;
  z: number;
  y: number;
  amount: number;
  maxAmt: number;
  regenT: number;
  /** trees: game time the tree was knocked down; wood can only be cut once it is down */
  felledAt?: number;
  fellStrokes?: number;
  scale: number;
  rich: number;
  pressure?: number;
  cropCandidate?: CropKind;
  wildPlant?: WildPlantState;
};

export type Floater = {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  max: number;
};

export type BowLaunch = {
  x: number; y: number; z: number; range: number;
  role: 'archer' | 'skirmisher'; speed: number; formation?: import('./formations').FormationKind;
  cohesion: number; morale: number; advancing: boolean;
  commanderAttack: number; weaponWorth: number; onWall: boolean; covered?: boolean;
  /** Combined practice and drill at release. Older bow snapshots lack the bonus. */
  trainingForce?: number;
};

export type Projectile = {
  bowLaunch?: BowLaunch;
  wildlifeTargetId?:number;
  huntingWeapon?:"stone"|"bow";
  huntingVelocity?:{x:number;y:number;z:number};
  attackerId?:number;
  conflictIntent?:ConflictIntent;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  target: Unit | Building | null;
  /** only for practice, or loosed under older rules */stray?:true;/** metres a second, turned down by the earth's pull and by nothing else */vx?:number;vy?:number;vz?:number;/** how well this arrow suited the one it was meant for */meant?:number;
  /** Collision context determined when an arrow is loosed. Older saves omit it. */
  arrowWay?: {blockerIds: number[]; friendly?: {x: number; z: number; after?: number}};
  speed: number;
  life: number;
  dmg: number;
  team: number;
};

export type PeaceTerm = "whitePeace" | "tribute" | "forcedLabor" | "puppet" | "annexation";

export type Tribe = {
  /** the people it came from, and how they parted (settlements/parting.ts) */
  mother?:import("./settlements/parting").Mother;
  domestication?:import("./domestication").DomesticationHistory;
  copperMetallurgyVersion?:1;
  ironMetallurgyVersion?:1;
  foodExperience?:import("./foodExperience").FoodExperience;
  identity?:import('./societyIdentity').SocietyIdentity;
  inheritedCropTrials?:import("./communityHandoverTypes").InheritedCropTrial[];
  animalProcessingVersion?:1;
  stoneStage?:0|1|2|3;
  productionPractice?:Partial<Record<import('./production').ProductionRecipe,import('./productionPractice').ProductionDemonstration>>;
  observedMethods?:Partial<Record<import('./production').ProductionRecipe,import('./observedKnowledge').ObservedMethod>>;
  basketOrigins?:{origin:import('./pottery').PotteryOrigin;count:number}[];
  potteryOrigins?:{origin:import('./pottery').PotteryOrigin;count:number}[];
  items?:import('./production').ItemStock;
  itemFreshness?:Partial<Record<'flour'|'rawHide'|'cleanHide'|'greenMalt'|import('./cerealRules').StoredCerealKind,number>>;
  survival?:import('./survivalNeeds').SurvivalStock;
  seeds?: number;
  boatPractice?:import('./boatPractice').BoatPractice;
  /** Until when the herd has its lick and the table its salt (ladder/saltUses.ts). */
  saltUse?:import('./ladder/saltUses').SaltUse;
  haulagePractice?: number;
  id: number;
  name: string;
  short: string;
  color: string;
  food: number;
  foodLots?: Partial<Record<FoodKind,number>>;
  cropSamples?: Partial<Record<CropKind,number>>;
  copperExperiment?: boolean;
  cultivated?: CropKind[];
  cultivationEvidence?: Partial<Record<CropKind,import("./cultivation").CultivationEvidence>>;
  cropTrial?: {kind:CropKind; progress:number; duration:number;workActorIds?:number[];anchor?:import("./communityHandoverTypes").HandoverAnchor};
  wood: number;
  stone: number;
  copper: number;
  iron: number;
  age: number;
  aggro: number;
  expand: number;
  tech: number;
  lastRaid: number;
  trust?: number;
  /** Set once a trader from this society has completed a first actual visit at the player's village; quick repeat trades open only after that. */
  visitorIntroduced?: true;
  recoveryUntil?: number;
  compactUntil?: number;
  intent?: string;
  thinkT: number;
  alive: boolean;
  hostile: boolean;
  ally: boolean;
  spec: ResKind;
  tradeCd: number;
  leader: string;
  leaderTitle: string;
  csType: string;
  tension: number;
  tensionBand: number;
  spears: number;
  bows: number;
  blades: number;
  fallenT: number;
  lastSettlement?: number;
  peaceOffer?: { from: number; term: PeaceTerm; expires: number };
  peaceTerm?: PeaceTerm;
  tributeUntil?: number;
  tribute?: {amount:number; remaining:number; next:number; owed:number; paid:number;/** whom it is brought to; absent = the player's people */to?:number;/** seconds between two loads */every?:number};
  nextPeaceOffer?: number;
};

export type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  r: number;
  color: string;
};

export type GameState = {
  /** Coin, bread, sickness, officials, mills, wages and fairs of each people (eras/shared/state.ts); absent = none begun. */
  ways?:import('./eras/shared/state').WaysState;
  /** Test Lab crop: regenerate original terrain before restoring the smaller central map. */
  labCropFrom?: number;
  expandedFrom?: number;
  frontierSettled?: boolean;
  frontierSizes?: number[];
  frontierVarietyFrom?: number;
  frontierGeneratedSize?: number;
  /** Tutorial mode (src/game/tutorial.ts); absent = off. */
  tutorial?:import('./tutorial').TutorialState;
  looseDraftCarts?:import('./draftCart').LooseDraftCart[];
  draftCartLedger?:import('./draftCart').DraftCartLedger;
  penBedding?:import('./penBedding').PenBeddingLedger;
  copperTrials?:import('./materialStudy').CopperTrials;
  teachingOffers?:import('./tradedTeaching').TeachingOffer[];
  armorMaintenance?:import('./armorRepair').ArmorMaintenance;
  garmentMaintenance?:import('./garmentRepair').GarmentMaintenance;
  captiveDealings?:import('./captiveDealings').CaptiveDealingsState;
  migrantTrades?:import('./migrantTrade').MigrantLedger;
  /** Seeded willing-migrant arrivals (rate cap ledger); absent on old saves and until the first review. */
  willingMigrants?:import('./willingMigrants').WillingLedger;
  droppedWeaponCargo?:import('./weaponCargo').DroppedWeaponCargo[];
  armor?:import('./armor').ArmorState;
  siegeRams?:import('./siegeRam').SiegeRamState;
  retainedHousingProjects?:import('./housingTypes').RetainedHousingProject[];
  retainedBuildingRepairs?:import('./buildingMaintenance').RetainedBuildingRepair[];
  buildingMaintenanceVersion?:1;
  skillModel?:import('./skillRuntime').SkillModel;
  raidDefense?:import('./warPrestige').RaidDefenseState;
  raidIntentHistory?:import('./raidIntent').RaidIntentHistory[];
  communityHandovers?:import("./communityHandoverTypes").CommunityHandover[];
  diplomaticReports?:import('./diplomaticKnowledge').DiplomaticReport[];
  diplomaticMessages?:import('./diplomaticKnowledge').DiplomaticMessage[];
  observedClaims?:import('./frontiers').ObservedClaim[];
  observedSettlements?:import('./settlementKnowledge').ObservedSettlement[];
  practicalHelpers?:import('./practicalHelpers').PracticalHelperMetrics;
  structureReports?:import('./structureKnowledge').StructureReport[];
  tradeIntel?:import('./tradeIntel').TradeIntelState;
  excavations?:import('./excavation').TerrainCut[];
  levels?:import('./excavation').LevelGround[];
  excavationDepth?:number;
  canalWorks?:import('./canalBreach').CanalWork[];
  aqueductWorks?: import('./waterLineWorks').AqueductWorksPlan[];
  societyRelations?:import('./societyRelations').SocietyRelation[];
  combatDoctrine?:import('./combatDoctrine').CombatDoctrine;
  formations?:import('./combatDoctrine').FormationGroup[];
  guardDuties?:import('./guardDuty').GuardDuty[];
  armingCall?:import('./armingCall').ArmingCall;
  otherArmingCalls?:import('./armingCall').ArmingCall[];
  squads?:import('./squads').SquadsState;
  focusMode?:'craft'|'war'|'expansion';
  lighting?:import('./lighting').LightingState;
  raidReports?:import('./raidReports').RaidReports;
  transit?:import('./transit').TransitState;
  terrainInfluence?:import('./terrainInfluenceRuntime').TerrainInfluenceState;
  commanders?:import('./commanders').CommandersState;
  naval?:import('./navalPorts').NavalState;
  /** pirates and losses at sea (sea/pirates.ts) */sea?:import('./sea/pirates').SeaState;
  rivalMissions?:import('./rivalActivity').RivalMission[];
  coastalVoyages?:import('./coastalTrade').CoastalVoyage[];
  coastalTradeReviewAt?:number;
  coastalCommissions?:import('./coastalCommission').CoastalCommission[];
  seaExploration?:import('./seaExploration').SeaExplorationState;
  methodRecords?:import('./methodRecords').MethodRecordsState;
  farmToolCargo?:import('./farmToolCargo').FarmToolCargoState;
  droppedCargo?:import('./stolenCargo').DroppedCargoState;
  traderIncidents?:import('./traderInteraction').TraderIncidentState;
  rivalActivity?:import('./rivalActivity').RivalActivityJournal;
  rivalActivityNextReview?:{team:number;timeSeconds:number}[];
  /** Seeded per-world rival abilities and conquest pressure; absent in worlds made before it (rivals then behave as they always did). */
  rivalCompetence?:import('./rivalCompetence').CompetenceState;
  /** what the last years taught the village on Auto about how much to sow (foodPlan.ts) */
  foodLesson?:{low:number;yearAt:number;margin:number};
  /** households and what each holds (src/game/wealth); absent = classic and seeded test worlds */
  wealth?:import('./wealth/state').WealthState;
  /** grass eaten down, by any people's animals (commons.ts) */
  commons?:import('./commons').CommonsState;
  /** Rival invasion campaigns (rivalInvasion.ts). Optional; absent = none yet. */
  rivalInvasion?:import('./rivalInvasion').InvasionState;
  /** what each people learned of taking towns: tries and wins by plan (campaign/tactics.ts) */
  warLessons?:Record<string,import('./campaign/tactics').Lessons>;
  reliefs?:import('./campaign/relief').Relief[];alliedHosts?:import('./campaign/allied').AlliedHost[];
  /** scaling ladders of a fight (wallTop.ts) */
  ladders?:import('./wallTop').Ladders;
  /** artillery (guns/) */
  guns?:import('./guns/state').Guns;
  /** arrows and powder brought behind the line */
  piles?:import('./arms/piles').Pile[];
  /** balloons and planes (air/) */
  air?:import('./air/state').Air;
  airways?:import('./liners').Airways;
  warAccounts?:import('./campaign/account').WarAccount[];
  towerPlacement?:import('./towerPlatforms').TowerPlatform;
  fibre?:import('./fibre').FibreState;
  clay?:import('./pottery').ClayState;
  cerealProcessing?:import('./cerealRules').CerealLedger;
  equipmentOrders?:import('./equipmentOrders').EquipmentOrder[];
  batchOrders?:import('./batchOrders').BatchOrder[];
  production?:import('./production').ProductionState;
  /** Per-building input/output buffers (buildingStores.ts); absent in older saves = every buffer empty. */
  buildingStores?:import('./buildingStores').BuildingStoreState;
  wildCraft?:import('./wildCraft').WildCraftState;
  campSites?:{team:number;x:number;z:number}[];
  campMove?:import('./nomadicCamp').CampMove;
  autoWorkEnabled?:boolean;
  /** Explicit village stewardship, absent in all earlier saves and manual games. */
  fullAutonomy?:true;
  advisors?:Partial<Record<import("./advisors").Advisor,import("./advisors").AdvisorMode>>;
  /** Explicit order to clothe workers. Independent of the village labour switch. */
  outfitVillage?:true;
  keepWardrobe?:true;
  /** 1 = Auto has once set the standing clothing order for this village; stopping it by hand then stays stopped. */
  wardrobeByDefault?:1;
  stoneCampVersion?:1;
  occupations?:OccupationControl[];
  conflictJournal?:ConflictJournal;
  seasonReports?:import('./seasonReports').SeasonReports;
  tradeParties?:import('./tradeParties').TradeParty[];
  playerSeaVoyages?:import("./playerSeaVoyages").PlayerSeaVoyage[];
  explorationParties?:import('./explorationParties').ExplorationParty[];
  /** Per-partner trade volume left and when it was last spent; refills slowly (tradeFleet.ts). */
  tradeCapacity?:Record<number,{left:number;at:number}>;
  tradeArrivalSlot?:number;
  tradeRep?:Record<number,number>;
  tradeFoes?:number[];
  simulationEvents?:import('./simulationEvents').SimulationEventLog;
  finiteRaiderCampVersion?:1;
  survivalVersion?:1;
  /** Seconds in one game year (seasons are a quarter). Absent = Classic 1800. Fixed at world creation; see calendarPacing.ts. */
  yearLength?:number;
  haulageProjects?:import('./haulage').HaulageProject[];
  cartUpgradeRequests?:import('./haulage').CartUpgradeRequest[];
  contacts?:number[];
  encounter?:{team:number;person:number;stranger:number;resume:boolean};
  cultivationVersion?: number;
  lifeHistory?: {team:number;text:string;time:number}[];
  settlementDemographics?:import('./settlementDemographics').SettlementDemographicsState;
  communities?: {hall:number;team:number;name:string;/** what the name means in plain words (naming/toponyms.ts); absent in older saves and after a rename */why?:string;founded:number;emptySince:number|null;status:"growing"|"thriving"|"struggling"|"abandoned"}[];
  communityTimer?: number;
  trails?: {cell:number;wear:number;last:number;angle:number;x?:number;z?:number}[];
  rivalKnowledge?: {team:number;cells:number[]}[];
  scoutTimer?: number;
  tradeNeeds?:import('./tradeNeeds').TradeNeedsState;
  seaStorms?:import('./seaStorms').SeaStormState;
  /** D1 village fire (src/game/forces/fire.ts); new-game option fireVersion 1; absent = no fire */fires?:import('./forces/fire').FireState;
  /** F0 forces layer (src/game/forces): global ground wet level. Absent = layer off (old saves, default games). Sanitized on load. */
  forces?:import('./forces/schema').ForcesState;
  rivalTradeRefusals?: {team:number;partner:number;wanted:ResKind;offered:ResKind;time:number}[];
  conquestAt?: number;
  difficulty?: import("./difficulty").Difficulty;
  nightWork?: boolean;
  visitorTimer?: number;
  boats?: import('./boats').Riverboat[];
  worldgenVersion?: number;
  wildPlantVersion?: 1;
  worldOptions?: import("./worldOptions").WorldOptions;
  /** Rulers lane (Claude): optional; absent in old saves. See rulersRuntime.ts. */
  rulers?: import("./rulersState").RulersState;
  /** Per-game society skins (src/game/skinState.ts): one CivSkin per team, fixed for the game. Absent in old saves; ensureSkins derives it. */
  skins?: import("./skinState").SkinsState;
  /** Wonders standing or rising (src/game/wonderRecords.ts); drawn through the owner's CivSkin. Absent in old saves. */
  wonders?: import("./wonderRecords").WonderRecord[];
  /** Ruins and ancient sites (src/game/ruinsWorld.ts); absent in old saves, which keep only the legacy cairns. */
  ruins?: import("./ruinsWorld").RuinsState;
  tradeReports?: {team:number; time:number; offers:TradeDeal[]; observation?: {populationLow:number; populationHigh:number; buildings:number; stocks:Partial<Record<ResKind,"scarce"|"adequate"|"plentiful">>}}[];
  traditions?: {age: number; kind: "pathfinders" | "winter-stores" | "woodcraft"}[];
  discoveries?: { id: string; age: number; time: number }[];
  explorationFinds?:import("./explorationFinds").ExplorationFind[];
  growthPolicy?: "stable" | "welcome" | "eager" | "open";
  /** Governments, policies and governors per society (governance.ts). Absent = band council with no effects. */
  governance?: import("./governance").GovernanceState;
  /** Discovery by practice (src/game/methods). Absent = feature off; every legacy age gate applies. Sanitized on load, never rejects a save. */
  methods?: import("./methods/schema").MethodsState;
  /** Regions, steward policies, standing orders, reports, later ledger villages (src/game/realm). Absent = off. Sanitized on load. */
  realm?: import("./realm/schema").RealmState;
  /** Languages, familiarity and interpreters (src/game/languages). Absent = off. Sanitized on load, never rejects a save. */
  languages?: import("./languages/schema").LanguagesState;
  /** SHP1 sectional ships: hulls on the slips and launched sectional hulls (src/game/ships). Absent = off. Sanitized on load. */
  ships?: import("./ships/state").ShipsState;
  /** Civ life cycle, rumours and arrivals from beyond the map (src/game/civs). Absent = off; dead slots re-land as today. Sanitized on load. */
  civs?: import("./civs/schema").CivsState;
  /** Per-hall Allegiance and charters (src/game/settlements). Absent = off; the five-hall cap applies. Sanitized on load. */
  settlements?: import("./settlements/schema").SettlementsState;
  /** Quest offers and the player's ambition ledger (src/game/quests). Absent = off. Sanitized on load, never rejects a save. */
  quests?: import("./quests/schema").QuestsState;
  /** V1 victory paths (src/game/victory.ts); new-game option victoryVersion 1; absent = off. Sanitized on load, never rejects a save. */
  victory?: import("./victory").VictoryState;
  /** peoples that reached the end of their road, first first (strategy/destiny.ts) */
  destiny?:import('./strategy/destiny').Reached[];
  /** FARM1 farming depth (src/game/farmDepth.ts); new-game option farmDepthVersion 1; absent = off. Sanitized on load, never rejects a save. */
  farmDepth?: import("./farmDepth").FarmDepthState;
  /** Iron, writing, steam and later ages (src/game/eras): iron-sown fields, hired bands, served terms. Made on first use; absent in old saves. Sanitized on load, never rejects a save. */
  eras?: import("./eras/state").ErasState;
  /** Renaissance and Industrial ages (src/game/eras/modern.ts): new teachings, debts, outbreaks, pit water, strikes. Made on first use; absent in old saves. Sanitized on load, never rejects a save. */
  modern?: import("./eras/modern").ModernState;
  /** Society mind (src/game/mind): committed agenda and wall-ring plan per society; new-game option mindVersion 1; absent = off. Sanitized on load, never rejects a save. */
  mind?: import("./mind/state").MindState;
  /** Achievements ledger per society (src/game/achievements.ts); new-game option achievementsVersion 1; absent = derived live for the player only. Sanitized on load, never rejects a save. */
  achievements?: import("./achievements").AchievementsState;
  /** Per-species wild stock, regrowth and extinctions (src/game/population.ts); new-game option populationVersion 1; absent = the earlier free respawn. Sanitized on load, never rejects a save. */
  fauna?: import("./population").FaunaState;
  /** What each people lives on, season camps, fish runs and tended stands (src/game/foragers); new-game option foragersVersion 1; absent = off. Sanitized on load, never rejects a save. */
  /** Flint lies where chalk and rivers put it (src/game/flint.ts); new-game option flintVersion 1; absent = knapped from quarried stone */
  flint?:1;
  foragers?: import("./foragers/state").ForagersState;
  /** NB1 neighbour requests, woodland residents and ruin notes (src/game/neighbours); new-game option neighboursVersion 1; absent = off. Sanitized on load, never rejects a save. */
  neighbours?: import("./neighbours/schema").NeighboursState;
  /** H1 wounds and healers (src/game/injuries.ts); new-game option injuriesVersion 1; absent = off. Sanitized on load, never rejects a save. */
  injuries?: import("./injuries").InjuryState;
  /** FAUNA1 megafauna, tempers and danger (src/game/megafauna.ts); new-game option megafaunaVersion 1; absent = off. Sanitized on load, never rejects a save. */
  megafauna?: import("./megafauna").MegafaunaState;
  /** SIEGE1 riding and siege (src/game/siege); new-game option siegeVersion 1; absent = off. Sanitized on load, never rejects a save. */
  siege?: import("./siege/state").SiegeState;
  /** 'graded' = tiered slope model (slopeTiers.ts); absent = the earlier single linear tolerance, so old saves behave as before. */
  slopeModel?: "graded";
  /** 'v2' = terrain nuance + terraces assigned automatically by slope (slopeNuance.ts, terraceFarming.ts); 'v3' = the same nuance, but hillside farming is ordinary (contour furrows, lower-edge bank) and terraces are an optional upgrade (hillFarming.ts).
   *  Both need slopeModel 'graded'. Absent = the plain graded tiers (fields refused above 22 degrees). Saves keep the model they were made with. */
  terrainModel?: "v2" | "v3";
  /** False disables automatic famine mobilization, not manual food priority. */
  starvationAlarm?:boolean;
  civilUnrestSince?:number;
  lastCivilClashAt?:number;
  lastDomesticDepartureReview?:number;
  laborPolicy?: "balanced" | "food" | "build" | "wood" | "stone" | "hunt" | "explore" | "trade";
  conflict?: "quiet" | "balanced" | "dangerous";
  seed: number;
  time: number;
  age: number;
  tribes: Tribe[];
  units: Unit[];
  buildings: Building[];
  trees: ResourceNode[];
  stones: ResourceNode[];
  forage: ResourceNode[];
  fish: ResourceNode[];
  copper: ResourceNode[];
  iron: ResourceNode[];
  /** Ladder A lodes (tin, brine springs, silver-lead): src/game/ladder. Absent on older saves = none on the map. */
  lodes?: ResourceNode[];
  /** Last automatic stock reviews. Continue must not spend the same period's labour twice. */
  tinReviewPeriod?: number;
  pressReviewPeriod?: number;
  goodsReviewPeriod?: number;
  flintReviewPeriod?: number;
  steelReviewPeriod?: number;
  /** 1 = this world has the ladder B resources (pitch pine, hemp, sulphur) and real gunpowder replaces the stand-in recipe. Absent on older saves. */
  ladderB?: 1;
  /** 1 = this world also has the ladder C resources (woad, murex, marble) and the dyeing and marble recipes (opt-in world option ladderCVersion). Absent = none. */
  /** 1 = the colours a society shows (src/game/palette) add a prestige row to civic works; set by New game (world option coloursVersion). Absent = no row. The era-true LOOK itself is never gated. */
  colours?: 1;
  /** 1 = raiders and every attacker torch what they strike, buildings burn, herds bolt (src/game/raidWar.ts); set by New game (world option raidWarVersion), implies fire. Absent = the earlier raid damage. */
  /** Until then Auto arms nobody: the player has just sent soldiers home. */
  armyRestUntil?: number;
  raidWar?: 1;
  ladderC?: 1;
  /** 1 = this world also has the ladder D resources (alum shale, glass sand, oak galls) and the broadcloth, glass and ink recipes (opt-in world option ladderDVersion). Absent = none. */
  ladderD?: 1;
  /** 1 = this world also has the ladder E Industrial Age (LATE1): coal seams, coke, pig iron, the ironworks, steam engines, rifles, riflemen, the steam packet and age 6 (opt-in world option ladderEVersion). Absent = none, age 5 is final. */
  ladderE?: 1;
  /** 1 = this world also has the ladder F Electric Age (ELEC1; implies ladderE): dynamos, power stations on a kW flow, wire, arc lamps, telegraph, age 7 (opt-in world option ladderFVersion). Absent = none. */
  ladderF?: 1;
  /** 1 = the ages go on past Electric: Atomic, Information and Solar (8 to 10), with oil and uranium in the ground (src/game/eras). Needs ladderF. Absent = the world stops at Electric. */
  ladderG?: 1;
  /** the age this world ends at, when the player chose one (settledStart.ts) */lastAge?:number;
  /** What the ages after steam leave behind (src/game/eras/future.ts). */
  future?: import('./eras/future').FutureState;
  /** Set only while the player is on another world: the town there, and where the old world is kept (src/game/eras/solar/world.ts). */
  away?: import('./eras/solar/world').Away;
  projectiles: Projectile[];
  /** arrows lying where they fell */fallenArrows?:import('./arms/quiver').FallenArrows[];armsGoods?:1;/** everybody trains in winter, as the player wishes */winterTraining?:boolean;
  floaters: Floater[];
  particles: Particle[];
  selBld: Building | null;
  paused: boolean;
  speed: number;
  ended: null | "win" | "lose";
  campaignHistory?:import("./campaignHistory").AnnualRecord[];
  villageLosses?:import('./losses').VillageLoss[];
  endReason: string;
  banner: string;
  bannerT: number;
  placing: BldType | null;
  placeIssue: string | null;
  nextId: number;
  walkDirty: boolean;
  agePicks: ("econ" | "army")[];
  /** Seeded order in which this game deals the age benefits to the ages (absent on older saves: fixed original order). */
  ageBenefits?: {econ:number[];army:number[]};
  pendingAge: boolean;
  founding?: boolean;
  event: "none" | "herd";
  eventT: number;
  weather: Weather;
  /** snow lying at home, 0..1, and whether it is falling now (winterWeather.ts); absent = none */snow?: number;snowfall?: true;
  weatherT: number;
  birthT: number;
  marketT: number;
  deals: TradeDeal[];
  raidT: number;
  wildlife: Critter[];
  sheepVersion?:1;
  /** 1 = activity-based animal behaviour (herds, rhythms, predators, gaits). Absent = legacy random-walk wildlife. */
  animalBehaviourVersion?:1;
  horseVersion?:1;
  /** 1 = valley and mountain herds were seeded at world creation (biomeFauna.ts). */
  faunaVersion?:1;
  /** 1 = the first villagers were given worn starting clothes at world creation (clothingGuide.ts). */
  clothingVersion?:1;
  cattleVersion?:1;
  livestock?: Livestock[];
  routes: TradeRoute[];
  routeOffer: RouteOffer | null;
  routeOfferT: number;
  routePopups: number;
  yearOffset: number;
  raidWave: number;
  /** Raider bands as living groups (src/game/bands/state.ts); made on first use, repaired on load. */
  raiderBands?: import('./bands/state').BandState;
  raidCampaign?: {active:boolean; adults:number; buildings:number; loss:number; people?:number[]; sites?:number[]};
  regions: Region[];
  richRes: ResKind;
  harvestDay: number;
  yieldT: number;
};

export type HudSelection = {
  name: string;
  info: string;
  hp: number;
  maxHp: number;
  kind: "none" | "unit" | "units" | "building" | "resource" | "boat";
  type?: string;
  team?: number;
  queue?: string;
  carry?: string;
  job?: ResKind | "hold" | "hunt" | "drill" | null;
  canRecycle?: boolean;
  planned?: boolean;
  buildingId?: number;
  completed?: boolean;
  skills?:import('./skillRuntime').PersonSkillCard;
};

export type HudSnapshot = {
  /** seconds per game year; absent = Classic 1800 (calendarPacing.ts yearSecondsOf) */
  yearLength?:number;
  villageSkills?:import('./skillRuntime').VillageSkillCard;
  foodLots?: Partial<Record<FoodKind,number>>;
  cornerstoneCount?: number;
  food: number;
  wood: number;
  stone: number;
  copper: number;
  iron: number;
  pop: number;
  popCap: number;
  age: number;
  ages: string[];
  time: number;
  day: number;
  clock: string;
  daylight?: string;
  period: string;
  weather: string;
  season: string;
  paused: boolean;
  speed: number;
  ended: null | "win" | "lose";
  endReason: string;
  objective: string;
  placing: BldType | null;
  placeIssue: string | null;
  plotSummary?: string;
  banner: string | null;
  selection: HudSelection;
  canAge: boolean;
  ageIssue: string | null;
  ageCost: Cost | null;
  nextAge: string | null;
  tribes: {
    id: number;
    name: string;
    color: string;
    age: number;
    alive: boolean;
    relationKnown: boolean;
    relationStale: boolean;
    hostile: boolean;
    ally: boolean;
    spec: string;
    leader: string;
    csType: string;
    tension: number;
  }[];
  /** lock: methods games only (P1b) — null = open, string = the missing method; absent = use the age rule. */
  trainOptions: { type: UnitType; name: string; cost: Cost; age: number; lock?: string | null }[];
  buildOptions: { type: BldType; name: string; cost: Cost; age: number; hint: string }[];
  fps: number;
  started: boolean;
  awaitingStart: boolean;
  founding: boolean;
  muted: boolean;
  quality: "low" | "med" | "high";
  workerSelected: number;
  militiaSelected: number;
  militarySelected: number;
  job: ResKind | "hold" | "hunt" | "drill" | null;
  canRaid: boolean;
  trade: {
    rival: string;
    relationKnown: boolean;
    relationStale: boolean;
    hostile: boolean;
    alive: boolean;
    cd: number;
    offers: TradeDeal[];
    canCycle: boolean;
    ally: boolean;
    spec: string;
    canPact: boolean;
    leader: string;
    leaderTitle: string;
    csType: string;
  } | null;
  rivalX: number;
  rivalZ: number;
  homeX: number;
  homeZ: number;
  camps: {
    x: number;
    z: number;
    name: string;
    color: string;
    alive: boolean;
    hostile: boolean;
    team: number;
    known: boolean;
  }[];
  raidName: string | null;
  idleWorkers: number;
  pendingAge: {
    next: string;
    econ: { name: string; hint: string };
    army: { name: string; hint: string };
  } | null;
  routeOffer: RouteOffer | null;
  routes: {
    rival: string;
    give: ResKind;
    giveAmt: number;
    get: ResKind;
    getAmt: number;
    t: number;
  }[];
  event: string | null;
  regions: {
    name: string;
    res: ResKind;
    owner: number;
    color: string;
    x: number;
    z: number;
    r: number;
    cluster: string;
  }[];
  richRes: ResKind;
  clusters: { name: string; bonus: string; held: boolean }[];
  prestige: number;
  prestigeBreakdown?:import('./prestigeGame').GamePrestigeView;
  prestigeRivals?:import('./prestigeGame').GamePrestigeView[];
  stockCap: number;
  resourceCaps?: Record<"wood"|"stone"|"copper"|"iron",number>;
  port: boolean;
  night: boolean;
  threat: number;
  spears: number;
  bows: number;
  blades: number;
  armed: number;
  raidIn: number;
};
