/** VK Photo Saver — Supabase Edge Function with durable background jobs.
 * Browser requests: {method, params, access_token} or action create_job/job_status/job_cancel.
 * Cron worker requests: {action:"worker"} with x-vk-worker-secret header.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const VK_API = "https://api.vk.ru/method/";
const VK_VERSION = "5.199";
const ALLOWED_ORIGIN = "https://vitalya2078-cloud.github.io";
const ALLOWED_METHODS = new Set(["users.get","groups.getById","groups.get","groups.getMembers","account.getAppPermissions","photos.getAlbums","photos.get","photos.getById","photos.getWallUploadServer","photos.saveWallPhoto","photos.copy","wall.get","wall.getById","wall.post"]);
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
  const raw=await upstream.text();
  const data=JSON.parse(raw);
  if(data?.error) {
    const code=Number(data.error.error_code)||0;
    const message=String(data.error.error_msg||"VK API error");
    const e=new Error("VK "+method+" ("+code+"): "+message) as Error & {vkCode?:number;captchaSid?:string;captchaImg?:string;captchaRedirectUri?:string;captchaRemixstlid?:string};
    e.vkCode=code;
    e.captchaSid=String(data.error.captcha_sid||"");
    e.captchaImg=String(data.error.captcha_img||"");
    e.captchaRedirectUri=String(data.error.redirect_uri||"");
    const remixMatch=raw.match(/"remixstlid"\s*:\s*"?([0-9]+)"?/);
    e.captchaRemixstlid=remixMatch?.[1]||String(data.error.remixstlid??"");
    throw e;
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
    if(scan.source_type==="album" || scan.source_type==="saved") {
      const albumId=scan.source_type==="saved"?"saved":scan.album_id;
      // Smaller batches keep slow VK album responses from consuming the full request timeout.
      const data=await vkCall("photos.get",{owner_id:scan.owner_id,album_id:albumId,count:200,offset:nextOffset},scan.token);
      const r=data.response||{}; total=Number(r.count)||0; photos=r.items||[];
      nextOffset+=photos.length; if(photos.length===0&&nextOffset<total) throw new Error("VK returned an empty "+(scan.source_type==="saved"?"saved photos":"album")+" page before the reported end (offset "+nextOffset+" of "+total+")."); done=nextOffset>=total;
    } else if(scan.source_type==="post") {
      const data=await vkCall("wall.getById",{posts:String(scan.owner_id)+"_"+String(scan.post_id)},scan.token);
      const post=(data.response||[])[0];
      for(const a of (post?.attachments||[])) if(a.type==="photo"&&a.photo) photos.push(a.photo);
      total=1; nextOffset=1; done=true;
    } else {
      const data=await vkCall("wall.get",{owner_id:scan.owner_id,count:Math.min(100,Math.max(1,(Number(scan.max_items)||100)-nextOffset)),offset:nextOffset,filter:"all"},scan.token);
      const r=data.response||{}; const wallTotal=Number(r.count)||0; const limit=Number(scan.max_items)||wallTotal; total=Math.min(wallTotal,limit); const posts=r.items||[];
      for(const post of posts) for(const a of (post.attachments||[])) if(a.type==="photo"&&a.photo) photos.push(a.photo);
      nextOffset+=posts.length; if(posts.length===0&&nextOffset<total) throw new Error("VK returned an empty wall page before the selected scan limit (offset "+nextOffset+" of "+total+")."); done=nextOffset>=total;
    }
    const clean=photos.map(p=>({owner_id:Number(p.owner_id??scan.owner_id),id:Number(p.id),access_key:p.access_key||null}))
      .filter(p=>Number.isSafeInteger(p.owner_id)&&Number.isSafeInteger(p.id)&&p.id>0);
    await rpc("vk_photo_scan_finish",{p_scan_id:scan.scan_id,p_next_offset:nextOffset,p_total_items:total,p_photos:clean,p_done:done,p_error:null});
    return {scan_id:scan.scan_id,processed:nextOffset,total,found:clean.length,done};
  } catch(e) {
    const message=errMsg(e);
    // Retry transient VK throttling and network timeouts from the exact same offset.
    // The database limits consecutive retries and preserves already stored photo rows.
    if(isRetryable(e) && Number(scan.retry_count||0)<4) {
      await rpc("vk_photo_scan_finish",{p_scan_id:scan.scan_id,p_next_offset:Number(scan.offset)||0,p_total_items:null,p_photos:[],p_done:false,p_error:null});
      return {scan_id:scan.scan_id,retry:true,error:message,done:false};
    }
    await rpc("vk_photo_scan_finish",{p_scan_id:scan.scan_id,p_next_offset:Number(scan.offset)||0,p_total_items:null,p_photos:[],p_done:true,p_error:message});
    return {scan_id:scan.scan_id,error:message,done:true};
  }
}


async function uploadPhotoToCommunity(item:any, groupId:number, token:string) {
  const ref=String(item.owner_id)+"_"+String(item.photo_id)+(item.access_key?"_"+String(item.access_key):"");
  const photoData=await vkCall("photos.getById",{photos:ref},token);
  const photo=(photoData.response||[])[0];
  if(!photo) throw new Error("VK did not return source photo "+ref);
  const sizes=Array.isArray(photo.sizes)?photo.sizes:[];
  const best=sizes.slice().sort((a:any,b:any)=>(Number(b.width)||0)*(Number(b.height)||0)-(Number(a.width)||0)*(Number(a.height)||0))[0];
  const imageUrl=best?.url||photo.photo_2560||photo.photo_1280||photo.photo_807||photo.photo_604||photo.photo_130||photo.photo_75;
  if(!imageUrl) throw new Error("VK did not provide a downloadable image URL for "+ref);
  const imageResponse=await fetch(imageUrl,{signal:AbortSignal.timeout(30000)});
  if(!imageResponse.ok) throw new Error("Could not download source photo (HTTP "+imageResponse.status+")");
  const bytes=await imageResponse.arrayBuffer();
  if(bytes.byteLength<1||bytes.byteLength>20*1024*1024) throw new Error("Source photo size is empty or exceeds 20 MB");
  const contentType=(imageResponse.headers.get("content-type")||"image/jpeg").split(";")[0].trim().toLowerCase();
  const ext=contentType==="image/png"?"png":contentType==="image/webp"?"webp":contentType==="image/gif"?"gif":"jpg";
  const uploadServer=await vkCall("photos.getWallUploadServer",{group_id:groupId},token);
  const uploadUrl=uploadServer?.response?.upload_url;
  if(!uploadUrl) throw new Error("VK did not return a wall upload URL");

  const isVkUploadHost=(host:string)=>host==="vk.com"||host.endsWith(".vk.com")||host==="vk.ru"||host.endsWith(".vk.ru")||host==="userapi.com"||host.endsWith(".userapi.com");
  let currentUrl:URL;
  try { currentUrl=new URL(uploadUrl); } catch { throw new Error("VK returned an invalid wall upload URL"); }
  if(currentUrl.protocol!=="https:"||!isVkUploadHost(currentUrl.hostname.toLowerCase())) throw new Error("VK returned an unsupported upload host ("+currentUrl.hostname+")");

  const form=new FormData();
  form.append("photo",new Blob([bytes],{type:contentType}),"vk-photo."+ext);
  let uploaded:Response|null=null;
  for(let hop=0;hop<6;hop++) {
    uploaded=await fetch(currentUrl.href,{method:"POST",body:form,redirect:"manual",signal:AbortSignal.timeout(45000)});
    if([301,302,303,307,308].includes(uploaded.status)) {
      const location=uploaded.headers.get("location");
      if(!location) throw new Error("VK upload redirect did not include a destination");
      let next:URL;
      try { next=new URL(location,currentUrl); } catch { throw new Error("VK returned an invalid upload redirect"); }
      if(next.protocol!=="https:"||!isVkUploadHost(next.hostname.toLowerCase())) throw new Error("VK upload redirected to an unsupported host ("+next.hostname+")");
      await uploaded.body?.cancel();
      currentUrl=next;
      continue;
    }
    break;
  }
  if(!uploaded) throw new Error("VK upload server did not respond");
  if([301,302,303,307,308].includes(uploaded.status)) throw new Error("VK upload exceeded the redirect limit");
  const uploadText=await uploaded.text();
  if(!uploaded.ok) throw new Error("VK photo upload failed (HTTP "+uploaded.status+" at "+currentUrl.hostname+"): "+uploadText.slice(0,180).replace(/\\s+/g," "));
  let uploadResult:any;
  try { uploadResult=JSON.parse(uploadText); } catch { throw new Error("VK upload server returned invalid JSON at "+currentUrl.hostname+": "+uploadText.slice(0,160).replace(/\\s+/g," ")); }
  if(uploadResult?.error) throw new Error(String(uploadResult.error));
  if(!uploadResult?.photo||!uploadResult?.server||!uploadResult?.hash) throw new Error("VK upload response is incomplete");
  const saved=await vkCall("photos.saveWallPhoto",{group_id:groupId,server:uploadResult.server,photo:uploadResult.photo,hash:uploadResult.hash},token);
  const savedPhoto=(saved.response||[])[0];
  if(!savedPhoto?.owner_id||!savedPhoto?.id) throw new Error("VK did not save the uploaded wall photo");
  return "photo"+savedPhoto.owner_id+"_"+savedPhoto.id;
}

async function runPublishWorker() {
  const job=await rpc("vk_photo_publish_claim",{});
  if(!job) return null;
  const itemIds=Array.isArray(job.item_ids)?job.item_ids.map((x:any)=>Number(x)):[];
  const items=Array.isArray(job.photos)?job.photos:[];
  try {
    const attachments:string[]=[];
    for(const item of items) attachments.push(await uploadPhotoToCommunity(item,Number(job.group_id),String(job.token)));
    const params:Record<string,unknown>={owner_id:-Number(job.group_id),from_group:1,attachments:attachments.join(","),primary_attachments_mode:"grid",guid:String(job.post_guid)};
    if(String(job.message||"").trim()) params.message=String(job.message).slice(0,5000);
    const posted=await vkCall("wall.post",params,String(job.token));
    const postId=Number(posted?.response?.post_id??posted?.response);
    if(!Number.isSafeInteger(postId)||postId<=0) throw new Error("VK did not return a valid post ID");
    await rpc("vk_photo_publish_finish",{p_job_id:job.job_id,p_item_ids:itemIds,p_success:true,p_post_id:postId,p_error:null,p_retry:false});
    return {job_id:job.job_id,posted:true,post_id:postId,photos:items.length};
  } catch(e) {
    const attempts=items.map((x:any)=>Number(x.attempts)||0);
    const retry=isRetryable(e)&&attempts.every((n:number)=>n<4);
    await rpc("vk_photo_publish_finish",{p_job_id:job.job_id,p_item_ids:itemIds,p_success:false,p_post_id:null,p_error:errMsg(e),p_retry:retry});
    return {job_id:job.job_id,posted:false,retry,error:errMsg(e)};
  }
}

async function runWorker(secret:string) {
  const allowed=await rpc("vk_photo_worker_auth",{p_secret:secret});
  if(allowed!==true) return response({error:"Worker authorization failed"},401);
  const scanResult=await runScanWorker();
  if(scanResult) return response({ok:true,scan:scanResult});
  const publishResult=await runPublishWorker();
  if(publishResult) return response({ok:true,publish:publishResult});
  await rpc("vk_photo_finalize_jobs",{});
  const jobs=(await rpc("vk_photo_worker_jobs",{})) as Array<{job_id:string;parallel:number}>;
  if(!Array.isArray(jobs)||!jobs.length) return response({ok:true,processed:0});
  const job=jobs[0];
  const rows=(await rpc("vk_photo_claim_items",{p_job_id:job.job_id,p_limit:job.parallel})) as Array<{
    item_id:number;source_owner_id:number;source_photo_id:number;access_key:string|null;vk_token:string;captcha_sid:string|null;captcha_key:string|null
  }>;
  if(!Array.isArray(rows)||!rows.length) {
    await rpc("vk_photo_finalize_jobs",{});
    return response({ok:true,processed:0,job_id:job.job_id});
  }
  const results=await Promise.all(rows.map(async item=>{
    const params:Record<string,unknown>={owner_id:item.source_owner_id,photo_id:item.source_photo_id};
    if(item.access_key) params.access_key=item.access_key;
    if(item.captcha_sid) params.captcha_sid=item.captcha_sid;
    if(item.captcha_key) params.captcha_key=item.captcha_key;
    try {
      const captchaGrant=await rpc("vk_photo_claim_captcha_token",{p_item_id:item.item_id}) as {success_token?:string;remixstlid?:string}|null;
      if(captchaGrant?.success_token) {
        params.success_token=String(captchaGrant.success_token);
        if(captchaGrant.remixstlid) params.remixstlid=String(captchaGrant.remixstlid);
      }
      // Night mode uses parallel=1; keep a five-second gap between copy attempts.
      if(Number(job.parallel)===1) await new Promise(resolve=>setTimeout(resolve,5000));
      const data=await vkCall("photos.copy",params,item.vk_token);
      const dest=Number(data?.response);
      if(!Number.isFinite(dest)||dest<=0) throw new Error("VK did not return a destination photo ID.");
      await rpc("vk_photo_finish_item",{p_item_id:item.item_id,p_success:true,p_destination_id:dest,p_error:null,p_retry:false});
      return {ok:true};
    } catch(e) {
      const vkError=e as {vkCode?:number;captchaSid?:string;captchaImg?:string;captchaRedirectUri?:string;captchaRemixstlid?:string};
      if(vkError.vkCode===14 && (vkError.captchaSid||vkError.captchaRedirectUri)) {
        await rpc("vk_photo_job_require_captcha_v2",{
          p_item_id:item.item_id,
          p_captcha_sid:vkError.captchaSid||null,
          p_captcha_img:vkError.captchaImg||"",
          p_redirect_uri:vkError.captchaRedirectUri||null,
          p_remixstlid:vkError.captchaRemixstlid||null,
          p_error:errMsg(e)
        });
        return {ok:false,captcha:true};
      }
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
    if(action==="publish_create") {
      const token=String(body.access_token||"").trim();
      const data=await rpc("vk_photo_publish_create",{p_token:token,p_vk_user_id:Number(body.vk_user_id),p_group_id:Number(body.group_id),p_photos:body.photos,p_photos_per_post:Number(body.photos_per_post),p_interval_seconds:Number(body.interval_seconds),p_message:String(body.message||""),p_repeat_mode:String(body.repeat_mode||"none")});
      return response({publish:data});
    }
    if(action==="publish_status") {
      const data=await rpc("vk_photo_publish_status",{p_job_id:String(body.job_id),p_job_key:String(body.job_key)});
      return response({publish:data});
    }
    if(action==="publish_pause") {
      const data=await rpc("vk_photo_publish_pause",{p_job_id:String(body.job_id),p_job_key:String(body.job_key)});
      return response({ok:data});
    }
    if(action==="publish_resume") {
      const data=await rpc("vk_photo_publish_resume",{p_job_id:String(body.job_id),p_job_key:String(body.job_key)});
      return response({ok:data});
    }
    if(action==="publish_cancel") {
      const data=await rpc("vk_photo_publish_cancel",{p_job_id:String(body.job_id),p_job_key:String(body.job_key)});
      return response({ok:data});
    }
    if(action==="scan_create") {
      const token=String(body.access_token||"").trim();
      const data=await rpc("vk_photo_scan_create",{p_token:token,p_vk_user_id:Number(body.vk_user_id),p_owner_id:Number(body.owner_id),p_source_type:String(body.source_type),p_album_id:body.album_id?Number(body.album_id):null,p_post_id:body.post_id?Number(body.post_id):null,p_max_items:body.max_items?Number(body.max_items):null});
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
    if(action==="captcha_image") {
      const raw=String(body.image_url||"");
      let imageUrl:URL;
      try { imageUrl=new URL(raw); } catch { return response({error:"Invalid CAPTCHA image URL"},400); }
      const allowedHost=(h:string)=>h==="vk.com"||h.endsWith(".vk.com")||h==="vk.ru"||h.endsWith(".vk.ru")||h==="userapi.com"||h.endsWith(".userapi.com");
      if(imageUrl.protocol!=="https:"||!allowedHost(imageUrl.hostname.toLowerCase())) return response({error:"CAPTCHA image host is not allowed"},400);
      let currentUrl=imageUrl;
      let upstream:Response|null=null;
      for(let hop=0;hop<6;hop++) {
        upstream=await fetch(currentUrl.href,{signal:AbortSignal.timeout(20000),redirect:"manual",headers:{accept:"image/jpeg,image/png,image/webp,image/gif,*/*;q=0.8"}});
        if([301,302,303,307,308].includes(upstream.status)) {
          const location=upstream.headers.get("location");
          if(!location) return response({error:"VK CAPTCHA redirect did not include a destination"},502);
          let next:URL;
          try { next=new URL(location,currentUrl); } catch { return response({error:"VK returned an invalid CAPTCHA redirect"},502); }
          if(next.protocol!=="https:"||!allowedHost(next.hostname.toLowerCase())) return response({error:"VK redirected CAPTCHA image to an unsupported host ("+next.hostname+")"},502);
          await upstream.body?.cancel();
          currentUrl=next;
          continue;
        }
        break;
      }
      if(!upstream) return response({error:"VK CAPTCHA image server did not respond"},502);
      if([301,302,303,307,308].includes(upstream.status)) return response({error:"VK CAPTCHA image exceeded the redirect limit"},502);
      if(!upstream.ok) return response({error:"VK CAPTCHA image request failed (HTTP "+upstream.status+")"},502);
      const bytes=new Uint8Array(await upstream.arrayBuffer());
      if(bytes.length<1||bytes.length>3*1024*1024) return response({error:"CAPTCHA image is empty or too large"},502);
      const headerType=(upstream.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
      let sniffed="";
      if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff) sniffed="image/jpeg";
      else if(bytes.length>=8&&bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47) sniffed="image/png";
      else if(bytes.length>=6&&String.fromCharCode(...bytes.subarray(0,3))==="GIF") sniffed="image/gif";
      else if(bytes.length>=12&&String.fromCharCode(...bytes.subarray(0,4))==="RIFF"&&String.fromCharCode(...bytes.subarray(8,12))==="WEBP") sniffed="image/webp";
      else if(bytes.length>=12&&String.fromCharCode(...bytes.subarray(4,8))==="ftyp"&&/avif|avis/.test(String.fromCharCode(...bytes.subarray(8,16)))) sniffed="image/avif";
      else if(bytes.length>=2&&bytes[0]===0x42&&bytes[1]===0x4d) sniffed="image/bmp";
      const allowedTypes=["image/jpeg","image/png","image/gif","image/webp","image/avif","image/bmp"];
      const contentType=sniffed||(allowedTypes.includes(headerType)?headerType:"");
      if(!contentType) return response({error:"VK returned unsupported CAPTCHA image data (content-type: "+(headerType||"unknown")+")"},502);
      let binary="";
      for(let offset=0;offset<bytes.length;offset+=0x8000) binary+=String.fromCharCode(...bytes.subarray(offset,Math.min(offset+0x8000,bytes.length)));
      return response({image_data:"data:"+contentType+";base64,"+btoa(binary),image_type:contentType});
    }
    if(action==="captcha_refresh") {
      const data=await rpc("vk_photo_job_captcha_refresh",{
        p_job_id:String(body.job_id),
        p_job_key:String(body.job_key)
      });
      return response({ok:data});
    }
    if(action==="captcha_submit") {
      const successToken=String(body.success_token||"").trim();
      const data=successToken
        ? await rpc("vk_photo_job_captcha_submit_v2",{p_job_id:String(body.job_id),p_job_key:String(body.job_key),p_success_token:successToken})
        : await rpc("vk_photo_job_captcha_submit",{p_job_id:String(body.job_id),p_job_key:String(body.job_key),p_captcha_key:String(body.captcha_key||"")});
      return response({ok:data});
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
