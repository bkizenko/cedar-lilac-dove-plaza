import './theme.css';
import {portraitView,type PortraitInput} from './portraitModel';
/** G4: on-screen portrait for a leader encounter (presentation only). Place
 * beside LeaderConversation; dialog content stays with Societies. Flat carved
 * SVG bust on an inlay backdrop — no glossy card styling. */
export function LeaderPortrait(props:PortraitInput&{size?:number;compact?:boolean}){
 const v=portraitView(props),size=props.size??180;
 const hair=v.hairStyle==='cropped'||v.headwear==='top hat'||v.headwear==='bowler'||v.headwear==='peaked cap'?<path d="M30 40c0-14 10-22 20-22s20 8 20 22c-4-6-10-9-20-9s-16 3-20 9z" fill={v.hair}/>
  :v.hairStyle==='braided'?<g fill={v.hair}><path d="M28 44c0-16 10-26 22-26s22 10 22 26c-5-7-12-10-22-10s-17 3-22 10z"/><rect x="26" y="44" width="6" height="30" rx="3"/><rect x="68" y="44" width="6" height="30" rx="3"/></g>
  :v.hairStyle==='bound'?<g fill={v.hair}><path d="M29 42c0-15 10-24 21-24s21 9 21 24c-5-6-11-9-21-9s-16 3-21 9z"/><circle cx="50" cy="16" r="7"/></g>
  :<path d="M26 60c-2-26 8-42 24-42s26 16 24 42c-4-10-8-24-24-24S30 50 26 60z" fill={v.hair}/>;
 const head=v.headwear==='fur hood'?<path d="M22 58c-2-30 10-46 28-46s30 16 28 46c-6-14-14-26-28-26S28 44 22 58z" fill="#b98a5c" stroke="#6a4219"/>
  :v.headwear==='band'?<rect x="30" y="32" width="40" height="5" fill={v.trim}/>
  :v.headwear==='woven cap'?<path d="M30 34c2-12 10-17 20-17s18 5 20 17z" fill={v.trim} stroke="#6a4219"/>
  :v.headwear==='bronze circlet'?<rect x="30" y="31" width="40" height="4" fill="#c8884d" stroke="#6a4219"/>
  :v.headwear==='gold crown'?<path d="M31 33l-2-15 8 7 5-11 8 10 8-10 5 11 8-7-2 15z" fill="#e2b13c" stroke="#7a5412"/>
  :v.headwear==='feathered hat'?<g><path d="M66 24c4-14 14-18 20-16-4 3-4 12-14 19z" fill="#f3ead6"/><path d="M22 32c4-4 9-5 12-5 2-9 8-12 16-12s15 4 16 12c4 0 9 2 12 5-8 4-18 5-28 5s-20-1-28-5z" fill={v.trim} stroke="#3a2512"/></g>
  :v.headwear==='top hat'?<g fill="#1d1d24" stroke="#0e0e12"><rect x="34" y="3" width="32" height="28" rx="2"/><rect x="24" y="29" width="52" height="5" rx="2"/><rect x="34" y="23" width="32" height="6" fill={v.trim} stroke="none"/></g>
  :v.headwear==='bowler'?<g fill="#2a2622" stroke="#12100e"><path d="M32 31c0-15 8-20 18-20s18 5 18 20z"/><rect x="25" y="29" width="50" height="5" rx="2.5"/></g>
  :v.headwear==='peaked cap'?<g stroke="#17191c"><path d="M26 25c4-9 14-12 24-12s20 3 24 12l-6 5H32z" fill={v.garmentColor}/><path d="M32 30h36v4H32z" fill={v.trim}/><path d="M33 34c10-3 24-3 34 0l2 4c-12-3-26-3-38 0z" fill="#17191c"/><circle cx="50" cy="23" r="3" fill="#e2b13c"/></g>
  :v.headwear==='sun hood'?<g><path d="M24 58c-3-30 9-44 26-44s29 14 26 44c-4-16-10-28-26-28S28 42 24 58z" fill="#f4f0e4" stroke="#8a8676"/><path d="M33 39h34v7c-5 3-11 3-17 0-6 3-12 3-17 0z" fill="#e8a83a" opacity=".75"/></g>:null;
 const front=v.garment==='fur mantle'?<path d="M24 82c8-10 17-13 26-13s18 3 26 13l-6 8c-6-7-12-9-20-9s-14 2-20 9z" fill="#efe6d2" stroke="#6a4219"/>
  :v.garment==='doublet and ruff'?<g><path d="M50 78v22M44 84h12M44 91h12" stroke={v.trim} strokeWidth="2"/><path d="M33 68q4-5 8 0t8 0 8 0 8 0l-2 9q-4 4-8 0t-6 1-6-1-6 0z" fill="#fbf7ec" stroke="#b9ad92"/></g>
  :v.garment==='frock coat'||v.garment==='suit'?<g><path d="M40 70l10 26 10-26z" fill="#f6f2e8"/><path d="M40 70l-6 8 14 22h2zM60 70l6 8-14 22h-2z" fill={v.garmentColor} stroke="#14141a"/>{v.garment==='suit'?<path d="M48 74h4l2 16-4 6-4-6z" fill={v.trim}/>:<path d="M42 73l8 4 8-4v8l-8-3-8 3z" fill={v.trim}/>}</g>
  :v.garment==='uniform coat'?<g><path d="M42 69h16v7H42z" fill={v.trim}/><path d="M50 76v24" stroke="#17191c"/>{[82,89,96].map(y=><circle key={y} cx="46" cy={y} r="1.6" fill="#e2b13c"/>)}<path d="M62 84h12v3H62zM62 88h12v3H62z" fill="#e2b13c"/><path d="M62 88h5v3h-5zM69 84h5v3h-5z" fill="#b5392f"/></g>
  :v.garment==='open collar'?<g><path d="M41 70l9 14 9-14z" fill={v.skin}/><path d="M41 70l-5 6 8 9 6-1zM59 70l5 6-8 9-6-1z" fill="#f6f2e8" stroke="#8a8676"/></g>
  :v.garment==='light suit'?<g><path d="M40 70h20v6H40z" fill="#cfc9b8"/><path d="M50 76v24M30 86l12-6M70 86l-12-6" stroke={v.trim} strokeWidth="2.5" fill="none"/></g>
  :<path d="M38 72l12 10 12-10" fill="none" stroke={v.trim} strokeWidth="3"/>;
 return <figure data-hw-theme="h" className="h-tip" style={{maxWidth:Math.max(220,size)}} aria-label={`${v.name} of ${v.society}`}>
  <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Portrait of ${v.name}, wearing a ${v.garment}${v.headwear!=='none'?` and ${v.headwear}`:''}`}>
   <rect width="100" height="100" fill={v.backdrop}/>
   <path d="M14 100c2-20 16-30 36-30s34 10 36 30z" fill={v.garmentColor} stroke="#6a4219"/>
   <rect x="43" y="56" width="14" height="16" fill={v.skin}/>{front}
   {v.hairStyle==='loose'&&hair}
   <ellipse cx="50" cy="44" rx="17" ry="20" fill={v.skin} stroke="#6a4219" strokeWidth=".8"/>
   {v.hairStyle!=='loose'&&hair}{head}
   <circle cx="43" cy="44" r="1.6" fill="#2e1c0b"/><circle cx="57" cy="44" r="1.6" fill="#2e1c0b"/>
   <path d={v.stance==='friendly'?'M44 54q6 4 12 0':v.stance==='hostile'?'M44 56q6-4 12 0':'M44 55h12'} stroke="#4a2e12" strokeWidth="1.4" fill="none"/>
  </svg>
  {!props.compact&&<figcaption><strong>{v.name}</strong> · {v.society}<br/><span>{v.stanceText}</span><br/><span className="h-remedy">{v.goodsText}</span></figcaption>}
 </figure>;
}
