(function(){
 "use strict";
 const config=window.VK_PHOTO_SAVER_AUTH;
 if(!config)return;
 const TOKEN_KEY="vkPhotoSaver.sessionToken";
 const STATE_KEY="vkPhotoSaver.oauthState";
 const frames=["copyWorkspaceFrame","publisherWorkspaceFrame"].map(id=>document.getElementById(id)).filter(Boolean);
 const $=id=>document.getElementById(id);
 let currentUser=null;
 let validationRun=0;

 function userIdText(id){return String(id)}
 function setStatus(message,connected){
  const el=$("vkSessionStatus");
  if(el){el.textContent=message;el.classList.toggle("connected",!!connected)}
  const login=$("vkLoginBtn"),logout=$("vkLogoutBtn");
  if(login)login.hidden=!!connected;
  if(logout)logout.hidden=!connected;
  if($("vkAccountLogout"))$("vkAccountLogout").disabled=!connected;
  if($("settingsLogout"))$("settingsLogout").disabled=!connected;
  const name=currentUser?[currentUser.first_name,currentUser.last_name].filter(Boolean).join(" "):"Аккаунт не подключён";
  const id=currentUser?"ID "+currentUser.id:"Авторизуйся через VK";
  if($("vkAccountName"))$("vkAccountName").textContent=name;
  if($("vkAccountId"))$("vkAccountId").textContent=id;
  if($("vkAccountState"))$("vkAccountState").textContent=connected?"Подключён":"Нет сессии";
  if($("profileName"))$("profileName").textContent=name;
  if($("profileId"))$("profileId").textContent=id;
  if($("profileAvatar"))$("profileAvatar").textContent=currentUser?(currentUser.first_name||"V").slice(0,1)+(currentUser.last_name||"K").slice(0,1):"VK";
  if($("profileState"))$("profileState").textContent=connected?"Активен":"Не подключён";
  if($("homeAccountState"))$("homeAccountState").textContent=connected?"Подключён":"Нет сессии";
  if($("homeAccountName"))$("homeAccountName").textContent=connected?name:"Аккаунт не подключён";
  if($("homeAccountId"))$("homeAccountId").textContent=connected?"ID "+userIdText(currentUser.id):"Войди через VK, чтобы начать работу";
  if($("sidebarUserName"))$("sidebarUserName").textContent=connected?name:"Гость";
  if($("sidebarUserState"))$("sidebarUserState").textContent=connected?"VK подключён":"VK не подключён";
  if($("sidebarUserAvatar"))$("sidebarUserAvatar").textContent=connected?(currentUser.first_name||"V").slice(0,1)+(currentUser.last_name||"K").slice(0,1):"VK";
 }
 function sendToFrame(frame,type,value){
  try{if(frame.contentWindow){const message=type==="VK_THEME_SET"?{type,theme:value}:{type,token:value};frame.contentWindow.postMessage(message,window.location.origin)}}catch(_){}
 }
 function installFrame(frame){
  try{
   const doc=frame.contentDocument;
   if(!doc||!doc.body)return;
   if(!doc.getElementById("unified-cabinet-frame-style")){
    const style=doc.createElement("style");style.id="unified-cabinet-frame-style";
    style.textContent=`
:root{color-scheme:dark;font:14px/1.5 Inter,system-ui,sans-serif;background:#17191d;color:#f5f6f7}
*{box-sizing:border-box}
html,body{margin:0!important;padding:0!important;min-height:0!important;height:auto!important;overflow:visible!important;background:#17191d!important;color:#f5f6f7!important}
body{padding:0!important;height:auto!important;min-height:0!important;overflow:visible!important}
main{width:100%!important;max-width:none!important;margin:0!important;padding:0!important;display:block!important}
main>h1,.page-tabs,main>p,#connectionCard{display:none!important}
.page-panel{display:grid!important;grid-template-columns:minmax(245px,.82fr) minmax(0,1.18fr)!important;align-items:start!important;gap:16px!important;min-width:0!important}
#copySetup,#publishSetup{grid-column:1!important;min-width:0!important}
.page-panel>.card{grid-column:2!important;min-width:0!important;margin:0!important}
#sourceCard{position:sticky!important;top:10px!important;margin:0!important}
#copySetup:empty,#publishSetup:empty{display:none!important}
.card{background:#202329!important;border:1px solid #343941!important;border-radius:17px!important;padding:18px!important;margin:0!important;box-shadow:0 10px 28px #0003!important;color:#f5f6f7!important}
h2{font-size:15px!important;font-weight:750!important;letter-spacing:-.2px!important;color:#f5f6f7!important;margin:0 0 7px!important}
p,.small,.page-hint{color:#969da7!important;line-height:1.55!important}
label{display:block!important;font-size:11px!important;font-weight:700!important;color:#b8bec7!important;margin:14px 0 6px!important}
input,select,textarea{width:100%!important;min-width:0!important;padding:12px 13px!important;min-height:43px!important;border:1px solid #41464e!important;border-radius:11px!important;background:#282c33!important;color:#f5f6f7!important;font:inherit!important;outline:none!important}
input:focus,select:focus,textarea:focus{border-color:#f28a2e!important;box-shadow:0 0 0 3px #f28a2e22!important}
textarea{min-height:112px!important;resize:vertical!important}
button{border:1px solid transparent!important;border-radius:11px!important;padding:11px 14px!important;background:linear-gradient(135deg,#ffad5c,#ed7a22)!important;color:#211b16!important;font:750 13px/1.3 Inter,system-ui,sans-serif!important;box-shadow:none!important;transition:filter .15s,transform .15s!important}
button:hover:not(:disabled){filter:brightness(1.07)!important;transform:translateY(-1px)!important}
button.secondary,.mode.secondary{background:#30353d!important;border-color:#41464e!important;color:#e5e8ec!important}
button.danger{background:#80343e!important;border-color:#a94a55!important;color:#fff!important}
button:disabled{opacity:.42!important;cursor:not-allowed!important}
.actions{display:flex!important;gap:8px!important;flex-wrap:wrap!important;margin-top:12px!important}
.actions button{min-width:0!important;flex:1 1 135px!important}
.mode-switch{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important}
.mode-switch button{min-width:0!important;padding:10px 8px!important;font-size:11px!important}
.mode.active{background:linear-gradient(135deg,#ffad5c,#ed7a22)!important;color:#211b16!important}
.status{white-space:pre-wrap!important;overflow-wrap:anywhere!important;background:#282c33!important;border:1px solid #3b414b!important;border-left:3px solid #747d89!important;border-radius:11px!important;color:#d9dde3!important;padding:11px 13px!important;margin-top:12px!important;line-height:1.5!important;font-size:12px!important}
.status.good,.good{background:#18352a!important;border-color:#43bd83!important;color:#dff8e9!important}
.status.bad,.bad{background:#3a2026!important;border-color:#e45b66!important;color:#ffe8eb!important}
.status.warn,.warn{background:#3a301e!important;border-color:#e7ae45!important;color:#fff3d4!important}
.progress{background:#343941!important;height:7px!important;border-radius:20px!important;margin-top:12px!important;overflow:hidden!important}
.progress>i{background:linear-gradient(90deg,#e87921,#ffb45f)!important;border-radius:20px!important}
.safe-mode{background:#202f2c!important;border-color:#365b55!important;border-radius:10px!important;padding:9px 11px!important}
.owner-link{color:#ffb36b!important}
.owner-avatar{border-radius:10px!important}
.modal-backdrop{position:fixed!important;inset:0!important;z-index:1000!important;background:#000b!important;display:grid!important;place-items:center!important;padding:16px!important}
.captcha-card{width:min(100%,480px)!important;max-height:90vh!important;overflow:auto!important;background:#202329!important;border:1px solid #454b55!important;border-radius:18px!important;padding:20px!important}
.captcha-image{display:block;max-width:100%!important;height:auto!important;margin:12px auto!important;border-radius:10px!important}
@media(max-width:650px){.page-panel{grid-template-columns:minmax(0,1fr)!important;gap:12px!important}#copySetup,.page-panel>.card{grid-column:1!important}#sourceCard{position:static!important}}
@media(max-width:480px){.card{padding:14px!important;border-radius:14px!important}.actions button{flex:1 1 100%!important}.mode-switch{grid-template-columns:repeat(3,minmax(0,1fr))!important}.mode-switch button{font-size:10px!important;padding:9px 5px!important}}
body[data-cabinet-theme="light"],body[data-cabinet-theme="light"] html{background:#f1f2f4!important;color:#202329!important}
body[data-cabinet-theme="light"] .card{background:#fff!important;border-color:#e4e6e9!important;color:#202329!important;box-shadow:0 8px 26px #20232910!important}
body[data-cabinet-theme="light"] h2{color:#202329!important}
body[data-cabinet-theme="light"] p,body[data-cabinet-theme="light"] .small,body[data-cabinet-theme="light"] .page-hint{color:#737b85!important}
body[data-cabinet-theme="light"] label{color:#626a74!important}
body[data-cabinet-theme="light"] input,body[data-cabinet-theme="light"] select,body[data-cabinet-theme="light"] textarea{background:#f7f7f8!important;border-color:#dfe2e6!important;color:#202329!important}
body[data-cabinet-theme="light"] .status{background:#f4f5f7!important;color:#3e4650!important;border-color:#dfe2e6!important}
body[data-cabinet-theme="light"] .status.good{background:#e8f7ef!important;border-color:#43bd83!important;color:#205d3e!important}
body[data-cabinet-theme="light"] .status.bad{background:#fff0f1!important;border-color:#e45b66!important;color:#852b34!important}
body[data-cabinet-theme="light"] .status.warn{background:#fff7e6!important;border-color:#e7ae45!important;color:#765312!important}
body[data-cabinet-theme="light"] button.secondary,body[data-cabinet-theme="light"] .mode.secondary{background:#eef0f3!important;border-color:#dfe2e6!important;color:#303740!important}
body[data-cabinet-theme="light"] .progress{background:#e5e7eb!important}
.modal-backdrop[hidden]{display:none!important}
`;;
    doc.head.appendChild(style);
   }
   const resize=()=>{try{const height=Math.ceil(Math.max(doc.documentElement.scrollHeight,doc.body.scrollHeight,doc.body.offsetHeight,0));if(height>100)frame.style.height=height+"px"}catch(_){}};
   resize();
   if(!frame.dataset.resizeObserverInstalled&&doc.body){
    frame.dataset.resizeObserverInstalled="1";
    const mutationObserver=new MutationObserver(resize);
    mutationObserver.observe(doc.body,{subtree:true,childList:true,attributes:true,characterData:true});
    if(typeof ResizeObserver!=="undefined"){
     const sizeObserver=new ResizeObserver(resize);
     sizeObserver.observe(doc.documentElement);sizeObserver.observe(doc.body);if(frame.parentElement)sizeObserver.observe(frame.parentElement);
    }
    frame.contentWindow?.addEventListener("load",resize);
    frame.contentWindow?.addEventListener("resize",resize);
    if(doc.fonts?.ready)doc.fonts.ready.then(resize).catch(()=>{});
   }
  }catch(_){}
  const token=sessionStorage.getItem(TOKEN_KEY);
  sendToFrame(frame,"VK_THEME_SET",document.body.classList.contains("light")?"light":"dark");
  if(token)sendToFrame(frame,"VK_SESSION_SET",token);
 }
 frames.forEach(frame=>frame.addEventListener("load",()=>installFrame(frame)));
 window.addEventListener("resize",()=>frames.forEach(installFrame));
 window.addEventListener("vk-theme-change",event=>frames.forEach(frame=>sendToFrame(frame,"VK_THEME_SET",event.detail?.theme||"dark")));
 window.refreshWorkspaceFrames=()=>frames.forEach(installFrame);
 frames.forEach(frame=>{if(frame.contentDocument?.readyState==="complete")installFrame(frame)});
 const pageVisibilityObserver=new MutationObserver(()=>{frames.forEach(frame=>{if(frame.getClientRects().length)installFrame(frame)})});
 pageVisibilityObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:["class","hidden"]});

 async function validateToken(token){
  const response=await fetch(config.endpoint,{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({method:"users.get",params:{},access_token:token}),
   cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"
  });
  let data;try{data=await response.json()}catch(_){throw new Error("Сервер VK вернул некорректный ответ.")}
  if(!response.ok||data.error)throw new Error(data.error?.error_msg||data.error||"Не удалось проверить VK-токен.");
  const user=data.response?.[0];
  if(!user?.id)throw new Error("VK не вернул профиль пользователя.");
  return user;
 }
 async function acceptToken(token){
  const run=++validationRun;
  setStatus("Проверяем подключение…",false);
  try{
   const user=await validateToken(token);
   if(run!==validationRun)return;
   currentUser=user;
   sessionStorage.setItem(TOKEN_KEY,token);
   setStatus("VK подключён",true);
   frames.forEach(frame=>sendToFrame(frame,"VK_SESSION_SET",token));
   if(typeof window.notify==="function")window.notify("VK подключён: "+[user.first_name,user.last_name].filter(Boolean).join(" "));
  }catch(error){
   if(run!==validationRun)return;
   sessionStorage.removeItem(TOKEN_KEY);currentUser=null;
   setStatus("Ошибка подключения",false);
   if(typeof window.notify==="function")window.notify(error.message);
  }
 }
 function extractTokenFromReturnUrl(value){
  const raw=String(value||"").trim();
  if(!raw)throw new Error("Вставь полный адрес возврата VK.");
  let token="";
  try{
   const url=new URL(raw);
   const fragment=new URLSearchParams(url.hash.replace(/^#/,""));
   token=fragment.get("access_token")||url.searchParams.get("access_token")||"";
  }catch(_){
   const fragment=new URLSearchParams(raw.replace(/^#/,""));
   token=fragment.get("access_token")||"";
  }
  if(!token)throw new Error("В ссылке не найден access_token. Скопируй адрес целиком из oauth.vk.ru/blank.html после успешного входа.");
  if(token.length>8192||/[\\s<>]/.test(token))throw new Error("Ссылка содержит некорректный токен.");
  return token;
 }
 function toggleManualImport(show){
  const panel=$("manualAuthPanel");
  if(!panel)return;
  panel.hidden=!show;
  if(show)$("vkReturnUrl")?.focus();
 }
 function importReturnUrl(){
  const field=$("vkReturnUrl");
  const raw=field?.value||"";
  if(field)field.value="";
  try{
   const token=extractTokenFromReturnUrl(raw);
   toggleManualImport(false);
   acceptToken(token);
  }catch(error){
   if(typeof window.notify==="function")window.notify(error.message);
   else setStatus(error.message,false);
  }
 }
 function startLogin(){
  if(!config.clientId||!config.redirectUri){window.notify?.("Не настроены параметры VK ID.");return}
  if(!window.VKIDSDK?.Config||!window.VKIDSDK?.Auth){window.notify?.("Не загрузилась библиотека VK ID. Обнови страницу и попробуй ещё раз.");return}
  const randomBytes=length=>{const bytes=new Uint8Array(length);crypto.getRandomValues(bytes);return bytes};
  const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  const verifier=base64url(randomBytes(64));
  const state=base64url(randomBytes(32));
  sessionStorage.setItem(STATE_KEY,state);
  sessionStorage.setItem("vkPhotoSaver.pkceVerifier",verifier);
  try{
   window.VKIDSDK.Config.init({app:Number(config.clientId),redirectUrl:config.redirectUri,state,codeVerifier:verifier,scope:config.scope,mode:window.VKIDSDK.ConfigAuthMode?.Redirect});
   setStatus("Переходим к безопасной авторизации VK ID…",false);
   Promise.resolve(window.VKIDSDK.Auth.login()).catch(error=>{
    sessionStorage.removeItem(STATE_KEY);sessionStorage.removeItem("vkPhotoSaver.pkceVerifier");
    setStatus("Не удалось открыть VK ID",false);
    window.notify?.(error?.message||"Ошибка запуска авторизации VK ID.");
   });
  }catch(error){
   sessionStorage.removeItem(STATE_KEY);sessionStorage.removeItem("vkPhotoSaver.pkceVerifier");
   window.notify?.(error?.message||"Не удалось запустить VK ID.");
  }
 }
 function finishLogout(){
  ++validationRun;
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(STATE_KEY);
  currentUser=null;
  frames.forEach(frame=>sendToFrame(frame,"VK_SESSION_CLEAR"));
  setStatus("VK не подключён",false);
  if(typeof window.notify==="function")window.notify("Сессия VK завершена. Серверные задачи не остановлены.");
 }
 window.addEventListener("message",event=>{
  if(event.origin!==window.location.origin||!event.data||event.data.type!=="VK_OAUTH_CALLBACK")return;
  const expected=sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  if(!expected||event.data.state!==expected||typeof event.data.token!=="string"||!event.data.token){
   window.notify?.("Не удалось подтвердить ответ VK. Повтори вход.");return;
  }
  acceptToken(event.data.token);
 });
 $("vkLoginBtn")?.addEventListener("click",startLogin);
 $("vkManualImportBtn")?.addEventListener("click",()=>toggleManualImport(true));
 $("vkImportUrl")?.addEventListener("click",importReturnUrl);
 $("vkCancelImport")?.addEventListener("click",()=>{if($("vkReturnUrl"))$("vkReturnUrl").value="";toggleManualImport(false)});
 $("vkReturnUrl")?.addEventListener("keydown",event=>{if((event.ctrlKey||event.metaKey)&&event.key==="Enter")importReturnUrl()});
 document.querySelectorAll("[data-vk-login]").forEach(button=>button.addEventListener("click",startLogin));
 $("vkLogoutBtn")?.addEventListener("click",finishLogout);
 $("vkAccountLogout")?.addEventListener("click",finishLogout);
 $("settingsLogout")?.addEventListener("click",finishLogout);
 const existing=sessionStorage.getItem(TOKEN_KEY);
 if(existing)acceptToken(existing);else setStatus("VK не подключён",false);
 if(new URLSearchParams(location.search).get("vk_auth")==="success"){history.replaceState(null,"",location.pathname);window.notify?.("Авторизация VK ID завершена.");}
})();
