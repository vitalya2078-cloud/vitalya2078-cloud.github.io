/** VK Photo Saver — Supabase Edge Function with durable background jobs.
 * Browser requests: {method, params, access_token} or action create_job/job_status/job_cancel.
 * Cron worker requests: {action:"worker"} with x-vk-worker-secret header.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const VK_API = "https://api.vk.ru/method/";
const VK_VERSION = "5.199";
const ALLOWED_ORIGIN = "https://vitalya2078-cloud.github.io";
const ALLOWED_METHODS = new Set(["users.get","photos.getAlbums","photos.get","photos.copy","wall.get","wall.getById"]);
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "https://borubfgvjhntepnijxxo.supabase.co";
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";
const admin = SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY, {auth:{persistSession:false,autoRefreshToken:false}}) : null;

function response(data: unknown, status=200) {
  return new Response(JSON.stringify(data), {status,headers:{
    "content-type":"application/json; charset=utf-8","cache-control":"no-store",
    "access-control-allow-origin":ALLOWED_ORIGIN,"access-control-allow-methods":"POST, OPTIONS",
    "access-control-allow-headers":"content-type","vary":"Origin"
  }});
}
function errMsg(e: unknown) { return e instanceof Error ? e.message : String(e); }

async function vkCall(method:string, params:Record<string,unknown>, token:string) {
  const form=new URLSearchParams();
  for(const [k,v] of Object.entries(params)) if(v!==undefined&&v!==null&&v!=="") form.set(k,String(v));
  form.set("access_token",token); form.set("v",VK_VERSION);
  const upstream=await fetch(VK_API+encodeURIComponent(method),{
    method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form.toString(),
    signal:AbortSignal.timeout(25000)
  });
  const data=await upstream.json();
  if(data?.error) {
    const e=new Error(data.error.error_msg||"VK API error") as Error & {vkCode?:number};
    e.vkCode=Number(data.error.error_code)||0; throw e;
  }
  return data;
}
function isRetryable(e:unknown) {
  const code=(e as {vkCode?:number})?.vkCode;
  return code===6||code===9||code===10||code===29||!(e as {vkCode?:number})?.vkCode;
}
async function rpc(name:string,args:Record<string,unknown>) {
  if(!admin) throw new Error("Supabase service key is not available in Edge Function environment.");
  const {data,error}=await admin.rpc(name,args);
  if(error) throw error;
  return data;
}

async function runScanWorker() {
  const scan=await rpc("vk_photo_scan_claim",{});
  if(!scan) return null;
  try {
    let photos:any[]=[]; let nextOffset=Number(scan.offset)||0; let total=0; let done=false;
    if(scan.source_type==="album") {
      const data=await vkCall("photos.get",{owner_id:scan.owner_id,album_id:scan.album_id,count:1000,offset:nextOffset},scan.token);
      const r=data.response||{}; total=Number(r.count)||0; photos=r.items||[];
      nextOffset+=photos.length; done=photos.length===0||nextOffset>=Math.min(total,5000)||photos.length<1000;
    } else if(scan.source_type==="post") {
      const data=await vkCall("wall.getById",{posts:String(scan.owner_id)+"_"+String(scan.post_id)},scan.token);
      const post=(data.response||[])[0];
      for(const a of (post?.attachments||[])) if(a.type==="photo"&&a.photo) photos.push(a.photo);
      total=1; nextOffset=1; done=true;
    } else {
      const data=await vkCall("wall.get",{owner_id:scan.owner_id,count:100,offset:nextOffset,filter:"all"},scan.token);
      const r=data.response||{}; total=Number(r.count)||0; const posts=r.items||[];
      for(const post of posts) for(const a of (post.attachments||[])) if(a.type==="photo"&&a.photo) photos.push(a.photo);
      nextOffset+=posts.length; done=posts.length===0||nextOffset>=total||posts.length<100;
    }
    const clean=photos.map(p=>({owner_id:Number(p.owner_id??scan.owner_id),id:Number(p.id),access_key:p.access_key||null}))
      .filter(p=>Number.isSafeInteger(p.owner_id)&&Number.isSafeInteger(p.id)&&p.id>0);
    await rpc("vk_photo_scan_finish",{p_scan_id:scan.scan_id,p_next_offset:nextOffset,p_total_items:total,p_photos:clean,p_done:done,p_error:null});
    return {scan_id:scan.scan_id,processed:nextOffset,total,found:clean.length,done};
  } catch(e) {
    await rpc("vk_photo_scan_finish",{p_scan_id:scan.scan_id,p_next_offset:Number(scan.offset)||0,p_total_items:null,p_photos:[],p_done:true,p_error:errMsg(e)});
    return {scan_id:scan.scan_id,error:errMsg(e),done:true};
  }
}

async function runWorker(secret:string) {
  const allowed=await rpc("vk_photo_worker_auth",{p_secret:secret});
  if(allowed!==true) return response({error:"Worker authorization failed"},401);
  const scanResult=await runScanWorker();
  if(scanResult) return response({ok:true,scan:scanResult});
  await rpc("vk_photo_finalize_jobs",{});
  const jobs=(await rpc("vk_photo_worker_jobs",{})) as Array<{job_id:string;parallel:number}>;
  if(!Array.isArray(jobs)||!jobs.length) return response({ok:true,processed:0});
  const job=jobs[0];
  const rows=(await rpc("vk_photo_claim_items",{p_job_id:job.job_id,p_limit:job.parallel})) as Array<{
    item_id:number;source_owner_id:number;source_photo_id:number;access_key:string|null;vk_token:string
  }>;
  if(!Array.isArray(rows)||!rows.length) {
    await rpc("vk_photo_finalize_jobs",{});
    return response({ok:true,processed:0,job_id:job.job_id});
  }
  const results=await Promise.all(rows.map(async item=>{
    const params:Record<string,unknown>={owner_id:item.source_owner_id,photo_id:item.source_photo_id};
    if(item.access_key) params.access_key=item.access_key;
    try {
      const data=await vkCall("photos.copy",params,item.vk_token);
      const dest=Number(data?.response);
      if(!Number.isFinite(dest)||dest<=0) throw new Error("VK did not return a destination photo ID.");
      await rpc("vk_photo_finish_item",{p_item_id:item.item_id,p_success:true,p_destination_id:dest,p_error:null,p_retry:false});
      return {ok:true};
    } catch(e) {
      await rpc("vk_photo_finish_item",{p_item_id:item.item_id,p_success:false,p_destination_id:null,p_error:errMsg(e),p_retry:isRetryable(e)});
      return {ok:false};
    }
  }));
  await rpc("vk_photo_finalize_jobs",{});
  return response({ok:true,job_id:job.job_id,processed:results.length,copied:results.filter(x=>x.ok).length});
}

Deno.serve(async (request:Request)=>{
  if(request.method==="OPTIONS") return new Response(null,{status:204,headers:{
    "access-control-allow-origin":ALLOWED_ORIGIN,"access-control-allow-methods":"POST, OPTIONS",
    "access-control-allow-headers":"content-type","access-control-max-age":"600","vary":"Origin"
  }});
  if(request.method!=="POST") return response({error:"POST required"},405);
  let body:Record<string,unknown>;
  try {
    const raw=await request.text();
    if(raw.length>6_000_000) return response({error:"Request too large"},413);
    body=JSON.parse(raw);
  } catch { return response({error:"Invalid JSON"},400); }

  const action=String(body.action||"");
  if(action==="worker") {
    const secret=request.headers.get("x-vk-worker-secret")||"";
    if(!secret) return response({error:"Worker secret missing"},401);
    try { return await runWorker(secret); }
    catch(e) { return response({error:"Worker failed: "+errMsg(e)},500); }
  }

  const origin=request.headers.get("Origin")||"";
  if(origin!==ALLOWED_ORIGIN) return new Response("Origin not allowed",{status:403});

  try {
    if(action==="scan_create") {
      const token=String(body.access_token||"").trim();
      const data=await rpc("vk_photo_scan_create",{p_token:token,p_vk_user_id:Number(body.vk_user_id),p_owner_id:Number(body.owner_id),p_source_type:String(body.source_type),p_album_id:body.album_id?Number(body.album_id):null,p_post_id:body.post_id?Number(body.post_id):null});
      return response({scan:data});
    }
    if(action==="scan_status") {
      const data=await rpc("vk_photo_scan_status",{p_scan_id:String(body.scan_id),p_scan_key:String(body.scan_key)});
      return response({scan:data});
    }
    if(action==="scan_results") {
      const data=await rpc("vk_photo_scan_results",{p_scan_id:String(body.scan_id),p_scan_key:String(body.scan_key)});
      return response({photos:data});
    }
    if(action==="scan_cancel") {
      const data=await rpc("vk_photo_scan_cancel",{p_scan_id:String(body.scan_id),p_scan_key:String(body.scan_key)});
      return response({ok:data});
    }
    if(action==="create_job") {
      const token=String(body.access_token||"").trim();
      const userId=Number(body.vk_user_id);
      const parallel=Number(body.parallel)||3;
      const photos=body.photos;
      if(!Array.isArray(photos)) return response({error:"Photo list is invalid"},400);
      const clean=photos.map((p:any)=>({owner_id:Number(p.owner_id),id:Number(p.id),access_key:p.access_key?String(p.access_key):null}));
      if(clean.some(p=>!Number.isSafeInteger(p.owner_id)||!Number.isSafeInteger(p.id)||p.id<=0)) return response({error:"Photo list contains invalid IDs"},400);
      const data=await rpc("vk_photo_job_create",{p_token:token,p_vk_user_id:userId,p_parallel:parallel,p_photos:clean});
      return response({job:data});
    }
    if(action==="job_status") {
      const data=await rpc("vk_photo_job_status",{p_job_id:String(body.job_id),p_job_key:String(body.job_key)});
      return response({job:data});
    }
    if(action==="job_cancel") {
      const data=await rpc("vk_photo_job_cancel",{p_job_id:String(body.job_id),p_job_key:String(body.job_key)});
      return response(data);
    }
    const method=String(body.method||"");
    const token=String(body.access_token||"").trim();
    if(!ALLOWED_METHODS.has(method)) return response({error:"VK method is not allowed"},400);
    if(!token||token.length>4096) return response({error:"Access token is missing or invalid"},400);
    const params=body.params&&typeof body.params==="object"?body.params as Record<string,unknown>:{};
    const data=await vkCall(method,params,token);
    return response(data);
  } catch(e) {
    const vkCode=(e as {vkCode?:number})?.vkCode;
    if(vkCode) return response({error:{error_code:vkCode,error_msg:errMsg(e)}});
    return response({error:{error_msg:errMsg(e)}},500);
  }
});
