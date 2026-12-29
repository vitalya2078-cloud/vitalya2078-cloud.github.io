(function(){
 "use strict";
 const config=window.VK_PHOTO_SAVER_AUTH;
 if(!config)return;
 const TOKEN_KEY="vkPhotoSaver.sessionToken";
 const STATE_KEY="vkPhotoSaver.oauthState";
 const frames=["copyWorkspaceFrame","publisherWorkspaceFrame"].map(id=>document.getElementById(id)).filter(Boolean);
 const $=id=>document.getElementById(id);
 let currentUser=null;
 let popup=null;
 let validationRun=0;

 function userIdText(id){return String(id)}
 function setStatus(message,connected){
  const el=$("vkSessionStatus");
  if(el){el.textContent=message;el.classList.toggle("connected",!!connected)}
  const login=$("vkLoginBtn"),logout=$("vkLogoutBtn");
  if(login)login.hidden=!!connected;
  if(logout)logout.hidden=!connected;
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
 function sendToFrame(frame,type,token){
  try{if(frame.contentWindow)frame.contentWindow.postMessage({type,token},window.location.origin)}catch(_){}
 }
 function installFrame(frame){
  try{
   const doc=frame.contentDocument;
   if(!doc||!doc.body)return;
   if(!doc.getElementById("unified-cabinet-frame-style")){
    const style=doc.createElement("style");style.id="unified-cabinet-frame-style";
    style.textContent=":root{color-scheme:dark!important;font:14px/1.5 Inter,system-ui,sans-serif!important;background:#17191d!important;color:#f5f6f7!important}*{box-sizing:border-box!important}html,body{background:#17191d!important;color:#f5f6f7!important}body{padding:0!important;min-height:0!important;background:#17191d!important}main{max-width:none!important;margin:0!important}main>h1,.page-tabs,main>p,#connectionCard{display:none!important}.card{background:#202329!important;border:1px solid #343941!important;border-radius:16px!important;padding:18px!important;margin:12px 0!important;box-shadow:none!important;color:#f5f6f7!important}h2{font-size:16px!important;color:#f5f6f7!important}p,.small,.page-hint{color:#969da7!important}label{font-size:12px!important;font-weight:650!important;color:#b8bec7!important;margin:13px 0 6px!important}input,select,textarea{width:100%!important;padding:12px 13px!important;border:1px solid #41464e!important;border-radius:11px!important;background:#282c33!important;color:#f5f6f7!important;font:inherit!important}button{border:1px solid transparent!important;border-radius:11px!important;padding:11px 14px!important;background:linear-gradient(135deg,#ffad5c,#ed7a22)!important;color:#211b16!important;font:700 13px/1.3 Inter,system-ui,sans-serif!important;box-shadow:none!important}button.secondary{background:#30353d!important;border-color:#41464e!important;color:#e5e8ec!important}button.danger{background:#8d3942!important;color:#fff!important}button:disabled{opacity:.42!important}.actions{gap:8px!important}.actions button{min-width:120px!important;flex:1 1 130px!important}.status{background:#282c33!important;border-left:3px solid #747d89!important;border-radius:10px!important;color:#d9dde3!important;padding:11px 13px!important}.status.good,.good{background:#18352a!important;border-color:#43bd83!important;color:#dff8e9!important}.status.bad,.bad{background:#3a2026!important;border-color:#e45b66!important;color:#ffe8eb!important}.status.warn,.warn{background:#3a301e!important;border-color:#e7ae45!important;color:#fff3d4!important}.progress{background:#343941!important;height:7px!important}.progress>i{background:linear-gradient(90deg,#e87921,#ffb45f)!important}.safe-mode{background:#202f2c!important;border-color:#365b55!important}.owner-link{color:#ffb36b!important}.modal-backdrop{background:#000b!important}.captcha-card{background:#202329!important;border-color:#454b55!important}";
    doc.head.appendChild(style);
   }
   const resize=()=>{try{frame.style.height=Math.max(700,doc.documentElement.scrollHeight,doc.body.scrollHeight)+"px"}catch(_){}};
   resize();
   if(!frame.dataset.resizeObserverInstalled&&doc.body){
    frame.dataset.resizeObserverInstalled="1";
    const observer=new MutationObserver(resize);observer.observe(doc.body,{subtree:true,childList:true,attributes:true,characterData:true});
    frame.addEventListener("load",resize);
   }
  }catch(_){}
  const token=sessionStorage.getItem(TOKEN_KEY);
  if(token)sendToFrame(frame,"VK_SESSION_SET",token);
 }
 frames.forEach(frame=>frame.addEventListener("load",()=>installFrame(frame)));
 frames.forEach(frame=>{if(frame.contentDocument?.readyState==="complete")installFrame(frame)});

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
 function startLogin(){
  if(!config.clientId||!config.redirectUri){window.notify?.("Не настроены параметры VK OAuth.");return}
  const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
  const state=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  sessionStorage.setItem(STATE_KEY,state);
  const url=new URL("https://oauth.vk.com/authorize");
  url.searchParams.set("client_id",config.clientId);
  url.searchParams.set("scope",config.scope);
  url.searchParams.set("redirect_uri",config.redirectUri);
  url.searchParams.set("display","popup");
  url.searchParams.set("response_type","token");
  url.searchParams.set("state",state);
  popup=window.open(url.toString(),"vkPhotoSaverOAuth","popup=yes,width=620,height=760,resizable=yes,scrollbars=yes");
  if(!popup){sessionStorage.removeItem(STATE_KEY);window.notify?.("Браузер заблокировал окно входа. Разреши всплывающие окна для сайта.");return}
  setStatus("Ожидаем подтверждение VK…",false);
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
  if(popup&&!popup.closed)popup.close();
  acceptToken(event.data.token);
 });
 $("vkLoginBtn")?.addEventListener("click",startLogin);
 document.querySelectorAll("[data-vk-login]").forEach(button=>button.addEventListener("click",startLogin));
 $("vkLogoutBtn")?.addEventListener("click",finishLogout);
 $("vkAccountLogout")?.addEventListener("click",finishLogout);
 const existing=sessionStorage.getItem(TOKEN_KEY);
 if(existing)acceptToken(existing);else setStatus("VK не подключён",false);
})();
