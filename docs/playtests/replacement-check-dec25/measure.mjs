export async function measure(page,which,speed){
 const result=await page.evaluate(async speed=>{
 const e=window.__engine,g=e.game,v=e.view;
 const wait=ms=>new Promise(done=>setTimeout(done,ms));
 const camera=()=>[v.look.x,v.look.y,v.look.z,v.dist,v.yaw,v.pitch].map(x=>+x.toFixed(2));
 const start=camera();e.setSpeed(speed);await wait(15000);
 const time=g.state.time,a=camera(),gaps=[],t=performance.now();let last;
 e.profile.reset();
 await new Promise(done=>requestAnimationFrame(function tick(now){if(last)gaps.push(now-last);last=now;now-t<10000?requestAnimationFrame(tick):done()}));
 const elapsed=(performance.now()-t)/1000,report=e.profile.report(),r=v.renderReport(),gl=v.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 gaps.sort((a,b)=>a-b);
 const pct=p=>gaps[Math.ceil(gaps.length*p)-1];
 const data={scheduling:report.scheduling,speed,setting:g.state.speed,elapsed,actualSpeed:(g.state.time-time)/elapsed,errors:g.simulationErrors.length,paused:g.state.paused,worker:!!e.workerHost,steady:JSON.stringify(start)===JSON.stringify(a)&&JSON.stringify(a)===JSON.stringify(camera()),fps:gaps.length/elapsed,drawn:report.drawn?.fps,median:pct(.5),p95:pct(.95),calls:r.calls,triangles:r.triangles,ratio:r.pixelRatio,scale:r.renderScale,canvas:[e.canvas.width,e.canvas.height],gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',stages:report.stages,pacer:e.pacer?{step:e.pacer.stepMs,rest:e.pacer.restMs}:null};
 e.setPaused(true);return data;
 },speed);
 console.log(JSON.stringify({which,...result}));
 if(result.paused||result.errors||result.setting!==speed||result.actualSpeed<=0)throw Error('invalid measurement');
}
