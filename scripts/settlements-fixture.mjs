// Shared fixtures for the settlements-* tests (package S1). Plain data only.
export const baseView=(o={})=>({charter:'colony',residents:10,capitalResidents:30,routeMetres:60,selfSufficiency:0,levy:0,hunger:0,raidedUnrelieved:false,expiredRequests:0,
 foreignShare:0,dialectDistance:0,governor:null,foreignInfluence:0,foreignPost:false,rivalDiplomacy:.5,armedResidents:0,armedNeeded:2,linkScore:0,kinSeat:false,
 sharedWorks:0,hostileNear:0,legitimacy:0,frontier:{rivalMeters:null,claimStrength:.25},...o});
export const worstView=()=>baseView({charter:'colony',residents:40,capitalResidents:30,routeMetres:900,selfSufficiency:1,levy:3,hunger:1,raidedUnrelieved:true,expiredRequests:9,foreignShare:1,dialectDistance:1,
 governor:{quality:0,ambition:100},foreignInfluence:1,foreignPost:true,rivalDiplomacy:1,coercedAge:0,frontier:{rivalMeters:40,claimStrength:0}});
export const bestView=()=>baseView({charter:'town',routeMetres:0,governor:{quality:1,ambition:0},armedResidents:9,armedNeeded:2,linkScore:1,kinSeat:true,aidAge:0,aidGoods:999,leaderAge:0,sharedWorks:1,hostileNear:1,legitimacy:100,
 frontier:{rivalMeters:40,claimStrength:1}});
export const rng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
export const randomView=r=>baseView({charter:['colony','town','outpost'][Math.floor(r()*3)],residents:Math.floor(r()*40),capitalResidents:Math.floor(r()*60),routeMetres:r()*1200,selfSufficiency:r(),levy:Math.floor(r()*4),hunger:r(),
 raidedUnrelieved:r()<.5,expiredRequests:Math.floor(r()*6),foreignShare:r(),dialectDistance:r(),governor:r()<.5?null:{quality:r(),ambition:r()*100},foreignInfluence:r(),foreignPost:r()<.5,rivalDiplomacy:r(),
 coercedAge:r()<.5?undefined:r()*5000,armedResidents:Math.floor(r()*12),armedNeeded:Math.floor(r()*6),linkScore:r(),kinSeat:r()<.3,aidAge:r()<.5?undefined:r()*2000,aidGoods:r()*100,leaderAge:r()<.5?undefined:r()*2000,
 sharedWorks:r(),hostileNear:r(),legitimacy:r()*100,frontier:{rivalMeters:r()<.3?null:r()*300,claimStrength:r()}});
