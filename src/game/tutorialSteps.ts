/** Tutorial content: the guided first hour, as data. ONE thing to do at a time, in words anybody knows; a hand points at the very button to press.
 * `stages` are the presses inside a step, the last one first: the first whose `when` is on the screen is what the card says and where the hand points.
 * The checks the steps name are pure functions in tutorial.ts (TUTORIAL_CHECKS). Saved progress is a step index.
 *
 * `highlight` is a list of CSS selectors for interface elements the card points at (pulsing outline). Selectors that match
 * nothing are ignored, so a hidden tray or a renamed button never breaks the tutorial. */
export type TutorialTarget='build'|'village'|'council'|'auto'|'work'|'map'|'recall'|'resources'|'time'|'home'|null;
export type TutorialCheckId='cameraMove'|'cameraTurn'|'select'|'gather'|'shelter'|'storage'|'field'|'seasonTurn'|'winter'|'hunt'|'hearth';
export type TutorialChapter='Camera'|'Gathering'|'Building'|'Fields'|'Storage'|'Seasons'|'Running the village'|'Neighbours';
/** `when`: a selector on the screen, or 'placing:<type>' while that is being placed, or 'rising:<type>' while it is being built. */
export type TutorialStage={when:string;text:string;point?:string};
export type TutorialStepData={
 id:string;chapter:TutorialChapter;title:string;
 /** one-line goal shown as a checklist item */
 goal:string;
 text:string;
 /** keys worth knowing for this step, shown as key caps */
 keys?:string[];
 /** legacy single highlight key (html[data-hw-tut]) */
 target?:TutorialTarget;
 highlight?:string[];
 stages?:TutorialStage[];
 /** pure completion check (tutorial.ts); absent = the player presses Next */
 check?:TutorialCheckId;
};
const DOCK=(label:string)=>`.hw-dock-btn[aria-label="${label}"]`,TILE=(label:string)=>`.hw-tile[aria-label="${label}"]`,TAB=(label:string)=>`.hw-tabs button[aria-label="${label}"]`;
/** Build this: press Build, press the tile, click the ground, wait. */
const raise=(type:string,name:string,tab='Village'):TutorialStage[]=>[
 {when:'placing:'+type,text:'Click flat ground near your people.'},
 {when:'rising:'+type,text:'They are building it. Give them a moment.'},
 {when:TILE(name),text:`Press ${name}.`,point:TILE(name)},
 {when:TAB(tab),text:`Press ${tab}.`,point:TAB(tab)},
 {when:DOCK('Build'),text:'Press Build.',point:DOCK('Build')},
];
export const TUTORIAL_STEP_DATA:TutorialStepData[]=[
 {id:'camera-move',chapter:'Camera',title:'Look around',goal:'Look around',text:'Press the arrow keys.',keys:['←','↑','↓','→'],check:'cameraMove'},
 {id:'camera-turn',chapter:'Camera',title:'Zoom in',goal:'Zoom',text:'Slide two fingers up, or turn the mouse wheel.',check:'cameraTurn'},
 {id:'select',chapter:'Gathering',title:'Pick a person',goal:'Pick a person',text:'Click one of your people.',check:'select'},
 {id:'gather',chapter:'Gathering',title:'Get food',goal:'Get food',text:'Click a person first.',stages:[{when:'.hw-job[aria-label="Food"]',text:'Press Food. They go and find some.',point:'.hw-job[aria-label="Food"]'}],check:'gather'},
 {id:'shelter',chapter:'Building',title:'Build a hut',goal:'Build a hut',text:'Press Build.',stages:raise('hut','Hut'),check:'shelter'},
 {id:'hearth',chapter:'Building',title:'Make a fire',goal:'Make a fire',text:'Press Build.',stages:raise('hearth','Cooking hearth'),check:'hearth'},
 {id:'storage',chapter:'Storage',title:'Build a storehouse',goal:'Build a storehouse',text:'Press Build.',stages:raise('warehouse','Storehouse'),check:'storage'},
 {id:'seasons',chapter:'Seasons',title:'Let time pass',goal:'Let time pass',text:'Press 4× to go faster. Space stops the clock.',highlight:['.hw-speed button[aria-label="Four times speed"]'],check:'seasonTurn'},
 {id:'winter',chapter:'Seasons',title:'Get ready for winter',goal:'Be ready for winter',text:'Little grows in winter. Keep people on food until then.',highlight:['.hw-supply'],check:'winter'},
 {id:'defence',chapter:'Running the village',title:'If raiders come',goal:'Know the bell',text:'Press the bell. Everybody fights, then goes back to work.',highlight:['.hw-rail button[aria-label="Defense horn"]']},
 {id:'done',chapter:'Running the village',title:'You are ready',goal:'Go on',text:'Look top right when something is wrong. Press it and it shows you.'},
];
