// Local-only bounded diagnostic data. Keeps no personal data, saves or screenshots.
let reports:unknown[]=[];
export default async function liveReport(event:{url:URL;req:Request},next:()=>unknown|Promise<unknown>):Promise<unknown>{
 if(event.url.pathname!=='/__hearthwild_live_report')return next();
 if(!['127.0.0.1','localhost'].includes(event.url.hostname))return new Response('Local only',{status:404});
 const host=event.req.headers.get('host')??'';
 if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host))return new Response('Local only',{status:404});
 if(event.req.method==='POST'){
  if(!event.req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415});
  const origin=event.req.headers.get('origin');if(origin&&new URL(origin).host!==host)return new Response(null,{status:403});
  const raw=await event.req.text();if(raw.length>25000)return new Response(null,{status:413});
  try{reports.push({at:Date.now(),report:JSON.parse(raw)});if(reports.length>40)reports=reports.slice(-40);}catch{return new Response(null,{status:400});}
  return new Response(null,{status:204});
 }
 if(event.req.method==='GET')return Response.json(reports,{headers:{'cache-control':'no-store'}});
 return new Response(null,{status:405});
}
