import {AwayWorld,type FromWorld,type ToWorld} from './worldAway';
const scope=globalThis as unknown as {onmessage:((event:MessageEvent<ToWorld>)=>void)|null;postMessage:(message:FromWorld,transfer?:Transferable[])=>void};
// Between two steps the messages that wait are read: a message to oneself goes to the end of the line.
const turn=new MessageChannel();let next:(()=>void)|null=null;turn.port1.onmessage=()=>{const run=next;next=null;run?.();};
const world=new AwayWorld({post:(m,transfer)=>scope.postMessage(m,transfer??[])},run=>{next=run;turn.port2.postMessage(0);},undefined,(f,ms)=>{setTimeout(f,ms);});
scope.onmessage=event=>world.receive(event.data);
