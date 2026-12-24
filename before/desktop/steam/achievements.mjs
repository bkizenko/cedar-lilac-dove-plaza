// Starter achievement set, as data. `apiName` must match Steamworks App Admin exactly once the app exists.
// `fact` names a real game fact: a file under src/game and a literal token in it. scripts/desktop-steam.test.mjs
// checks every token still exists, so a rename in the sim breaks the test instead of silently orphaning an achievement.
// Wired by src/ui/AchievementObserver.tsx (read-only; src/game/achievementFacts.ts derives each condition); it calls window.hwDesktop?.unlockAchievement(apiName).
export const ACHIEVEMENT_LIST = Object.freeze([
  { key: 'FIRST_WINTER', apiName: 'ACH_FIRST_WINTER', title: 'Through the Cold', description: 'Reach your first winter with the village still standing.', hidden: false,
    fact: { file: 'tutorialSteps.ts', token: "check:'winter'", note: "tutorial step 'Get through the first winter'" } },
  { key: 'FIRST_COAT', apiName: 'ACH_FIRST_COAT', title: 'Warm Backs', description: 'Have a tailor sew your first coat.', hidden: false,
    fact: { file: 'production.ts', token: 'sewHideCoat', note: 'also sewWoolCoat and sewFeltCoat' } },
  { key: 'FIRST_TRADE', apiName: 'ACH_FIRST_TRADE', title: 'A Fair Exchange', description: 'Complete a trade with another people.', hidden: false,
    fact: { file: 'playerTrade.ts', token: "'answer-needs-trade'", note: 'needs-trade offer accepted' } },
  { key: 'FIRST_BREAD', apiName: 'ACH_FIRST_BREAD', title: 'Daily Bread', description: 'Bake your first bread.', hidden: false,
    fact: { file: 'production.ts', token: 'bakeBread', note: 'hearth recipe; bakeBreadOven also exists' } },
  { key: 'FIRST_WOOL_CLOTH', apiName: 'ACH_FIRST_WOOL_CLOTH', title: 'On the Loom', description: 'Weave your first wool cloth.', hidden: false,
    fact: { file: 'production.ts', token: 'weaveWool', note: 'fibreWorkshop recipe' } },
  { key: 'FIRST_BEER', apiName: 'ACH_FIRST_BEER', title: 'Something to Raise', description: 'Brew your first small beer.', hidden: false,
    fact: { file: 'production.ts', token: 'brewSmallBeer', note: 'hearth recipe' } },
  { key: 'FIRST_COPPER', apiName: 'ACH_FIRST_COPPER', title: 'Red Metal', description: 'Smelt copper from ore.', hidden: false,
    fact: { file: 'production.ts', token: 'smeltCopper', note: 'kiln recipe' } },
  { key: 'FIRST_BRONZE', apiName: 'ACH_FIRST_BRONZE', title: 'The Alloy Age', description: 'Alloy copper and tin into bronze.', hidden: false,
    fact: { file: 'production.ts', token: 'castBronze', note: 'forge recipe' } },
  { key: 'FIRST_IRON', apiName: 'ACH_FIRST_IRON', title: 'Dark Metal', description: 'Reduce iron ore to a bloom.', hidden: false,
    fact: { file: 'production.ts', token: 'smeltIron', note: 'forge recipe' } },
  { key: 'FIRST_COINS', apiName: 'ACH_FIRST_COINS', title: 'Struck in Copper', description: 'Mint your first coins.', hidden: true,
    fact: { file: 'coinage.ts', token: 'mintCoins', note: "command kind 'mint-coins' in playerTrade.ts" } },
]);

// key -> apiName; main.mjs accepts only these ids from the renderer.
export const ACHIEVEMENTS = Object.freeze(Object.fromEntries(ACHIEVEMENT_LIST.map((a) => [a.key, a.apiName])));

// Rich presence: Steam shows the "steam_display" token, localized in App Admin. Keys here are placeholders.
export const PRESENCE = Object.freeze({ display: 'steam_display', status: 'status' });
