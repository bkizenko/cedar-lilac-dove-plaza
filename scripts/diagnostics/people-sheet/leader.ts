/** Leaders face to face, as the meeting screen shows them. */
import {LeaderStage,lookOfSkin} from '../../../src/ui/relations/leaderStage';
import {presetSkin} from '../../../src/scene/civSkin';
const W=window as unknown as Record<string,unknown>,out=document.createElement('canvas');document.body.append(out);
W.sheet=(cells:{civ:string;era:number;id:number;moves?:string[];b?:Record<string,number>}[],cols:number,w:number,h:number)=>{out.width=cols*w;out.height=Math.ceil(cells.length/cols)*h;const x=out.getContext('2d')!;cells.forEach((c,i)=>{const cv=document.createElement('canvas'),s=new LeaderStage(cv);s.resize(w,h);const skin=presetSkin(c.civ as never);s.wear({skin,look:lookOfSkin(skin),era:c.era,id:c.id,gear:{},teamColor:'#3f6fb5',worldSeed:7});s.stand({stand:0,turn:0,lean:0,chin:0,open:0,weapon:0,unrest:0,sky:'day',...c.b} as never);if(c.moves)s.react(c.moves as never);for(let k=0;k<9;k++)s.step(.1);s.draw();x.drawImage(cv,(i%cols)*w,(i/cols|0)*h,w,h);s.dispose();});};
W.counts=()=>[];W.ready=true;
