// Shared fixtures for the settlements-* tests. Plain data only.
export const baseView=(o={})=>({charter:'colony',residents:10,walk:60,years:5,own:1,fed:0,given:0,threat:0,help:0,wrongs:0,alone:.7,bread:.7,governor:null,...o});
/** far, old, strange, squeezed, wronged, under a grasping governor, and able to live alone */
export const worstView=()=>baseView({residents:40,walk:900,years:60,own:.3,given:1,wrongs:1.2,wrong:'force',alone:1,bread:1,governor:{quality:0,ambition:100}});
/** near, of one people, fed and defended by the others, with a good governor */
export const bestView=()=>baseView({charter:'town',walk:0,fed:1,threat:1,help:1,alone:0,bread:0,governor:{quality:1,ambition:0}});
export const rng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
export const randomView=r=>baseView({charter:['colony','town','outpost'][Math.floor(r()*3)],residents:Math.floor(r()*40),walk:r()*900,years:r()*40,own:r(),fed:r(),given:r(),threat:r(),help:r(),
 wrongs:r()<.5?0:r(),wrong:r()<.5?undefined:'hunger',alone:r(),bread:r(),governor:r()<.5?null:{quality:r(),ambition:r()*100}});
