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

 function setStatus(message,connected){
  const el=$("vkSessionStatus");
  if(el){el.textContent=message;el.classList.toggle("connected",!!connected)}
  const login=$("vkLoginBtn"),logout=$("vkLogoutBtn");
  if(login)login.hidden=!!connected;
  if(logout)logout.hidden=!connected;
  const name=currentUser?[currentUser.first_name,currentUser.last_name].filter(Boolean).join(" "):"Аккаунт не подключён";
  const id=currentUser?"ID "+currentUser.id:"Авторизуйся через VK ID";
  if($("vkAccountName"))$("vkAccountName").textContent=name;
  if($("vkAccountId"))$("vkAccountId").textContent=id;
  if($("vkAccountState"))$("vkAccountState").textContent=connected?"Подключён":"Нет сессии";
  if($("profileName"))$("profileName").textContent=name;
  if($("profileId"))$("profileId").textContent=id;
  if($("profileAvatar"))$("profileAvatar").textContent=currentUser?(currentUser.first_name||"V").slice(0,1)+(currentUser.last_name||"K").slice(0,1):"VK";
  if($("profileState"))$("profileState").textContent=connected?"Активен":"Не подключён";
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
    style.textContent="html,body{background:#10141d!important}body{padding:10px!important}main{max-width:none!important;margin:0!important}main>h1,.page-tabs,main>p,#connectionCard{display:none!important}.card{box-shadow:none!important}";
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
