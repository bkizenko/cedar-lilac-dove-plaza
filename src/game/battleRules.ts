/** Numbers of a fight. In a file of its own: strike, ranks and battle all read it, and import each other. */
/** How groups fight, for every people alike: whom to strike, where to stand, when nerve fails, how to get away,
 * and when a band's own leader judges the fight worth having. Everything is read from what stands in sight. */
export const BATTLE_RULES={
 /** Blows between people land this hard, so a fight lasts long enough to see, answer and leave. */fightPace:.3,/** a man who has turned his back and runs is cut down quickly */chasePace:.45,/** powder decides more in the few shots it gets before contact */shotPace:.42,/** an arrow that hits is a real wound; with a foe at arm's length a bow is a poor thing */arrowPace:1.25,armsLength:3.5,
 reviewSeconds:.5,/** how far a fighter feels the fight around them */senseMeters:22,hotSeconds:12,
 /** Nerve lost for the share of nearby friends just struck down, and won back for the enemy's. */
 friendFell:1.2,foeFell:1,leaderFell:.3,sideHit:.02,rearHit:.05,chargeHit:.1,
 /** Per second. */
 outnumbered:.03,outnumberedAt:1.4,outnumberedLimit:.07,/** being clearly more than they are lifts the heart */strong:.03,panic:.05,/** enemies past the end of our front, or behind it */flanked:.06,flankMeters:11,wounded:.015,calm:.05,
 homeGround:.6,/** a host on campaign goes through with it: as firm before a foreign wall as the others before their own doors */sentToWar:.5,levy:1.2,leader:.45,veteranStep:.09,
 rallyNerve:.45,rallyQuiet:4,rallyMeters:20,rallySeconds:90,
 homeSafeMeters:20,fleeMeters:34,
 /** on the battle page a man of the player's ranks takes on only foes this near; for the rest the whole body moves */ownGround:5,
 retarget:.6,/** leaving a fight: how slow the first steps are, and slower still with nobody to cover them */breakSeconds:2.5,breakMeters:4.5,breakPace:.42,breakCovered:.7,/** shooters with their own foot this near, before them, are covered */coverMeters:9,crowdMelee:2,pursuitOfRouted:14,/** and nobody runs after one longer than this */chaseSeconds:9,rideDownSeconds:16,rideDownMeters:40,holdAnswerMeters:16,/** men on a post step up to a foe this near once blows fall */stepUpMeters:7,
 /** Band judgement for peoples that lead themselves. */
 judgeSeconds:1.5,bandMeters:32,/** companies this far apart are two bodies */bodyMeters:16,sightMeters:38,turnBackOdds:.55,breakOffOdds:.45,/** arms this much stronger than ours beat even greater numbers */hopelessArms:1.6,mostOne:4,waitOdds:1.1,waitSeconds:14,musterSeconds:40,/** a band turns back from a wall it cannot break after this long */barredSeconds:45,homeDutyMeters:55,/** a raiding band strikes for at least this long before it weighs the odds */raidTrySeconds:12,raiderHeart:.35,towerWeight:3,
 /** of those struck down, how many live: standing in the fight, and already hurt and running */woundedShare:.92,caughtShare:.6,/** a bullet leaves so much fewer of them alive */shotShare:.35,/** a blade from behind */backStab:1.7,/** what each rank of experience, and full drill, add to a blow */levelForce:.06,drillForce:.22,/** the nerve below which the hardest never fall */dauntless:.4,woundedHp:.12,/** the badly wounded lie this long before they can drag themselves up, seconds; a third of them crawl */lieSeconds:[16,50],crawlPace:.32,crawlAfter:5,spentHp:.35,
 splashMeters:2.8,splashShare:.75,splashMost:8,chargeRun:7,/** and people on foot */rushRun:6,
 push:.05,chargePush:1.1,cannonPush:.8,
} as const;
