/** Tutorial content: the guided first hour, as data. Text, goals, chapters and highlight targets live here; the completion
 * checks they name are pure functions in tutorial.ts (TUTORIAL_CHECKS). Steps are kept in teaching order. Saved progress is a
 * step index, so add new steps at the end of a chapter rather than reordering finished ones where possible.
 *
 * `highlight` is a list of CSS selectors for interface elements the card points at (pulsing outline). Selectors that match
 * nothing are ignored, so a hidden tray or a renamed button never breaks the tutorial. */
export type TutorialTarget='build'|'village'|'council'|'auto'|'work'|'map'|'recall'|'resources'|'time'|'home'|null;
export type TutorialCheckId='cameraMove'|'cameraTurn'|'select'|'gather'|'shelter'|'storage'|'field'|'seasonTurn'|'winter'|'hunt';
export type TutorialChapter='Camera'|'Gathering'|'Building'|'Fields'|'Storage'|'Seasons'|'Running the village'|'Neighbours';
export type TutorialStepData={
 id:string;chapter:TutorialChapter;title:string;
 /** one-line goal shown as a checklist item */
 goal:string;
 text:string;
 /** keys worth knowing for this step, shown as key caps */
 keys?:string[];
 /** legacy single highlight key (html[data-hw-tut]) */
 target:TutorialTarget;
 highlight?:string[];
 /** pure completion check (tutorial.ts); absent = the player presses Next */
 check?:TutorialCheckId;
};
const DOCK=(label:string)=>`.hw-dock-btn[aria-label="${label}"]`;
export const TUTORIAL_STEP_DATA:TutorialStepData[]=[
 {id:'camera-move',chapter:'Camera',title:'Look around the valley',goal:'Move the view',target:'home',
  text:'Move the camera with W A S D or the arrow keys. Home (or F) brings the view back to your village whenever you get lost.',
  keys:['W','A','S','D','F'],highlight:[DOCK('Home')],check:'cameraMove'},
 {id:'camera-turn',chapter:'Camera',title:'Turn and zoom',goal:'Turn or zoom the view',target:null,
  text:'Q and E turn the view; the mouse wheel or trackpad zooms. Zoom in to watch people work, out to plan where things go.',
  keys:['Q','E','Wheel'],check:'cameraTurn'},
 {id:'stores',chapter:'Gathering',title:'Read your stores',goal:'Find food, logs and water in the top bar',target:'resources',
  text:'The top bar shows food ready to eat, logs, stone, water and people. A food or water cell turning red means days are running short. Click any cell for the full Stores page.',
  highlight:['.hw-supply']},
 {id:'select',chapter:'Gathering',title:'Select a villager',goal:'Select at least one villager',target:null,
  text:'Click a villager, or drag a box around several. Press C to select a gatherer. The command card at the bottom shows what they can do.',check:'select'},
 {id:'gather',chapter:'Gathering',title:'Gather food and wood',goal:'Send someone to gather',target:null,
  text:'Right-click berries, game or a tree to send the selection to work. Auto work can also do this for idle villagers. Food comes first: wild food runs out and spoils by winter, so keep people foraging, hunting or fishing, and watch the Food chip under First needs. Food and wood are what everything else costs.',check:'gather'},
 {id:'shelter',chapter:'Building',title:'Build a first shelter',goal:'Finish a hut or home',target:'build',
  text:'Open Build, pick a hut on the Village tab and place it on level ground near the hearth. Villagers raise it when wood is in store.',
  highlight:[DOCK('Build'),'.hw-tabs button[aria-label="Village"]','.hw-tile[aria-label="Hut"]','.hw-tile[aria-label="Timber home"]'],check:'shelter'},
 {id:'storage',chapter:'Storage',title:'Build storage',goal:'Finish a storehouse',target:'build',
  text:'A storehouse keeps food and goods out of the weather and raises how much you can hold. Place it beside your work area so carrying is short.',
  highlight:[DOCK('Build'),'.hw-tabs button[aria-label="Village"]','.hw-tile[aria-label="Storehouse"]'],check:'storage'},
 {id:'field',chapter:'Fields',title:'Plant a field',goal:'Mark out a field',target:'build',
  text:'A field needs a crop your people know. Gather the marked wild plants (grain, pulses or tubers) to bring home seed samples, then open Ages and press Test seeds in Knowledge (the Food ledger calls it Test grain cultivation; Auto work tries them by itself). Then open Build, the Food tab, and choose Plant field on open, flat ground near water. Sow in spring or early summer: the harvest in autumn is what carries the village through winter.',
  highlight:[DOCK('Build'),'.hw-tabs button[aria-label="Food"]','.hw-tile[aria-label="Plant field"]'],check:'field'},
 {id:'seasons',chapter:'Seasons',title:'Watch the seasons turn',goal:'See the season change',target:'time',
  text:'The clock shows the time of day, the season and the year. Spring is for sowing, summer for growing, autumn for harvest and storing. Speed buttons beside the clock make time pass faster; Space pauses.',
  keys:['Space'],highlight:['.hw-time','.hw-speed'],check:'seasonTurn'},
 {id:'winter',chapter:'Seasons',title:'Get through the first winter',goal:'Reach winter with food stored',target:'village',
  text:'Little grows in winter and wild food is gone. The Food chip says how many seconds your stores last and how far off spring is: fill the stores before the cold (harvest, hunt, fish, dry food in a storehouse), keep wood for warmth and make sure everyone has shelter.',
  highlight:[DOCK('Village'),'.hw-supply'],check:'winter'},
 {id:'auto',chapter:'Running the village',title:'Auto work and priorities',goal:'Find the Auto work switch',target:'auto',
  text:'Auto work lets idle villagers follow village priorities. Direct orders and paid work stay protected. Turn it on or off in the left rail.'},
 {id:'workload',chapter:'Running the village',title:'Read the Work panel',goal:'Open the Workload panel',target:'work',
  text:'The Workload button shows work planned against what residents can do. Over 100% means a backlog: build more, assign more hands or drop low-value jobs.'},
 {id:'hunting',chapter:'Running the village',title:'Hunting',goal:'Send an adult hunting',target:null,
  text:'Select an adult and click an animal to hunt it (right-click works too). Meat and hides help through winter, but large game fights back, so send two or more.',check:'hunt'},
 {id:'defence',chapter:'Running the village',title:'Defence and raids',goal:'Find the Defense horn and Recall',target:'recall',
  text:'Raiders sometimes come for food. The Defense horn calls nearby adults to arms and Recall brings everyone home. Watchtowers, walls and a trained squad turn raids away.'},
 {id:'trade',chapter:'Neighbours',title:'Meeting and trading',goal:'Know how to meet a neighbour',target:'council',
  text:'When your people meet strangers, their leader speaks to you face to face: greet them, trade, ask for peace or part ways. Keep enough for your own winter.'},
 {id:'neighbours',chapter:'Neighbours',title:'The Neighbours card',goal:'Open Council, Neighbours',target:'council',
  text:'Council > Neighbours shows who you have met and their mood toward you. Meet their leader from there to talk, trade or make peace. That is the end of the tutorial; resume it from the Menu any time.'},
];
