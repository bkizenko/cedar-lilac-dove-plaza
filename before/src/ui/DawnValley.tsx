import {memo} from 'react';

/** Original cut-paper landscape. All decoration is deterministic so a rerender never moves the forest. */
const sequence=(n:number)=>Array.from({length:n},(_,i)=>i);
const noise=(i:number)=>((i*73+29)%137)/137;
function Wood({x,y,width,rise,h,n,ink}:{x:number;y:number;width:number;rise:number;h:number;n:number;ink:string}){
 return <g fill={ink}>
  <path d={`M${x} ${y}l${width} ${rise}v600h${-width}Z`}/>
  {sequence(n).map(i=>{
   const t=i/n,scale=h*(.42+noise(i*39)*.78)/100;
   return <use key={i} href="#dawn-fir" transform={`translate(${x+t*width} ${y+t*rise+2}) scale(${scale})`}/>;
  })}
 </g>;
}
export const DawnValley=memo(function DawnValley(){
 return <svg aria-hidden="true" className="hw-valley" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
  <defs>
   <linearGradient id="dawn-sky" x2="0" y2="1"><stop stopColor="#54787c"/><stop offset=".23" stopColor="#de9d6b"/><stop offset=".48" stopColor="#ffdf9a"/><stop offset="1" stopColor="#95543b"/></linearGradient>
   <linearGradient id="dawn-lake" x2=".2" y2="1"><stop stopColor="#edc486"/><stop offset=".5" stopColor="#a69d75"/><stop offset="1" stopColor="#407074"/></linearGradient>
   <radialGradient id="dawn-glow"><stop stopColor="#fff9be"/><stop offset="1" stopColor="#ffb966" stopOpacity="0"/></radialGradient>
   <pattern id="dawn-hatch" width="5" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L5 0" stroke="#422b27" strokeWidth=".7" opacity=".4"/></pattern>
   <path id="dawn-fir" d="M-2 0L-3 -14L-22 -12L-13 -23L-19 -21L-10 -37L-18 -34L-9 -50L-14 -47L-7 -65L-11 -60L-4 -80L-6 -77L0 -100L6 -77L4 -78L12 -58L8 -60L16 -43L9 -47L19 -29L11 -32L23 -14L4 -17L3 0Z"/>
   <g id="dawn-roof">
    <path fill="#31271f" d="M-60 0Q-36 -36 0 -71Q37 -41 56 -4L28 1Z"/>
    <path fill="#97512f" d="M-61 -6L-9 -70L0 -68L-20 -7Z"/>
    <path fill="#df9051" d="M-61 -6Q-36 -51 -7 -71L-29 -36L-25 -39L-45 -8Z"/>
    <path fill="#673826" d="M-19 -7L-1 -66Q36 -36 59 -9L39 -8L18 -33L15 -9Z"/>
    <path fill="url(#dawn-hatch)" d="M-60 -6L-5 -73L57 -9Z"/>
    <path stroke="#33291f" strokeWidth="3" d="M-19 -1L5 -84M-24 -81L47 -2"/>
   </g>
  </defs>
  <path fill="url(#dawn-sky)" d="M0 0H1600V900H0Z"/>
  <circle cx="1100" cy="320" r="395" fill="url(#dawn-glow)"/>
  <circle cx="1100" cy="320" r="83" fill="#fff2bd"/>
  <g fill="#ffde9b" opacity=".53">
   <path d="M541 147l222 -19 108 8 18 -5 124 12 -165 4 -83 -4Z M928 200l253 -8 50 -12 78 2 73 16Z M1211 120l241 -27 157 13v14Z"/>
   {sequence(16).map(i=><path key={i} d={`M${600+noise(i)*910} ${125+noise(i*3)*176}h${40+noise(8*i)*158}l-79 4Z`}/>)}
  </g>
  <path fill="#c48c64" d="M0 290L693 258L912 352L970 328L1020 364L1093 344L1156 319L1170 325L1204 309L1294 357L1600 215V600H0Z"/>
  <path fill="#8f6856" d="M0 397L620 231L683 253L772 176L840 251L855 247L936 337L973 356L1005 390L1120 430L1360 298L1600 202V622H0Z"/>
  <path fill="#f7bf82" d="M772 176L840 251L855 247L936 337L977 371L893 330L844 285L880 346L813 281L829 317L779 247L740 292L757 240L728 251Z"/>
  <path fill="#564e49" d="M942 469L1106 376L1134 382L1205 331L1265 320L1357 220L1374 232L1459 129L1474 146L1554 101L1600 124V484Z"/>
  <path fill="#cf8854" d="M1106 376L1134 382L1205 331L1265 320L1357 220L1300 326L1315 321L1268 359L1216 356L1170 393Z M1374 232L1459 129L1427 212L1452 204L1381 320L1415 237L1367 282Z M1474 146L1554 101L1509 170L1512 149L1466 194Z"/>
  <path fill="url(#dawn-hatch)" d="M942 469L1106 376L1134 382L1205 331L1265 320L1357 220L1374 232L1459 129L1474 146L1554 101L1600 124V484Z"/>
  <path fill="#6a6860" d="M0 273L680 289L723 327L800 350L1022 421L1123 432L1320 387L1600 280V550H0Z"/>
  <path fill="url(#dawn-lake)" d="M0 435H1600V755H0Z"/>
  <g strokeLinecap="round">{sequence(85).map(i=><path key={i} d={`M${788+noise(i)*638} ${442+noise(i*12)*204}h${18+noise(i*9)*69}`} stroke="#f9d590" opacity=".6" strokeWidth="1.8"/>)}
   {sequence(48).map(i=><path key={i} d={`M${1057+noise(i)*55} ${438+i*4}h${9+noise(i*36)*63}`} stroke="#fff1be" opacity={1-i/58} strokeWidth="3"/>)}
  </g>
  <path fill="#384d46" d="M0 400L612 344L942 435L1046 459L782 462L713 476L913 509L585 535L0 544Z"/>
  <path fill="#364842" d="M1132 474L1300 431L1572 311L1600 313V544L1477 537L1347 509L1459 497Z"/>
  <g fill="#344741">{sequence(76).map(i=><use key={i} href="#dawn-fir" transform={`translate(${1170+i*5.8} ${468-i*1.82}) scale(${.1+i*.002+noise(i*25)*.26})`}/>)}</g>
  <Wood x={0} y={330} width={868} rise={296} h={127} n={96} ink="#233835"/>
  <Wood x={1288} y={597} width={370} rise={-134} h={147} n={48} ink="#223836"/>
  <path fill="#51412c" d="M0 568L810 558L970 622L1112 653L1400 573L1600 527V900H0Z"/>
  <path fill="#af6236" d="M658 651L885 616L1104 652L1147 648L974 686L785 678Z"/>
  <use href="#dawn-roof" transform="translate(870 642) scale(1.25)"/>
  <use href="#dawn-roof" transform="translate(970 650) scale(.83)"/>
  <use href="#dawn-roof" transform="translate(1226 645) scale(-1.15 1.15)"/>
  <g fill="#241f19">
   <path d="M1018 658l4 -34 5 -6 3 -11 8 1 4 14 -3 12 4 25 -7 0 -5 -19 -4 18Z"/><circle cx="1034" cy="600" r="7"/>
   <path d="M1149 657l-3 -19 6 -20 10 3 7 27 -5 0 -1 12 -5 0 -2 -12 -3 10Z"/><circle cx="1157" cy="613" r="6"/>
  </g>
  <g stroke="#30241a" strokeWidth="3"><path d="M1043 659l11 -74M1034 612l16 11M1073 659l23 -49M1115 658l-25 -48"/></g>
  <circle cx="1096" cy="650" r="84" fill="url(#dawn-glow)" opacity=".54"/>
  <path className="hw-dawn-fire" fill="#ffce61" d="M1088 659Q1078 654 1086 640L1091 649Q1098 641 1094 629Q1109 649 1103 652L1109 646L1106 659Z"/>
  <path fill="#202e29" d="M0 730L594 603L816 697L1076 718L1300 694L1430 628L1600 610V900H0Z"/>
  <Wood x={1240} y={797} width={392} rise={-220} h={254} n={17} ink="#182927"/>
  <g fill="#112323"><use href="#dawn-fir" transform="translate(1532 715) scale(6.8)"/><use href="#dawn-fir" transform="translate(1434 742) scale(4.2)"/><use href="#dawn-fir" transform="translate(695 770) scale(4.3)"/></g>
  <path fill="#12211f" d="M0 0H445L538 480L611 674L832 737L1052 795L1263 752L1600 576V900H0Z"/>
  <g fill="none" stroke="#4c392b" strokeWidth="3" strokeLinecap="round" className="hw-dawn-flight"><path d="M936 216q11 -3 19 8q1 -8 14 -11M982 231q9 2 13 8q3 -9 10 -10M962 195q6 0 9 5q3 -7 8 -8M1062 168q7 -3 17 6q2 -10 15 -12"/></g>
 </svg>;
});
