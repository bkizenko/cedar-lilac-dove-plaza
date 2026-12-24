// Build the local visual notebook from the retained project archive. No runtime downloads.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {rolldown} from 'rolldown';
import assert from 'node:assert/strict';
const file=path=>read('docs/'+path),art='art-reference/',mods=art+'archive/3d-prototypes/';
const h=file(art+'prototypes/option-h/option-h-model-proof.html').toString();
const study=h.split('<script type="importmap">')[0];
const code=h.split('<script type="module">')[1].split('</script>')[0].replaceAll('https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js','three').replaceAll('https://cdn.jsdelivr.net/npm/three@0.185.1/examples/jsm/','three/addons/');
const models=['ring-observatory','crescent-harbor','cascade-gardens'];
const glbs=models.map(k=>{
 const b=file(mods+k+'.glb');assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.byteLength);
 return b.toString('base64');
});
const viewer=`
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
function openStudy(){${code.replace(/^import .*$/gm,'')}}
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const studyId=Number(document.body.dataset.study);
try{
if(studyId===0){
 openStudy();
 window.addEventListener('pagehide',()=>{
  const renderer=window.__hProof?.renderer;
  if(renderer){renderer.dispose();renderer.forceContextLoss();}
 },{once:true});
}else{
 const stage=document.querySelector('main');
 stage.innerHTML='<div class="viewer"><canvas aria-label="Architectural model"></canvas><div><button id="l">Turn left</button><button id="r">Turn right</button><button id="near">Closer</button><button id="far">Farther</button></div></div>';
 const canvas=stage.querySelector('canvas'), scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(35,1,.1,1500);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power',alpha:true});
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
 const light=new THREE.DirectionalLight(0xffdfa0,2.6);light.position.set(-12,19,9);scene.add(light,new THREE.HemisphereLight(0xfff8e8,0x82664b,2));
 const orbit=new OrbitControls(camera,canvas);
 const draw=()=>renderer.render(scene,camera);
 orbit.addEventListener('change',draw);
 const size=()=>{let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw()};
 new ResizeObserver(size).observe(canvas);size();
 window.addEventListener('pagehide',()=>{orbit.dispose();renderer.dispose();renderer.forceContextLoss()},{once:true});
 const models=${JSON.stringify(glbs)};
 const buffer=Uint8Array.from(atob(models[studyId-1]),c=>c.charCodeAt(0)).buffer;
 new GLTFLoader().parse(buffer,'',({scene:model})=>{
  const bounds=new THREE.Box3().setFromObject(model),r=bounds.getBoundingSphere(new THREE.Sphere()).radius;
  model.position.sub(bounds.getCenter(new THREE.Vector3()));scene.add(model);
  camera.position.set(1,.84,1.42).setLength(r*3.7/Math.min(1,camera.aspect));
  orbit.minDistance=.35*r;orbit.maxDistance=12*r;orbit.update();draw();
  for(const [id,amount] of Object.entries({l:-.32,r:.32,near:.8,far:1.25}))document.getElementById(id).onclick=()=>{
    const delta=camera.position.clone().sub(orbit.target);
    if(id==='l'||id==='r')delta.applyAxisAngle(new THREE.Vector3(0,1,0),amount);else delta.multiplyScalar(amount);
    camera.position.copy(orbit.target).add(delta);orbit.update();draw()
  };
 },()=>stage.textContent='The model could not load. Choose a still image to resume.');
}
}catch{
 document.querySelector('main').textContent='3D studies require WebGL. The screenshots and design sheets are still available.';
}
`;
const b=await rolldown({input:'art-entry',plugins:[{name:'art-entry',resolveId(id){if(id==='art-entry')return process.cwd()+'/hearth-art-entry.js'},load(id){if(id.endsWith('/hearth-art-entry.js'))return viewer}}]});
const result=await b.generate({format:'iife',minify:true,codeSplitting:false});await b.close();
const chunk=result.output.filter(x=>x.type==='chunk');assert.equal(chunk.length,1);
new Function(chunk[0].code);
// The initial photograph comes from the High preset comparison recorded in DETAIL_AUDIT.md.
// All other references are embedded as inert data. Changing views discards the prior iframe,
// including its WebGL context, resize handlers and any waterwheel animation loop.
const sheets=[
 ['Riverside village','renders/detail-audit/village-default-after-high.png','Earlier gameplay · High detail','Follow the roofs from the riverbank to the upper slope. The long shadows pick out the drop to the water.'],
 ['At the door','renders/detail-audit/village-close-after-high.png','Earlier gameplay · Close view','The same settlement at walking distance. Look for the shutters, raised doorways and the field edged with stones.'],
 ['Watermill','renders/buildings/live-watermill-after.png','Earlier gameplay · Mill detail','The raised water channel, exposed wheel and braced walls give the mill its working silhouette.'],
 ['A new dawn','playtests/first-fire/title.jpg','First Fire playtest','The opening screen with its illustrated valley.'],
 ['Three starts','playtests/first-fire/setup.jpg','First Fire playtest','The three starting landscapes in the new game setup.'],
 ['Pine Strait','playtests/first-fire/coast.jpg','First Fire playtest','The coastal settlement in the opening minutes.'],
 ['Household crafts','playtests/first-fire/craft.jpg','First Fire playtest','The village workbench shows each stage of making a vessel.'],
 ['The fishing ground','playtests/first-fire/journal.jpg','First Fire playtest','A scout’s discovery, recorded in the journal.'],
 ['World styles D–I',art+'style-options-D-I.png','Archived concepts · Illustration','E and G are the current landscape references. H records an earlier building study.'],
 ['Six civic wonders',art+'approved-wonder-concepts.png','Archived concepts · Illustration','Six approved architectural directions, from the Ring Observatory to the Mill Market.'],
 ['Ten building traditions','renders/skins/approved-ten.png','Archived model renders','The original cultures side by side. Compare wall construction, roof lines and entrances.'],
 ['Hanrei landmarks','renders/wonders/wonders-finished-hanrei.png','Archived model renders','One building tradition applied to twenty-six landmarks.'],
 ['Three silhouettes',mods+'wonder-blockouts-preview.png','Early massing studies · Still image','The first three exported models, shown together for scale.']
];
const studies=['Option H · river town','Ring Observatory','Crescent Harbor','Cascade Gardens'];
const license=read('node_modules/three/LICENSE','utf8');
const css=`
:root{color-scheme:dark;--gold:#edc586;--paper:#fff1d7;--line:#c6b38c42;--background:#192925;--foreground:#fff1d7;--muted:#182723}
*{box-sizing:border-box}
body{margin:0;background:#13231f;color:var(--paper);font:16px/1.48 system-ui,sans-serif}
header,footer,.gallery{margin:auto;width:min(94%,1460px)}
header{display:flex;align-items:center;justify-content:space-between;padding:24px 0 18px;border-bottom:1px solid var(--line)}
.wordmark{font:27px Georgia,serif;color:var(--gold);letter-spacing:.04em}
small,summary{font-weight:650;letter-spacing:.12em;font-size:12px;color:var(--gold);text-transform:uppercase}
h1{font:normal clamp(30px,4vw,55px)/1.08 Georgia,serif;margin:6px 0 14px}
p{margin:10px 0;color:#d3dcce;max-width:80ch}
.gallery{display:grid;grid-template-columns:minmax(0,1fr) 255px;gap:clamp(20px,3vw,44px);padding-block:22px}
section{min-width:0}
nav{border-top:1px solid var(--line)}
summary,button,input,select{cursor:pointer;min-height:44px}
summary{padding:14px 2px 10px;line-height:1.5}
summary:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #ffebbc;outline-offset:2px}
details{border-bottom:1px solid var(--line);padding-bottom:4px}
details[open]{padding-bottom:13px}
details p{font-size:14px;margin:0 0 10px}
button,input,select{font:inherit;color:inherit;background:#244238;border:1px solid #849584;padding:8px 12px;border-radius:5px}
button:hover{background:#335044}
nav button{display:block;border:none;width:100%;text-align:left;background:none;padding:9px 14px;margin:2px 0}
button[aria-pressed=true]{background:#efcd93;color:#2d261c;font-weight:630}
img,iframe,canvas{display:block;width:100%;border:0;border-radius:6px}
img{object-fit:contain;max-height:calc(100dvh - 232px);min-height:180px;background:#101c1a}
iframe{height:670px}
.viewer canvas{height:clamp(290px,60vw,585px);background:radial-gradient(ellipse at 45% 35%,#fff0cc,#ac9070)}
.viz-controls,.viewer>div{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
.viz-controls label{max-width:100%}
.viewer>div{margin-top:10px}
input,select{margin-left:6px;max-width:100%}
input[type=checkbox]{vertical-align:middle}
footer{border-top:1px solid var(--line)}
footer summary{letter-spacing:.03em;color:#bbc6b5;text-transform:none}
pre{white-space:pre-wrap;font-size:12px}
@media(max-width:780px){
 header{padding:14px 0}
 .gallery{display:block;padding-block:16px}
 nav{margin-top:18px}
 nav button{display:inline-block;width:auto}
 img{min-height:0}
 .wordmark{font-size:23px}
}
`;
const data=sheets.map(([name,p,kind,caption])=>[name,'data:image/'+(p.endsWith('jpg')?'jpeg':'png')+';base64,'+file(p).toString('base64'),kind,caption]);
const button=(name,key,i)=>'<button type="button" data-'+key+'="'+i+'" aria-pressed="false">'+name+'</button>';
const plates=(from,to)=>sheets.slice(from,to).map(([name],i)=>button(name,'plate',i+from)).join('');
const controls=`
<nav aria-label="Views">
 <details open><summary>In-game architecture</summary>${plates(0,3)}</details>
 <details><summary>First Fire playtest</summary>${plates(3,8)}</details>
 <details><summary>Archived designs</summary>${plates(8,12)}</details>
 <details><summary>Early massing studies</summary>
  <p>Explore the shapes and scale of unfinished models. Select a 3D view to start WebGL.</p>
  ${plates(12,13)}${studies.map((n,i)=>button(n+' · 3D','model',i)).join('')}
 </details>
</nav>`;
// Defer even parsing the bundled viewer until a player explicitly opens a study.
// A separate document gives the unmodified Option H controls their own canvas and IDs.
const page=`
const surface=document.getElementById('surface');
const plates=JSON.parse(document.getElementById('pictures').textContent);
const buttons=[...document.querySelectorAll('nav button')];
const studyNames=${JSON.stringify(studies)};
let active;
function show(button){
 if(active===button)return;
 active=button;
 for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
 const model=button.hasAttribute('data-model');
 const i=Number(model?button.dataset.model:button.dataset.plate);
 const label=model?studyNames[i]:plates[i][0];
 document.querySelector('h1').textContent=label;
 document.getElementById('kind').textContent=model?'Early massing studies · Interactive 3D':plates[i][2];
 document.getElementById('caption').textContent=model?'Drag to turn the model or scroll to zoom. Choose a still image to close the 3D view.':plates[i][3];
 if(model){
  const frame=document.createElement('iframe');
  frame.title=label+' · Interactive 3D';
  frame.onload=()=>{
   const child=frame.contentDocument;
   if(!child||!child.body)return;
   const size=()=>{if(frame.isConnected)frame.style.height=Math.ceil(child.body.getBoundingClientRect().height+8)+'px'};
   new frame.contentWindow.ResizeObserver(size).observe(child.body);size();
  };
  const styles=document.querySelector('style').textContent;
  const study=i===0?document.getElementById('study').innerHTML:'';
  const viewer=document.getElementById('viewer').textContent;
  frame.srcdoc='<!doctype html><html lang="en"><meta charset="utf-8"><style>'+styles+'</style><body data-study="'+i+'"><main>'+study+'</main><script>'+viewer+'<'+ '/script></body></html>';
  surface.replaceChildren(frame);
 }else{
  const image=new Image();image.alt=label+'. '+plates[i][3];image.src=plates[i][1];
  surface.replaceChildren(image);
 }
}
for(const button of buttons)button.onclick=()=>show(button);
show(buttons[0]);
`;
new Function(page);
const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hearthwild · The model room</title><style>${css}</style></head>
<body>
<header><span class="wordmark">Hearthwild</span><small>The model room</small></header>
<main class="gallery"><section><div aria-live="polite" aria-atomic="true"><small id="kind"></small><h1></h1></div>
<div id="surface"></div><p id="caption"></p></section>${controls}</main>
<footer><details><summary>Hearthwild studies · Three.js license</summary><pre>${license}</pre></details></footer>
<template id="study">${study}</template>
<script type="application/json" id="pictures">${JSON.stringify(data)}</script>
<script type="text/plain" id="viewer">${chunk[0].code.replaceAll('</script','<\\/script')}</script>
<script>${page}</script></body></html>`;
assert.equal(html.match(/<\/script>/gi)?.length,3);
assert(!html.includes('cdn.jsdelivr.net'));
write('docs/Hearthwild-Model-Room.html',html);
console.log('Local gallery',Buffer.byteLength(html),'bytes,',glbs.length,'GLBs,',sheets.length,'reference plates');
