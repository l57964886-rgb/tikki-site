import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
const requireCjs = createRequire(import.meta.url);
const { PremiumBotCore } = requireCjs("./premium/core.cjs");
const { TelegramApi } = requireCjs("./premium/telegram.cjs");

const TOKEN = process.env.TG_TOKEN || "";
const BROADCAST_KEY = process.env.BROADCAST_KEY || "";
const ADMIN_CHAT = process.env.ADMIN_CHAT_ID || "";   // куда присылать уведомления о комментариях
const SITE = "https://kingdom-of-miracle.ru";
const API = SITE + "/account.php";
const WELCOME_IMG = SITE + "/img/tikki.jpg";

/* ================= админ-страница (рассылка + новинки) ================= */
const PAGE = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Админка Тикки</title>
<link rel="icon" type="image/png" href="${SITE}/img/avatars/av-56.png">
<link rel="apple-touch-icon" href="${SITE}/img/avatars/av-56.png">
<link rel="mask-icon" href="${SITE}/img/avatars/av-56.png" color="#ff2e63">
<style>
:root{--bgimg:url('${SITE}/img/admin-bg.jpg');--bg:#0b0409;--card:rgba(28,12,24,.72);--card2:rgba(38,16,32,.72);--line:rgba(255,120,160,.16);--text:#f9eff5;--dim:#b79aa9;--red:#ff2e63;--gold:#ffbe55}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;color:var(--text);font:16px/1.55 Nunito,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
  background:var(--bg);position:relative;overflow-x:hidden}
body::before{content:'';position:fixed;inset:-8%;z-index:-2;background:var(--bgimg) center 40%/cover no-repeat;
  filter:blur(var(--bgblur,10px)) saturate(1.25) brightness(.62);transform:scale(1.06);opacity:.72}
body::after{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;
  background:
    radial-gradient(900px 600px at 12% -8%,rgba(255,46,99,.26),transparent 60%),
    radial-gradient(800px 520px at 100% 4%,rgba(140,60,255,.22),transparent 62%),
    radial-gradient(700px 500px at 50% 118%,rgba(255,120,60,.14),transparent 60%),
    linear-gradient(180deg,rgba(9,4,8,.55),rgba(9,4,8,.8) 55%,rgba(9,4,8,.92))}
.wrap{max-width:1080px;margin:0 auto;padding:24px 16px 60px}
.top{display:flex;align-items:center;gap:14px;margin-bottom:18px}
.top img{width:52px;height:52px;border-radius:50%;box-shadow:0 0 22px rgba(255,46,99,.55);border:2px solid rgba(255,46,99,.5)}
.top h1{margin:0;font:800 1.25rem/1.2 Unbounded,system-ui,sans-serif}
.top small{display:block;color:var(--dim);font-size:.78rem;margin-top:3px;font-weight:600}
.chip{margin-left:auto;padding:6px 12px;border-radius:99px;font-size:.72rem;font-weight:800;letter-spacing:.4px;text-transform:uppercase;
  color:#7ef0b0;background:rgba(40,220,130,.12);border:1px solid rgba(40,220,130,.4)}
.chip.bad{color:#ff8fa6;background:rgba(255,46,99,.12);border-color:rgba(255,46,99,.45)}
.keybar{display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:16px;background:rgba(20,8,16,.7);
  border:1px solid var(--line);margin-bottom:18px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.keybar label{font-size:.75rem;color:var(--dim);white-space:nowrap}
.bgbar{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;background:rgba(20,8,16,.7);
  border:1px solid var(--line);margin-bottom:18px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.bgbar-t{font-size:.75rem;color:var(--dim);font-weight:700;margin-right:2px}
.bgsw{width:54px;height:36px;padding:0;border-radius:9px;border:2px solid transparent;background-size:cover;background-position:center;
  cursor:pointer;opacity:.65;transition:.18s;flex:none}
.bgsw:hover{opacity:1;transform:translateY(-2px)}
.bgsw.on{border-color:var(--red);opacity:1;box-shadow:0 0 14px rgba(255,46,99,.55)}
.keybar input{flex:1;min-width:0}
.grid{display:grid;gap:16px}
@media(min-width:900px){.grid.two{grid-template-columns:1fr 1fr}}
.card{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:20px;padding:18px;
  backdrop-filter:blur(18px) saturate(1.2);-webkit-backdrop-filter:blur(18px) saturate(1.2);
  box-shadow:0 18px 50px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.06)}
.card h2{margin:0 0 4px;font:800 1rem Nunito,system-ui,sans-serif;display:flex;align-items:center;gap:8px}
.card .sub{color:var(--dim);font-size:.78rem;margin:0 0 14px}
label{display:block;font-size:.75rem;color:var(--dim);margin:12px 0 6px;font-weight:700}
label:first-of-type{margin-top:0}
input,textarea{width:100%;padding:11px 13px;border-radius:12px;border:1px solid var(--line);background:#150912;color:var(--text);font:inherit}
textarea{min-height:120px;resize:vertical}
input:focus,textarea:focus{outline:none;border-color:var(--red);box-shadow:0 0 0 3px rgba(255,46,99,.16)}
button{padding:11px 16px;border-radius:12px;border:0;background:var(--red);color:#fff;font:800 .92rem Nunito,system-ui,sans-serif;cursor:pointer;transition:.18s}
button:hover{filter:brightness(1.08)}
button.ghost{background:transparent;border:1px solid var(--line);color:var(--text);font-weight:700}
.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.row button{flex:1;min-width:140px}
.msg{min-height:18px;font-size:.84rem;margin-top:10px;color:var(--red)}
.msg.ok{color:#6ee7a0}
.list{margin-top:14px}
.item,.avline{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px dashed rgba(58,26,48,.8);font-size:.86rem}
.item:last-child,.avline:last-child{border-bottom:0}
.item div,.avinfo{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.item small,.avinfo small{display:block;color:var(--dim);font-size:.72rem;font-weight:600}
.item button,.avline button{margin:0;padding:7px 11px;font-size:.76rem;border-radius:9px}
.item button,.avline .no{background:transparent;border:1px solid var(--line);color:var(--dim)}
.item button:hover{border-color:var(--red);color:var(--red)}
.avline img{width:46px;height:46px;border-radius:50%;object-fit:cover;border:1px solid var(--line);background:#150912;flex:none}
.avline .ok{background:var(--red);border:1px solid var(--red);color:#fff}
.avline .no:hover{border-color:var(--red);color:var(--red)}
.hint{color:var(--dim);font-size:.75rem;margin-top:8px}
.ic{display:inline-block;padding:2px 7px;border-radius:7px;font:800 .62rem/1.4 Nunito,system-ui,sans-serif;
  letter-spacing:.6px;color:var(--red);background:rgba(255,46,99,.12);border:1px solid rgba(255,46,99,.35)}
.urow{cursor:pointer}
.urow:hover{background:rgba(255,46,99,.07);border-radius:10px}
.ucard{position:fixed;inset:0;z-index:600;display:grid;place-items:center;padding:16px;background:rgba(6,2,5,.72);backdrop-filter:blur(6px)}
.ucard-box{position:relative;width:100%;max-width:380px;padding:20px;border-radius:20px;background:var(--card2);
  border:1px solid var(--line);box-shadow:0 24px 60px rgba(0,0,0,.6)}
.ucard-x{position:absolute;top:10px;right:12px;border:0;background:none;color:var(--dim);font-size:1.1rem;cursor:pointer}
.ucard-top{display:flex;gap:14px;align-items:center;margin-bottom:14px}
.ucard-top img{width:72px;height:72px;border-radius:50%;object-fit:cover;border:2px solid var(--line);flex:none;background:#150912}
.ucard-nick{font:800 1.1rem Unbounded,system-ui,sans-serif}
.ucard-sub{font-size:.76rem;color:var(--dim);margin:3px 0 6px}
.ucard-about{font-size:.9rem;line-height:1.5;color:var(--text);border-top:1px solid var(--line);padding-top:12px;overflow-wrap:anywhere}
.ucard-about i{color:var(--dim)}
button.danger{background:transparent;border:1px solid var(--red);color:var(--red);font-weight:800}
button.danger:hover{background:rgba(255,46,99,.14)}
.hide-chip{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:99px;font-size:.66rem;font-weight:800;
  text-transform:uppercase;letter-spacing:.3px;color:#9fb0c9;background:rgba(120,150,200,.14);border:1px solid rgba(120,150,200,.4)}
.hiddenuser{opacity:.62}
.title-chip{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:99px;font-size:.66rem;font-weight:800;
  text-transform:uppercase;letter-spacing:.3px;color:var(--gold);background:rgba(255,190,85,.14);border:1px solid rgba(255,190,85,.45)}
</style></head><body>
<div class="wrap">

  <div class="top">
    <img src="${WELCOME_IMG}" alt="">
    <div>
      <h1>Админка Тикки</h1>
      <small>новинки · звания · аватарки · рассылка · сборка 45</small>
    </div>
    <span class="chip" id="state">ключ не введён</span>
  </div>

  <div class="keybar">
    <label for="code">Код из бота</label>
    <input id="code" placeholder="код из бота" autocomplete="off" maxlength="64">
    <button type="button" id="codeGo">Войти</button>
    <button class="ghost" type="button" id="saveKey" title="Вход по старому ключу">Ключ</button>
    <input id="key" type="hidden" value="">
  </div>

  <div class="bgbar">
    <span class="bgbar-t">Фон</span>
    <button class="bgsw on" data-bg="${SITE}/img/admin-bg.jpg" data-blur="12px" style="background-image:url('${SITE}/img/admin-bg.jpg')" title="Ночной Париж"></button>
    <button class="bgsw" data-bg="${SITE}/img/bg-duo.jpg" data-blur="7px" style="background-image:url('${SITE}/img/bg-duo.jpg')" title="Крупный план"></button>
    <button class="bgsw" data-bg="${SITE}/img/bg-portrait.jpg" data-blur="6px" style="background-image:url('${SITE}/img/bg-portrait.jpg')" title="Вертикальный"></button>
    <button class="bgsw" data-bg="${SITE}/img/bg-day.jpg" data-blur="9px" style="background-image:url('${SITE}/img/bg-day.jpg')" title="Дневной"></button>
  </div>

  <div class="grid two">

    <div class="card">
      <h2><span class="ic">NEW</span> Новинки</h2>
      <p class="sub">Появляются в боте по кнопке «Что нового».</p>
      <label for="nl">Подпись</label>
      <input id="nl" placeholder="7 сезон · 7 серия">
      <label for="nt">Название</label>
      <input id="nt" placeholder="Камило">
      <label for="nu">Ссылка</label>
      <input id="nu" placeholder="https://kingdom-of-miracle.ru/#play/s7/7">
      <div class="row"><button id="addNew">Добавить в новинки</button></div>
      <div class="msg" id="msgNew"></div>
      <div class="list" id="listNew"></div>
    </div>

    <div class="card">
      <h2><span class="ic">IMG</span> Предложенные аватарки</h2>
      <p class="sub">Одобренные сразу появятся в выборе у всех.</p>
      <div class="list" id="listAvatars"></div>
      <div class="msg" id="msgAv"></div>
      <div class="row"><button class="ghost" type="button" id="refreshAv">Обновить список</button></div>
    </div>

  </div>

  <div class="grid" style="margin-top:16px">

    <div class="card">
      <h2><span class="ic">★</span> Звания</h2>
      <p class="sub">Плашка рядом с ником в профиле и комментариях. Пустое поле — снять звание.</p>
      <label for="tnick">Ник или ID</label>
      <input id="tnick" placeholder="ladygagaholic или 7">
      <label for="ttl">Звание</label>
      <input id="ttl" placeholder="Помощь с озвучкой" maxlength="32">
      <div class="row"><button id="setTitle">Выдать звание</button></div>
      <div class="msg" id="msgTitle"></div>
      <div class="row"><button class="ghost" type="button" id="toggleUsers">Аккаунты <span id="usersN"></span></button></div>
      <div class="list" id="listUsers" hidden></div>
    </div>

    <div class="card">
      <h2><span class="ic">SEND</span> Рассылка</h2>
      <p class="sub">Уйдёт всем, кто когда-либо запускал бота.</p>
      <label for="txt">Текст</label>
      <textarea id="txt" placeholder="Привет, скучаешь? 🐞&#10;Новая серия — «Камило». Заходи:&#10;https://kingdom-of-miracle.ru"></textarea>
      <div class="row">
        <button id="go">Отправить всем</button>
        <button class="ghost" id="cnt">Сколько подписчиков</button>
      </div>
      <div class="msg" id="msg"></div>
    </div>

  </div>

  <div class="card" style="margin-top:16px">
    <h2><span class="ic">TEST</span> Проверка сервера</h2>
    <p class="sub">Если что-то не грузится — нажми и покажи мне эту строку.</p>
    <div class="row"><button class="ghost" type="button" id="dbgGo">Проверить сервер</button></div>
    <pre id="dbgOut" style="white-space:pre-wrap;word-break:break-word;font-size:.76rem;color:var(--dim);background:rgba(10,4,9,.55);border:1px solid var(--line);border-radius:12px;padding:12px;margin-top:12px;max-height:260px;overflow:auto"></pre>
  </div>

</div>
<script>
(function(){
 var FN="/api/bot",key=document.getElementById("key"),
     state=document.getElementById("state");
 // показываем любую ошибку скрипта прямо на странице
 function trap(t){
   try{
     var pre = document.getElementById("jserr");
     if(!pre){
       pre = document.createElement("div");
       pre.id = "jserr";
       pre.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#2a0510;color:#ffb3c2;border:2px solid #ff2e63;border-radius:14px;padding:14px;white-space:pre-wrap;font:12px/1.4 monospace;max-height:60vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.6)";
       document.body.appendChild(pre);
     }
     pre.textContent = "ОШИБКА СКРИПТА (покажи это мне):\n" + t;
   }catch(e){}
 }
 window.onerror = function(m, src, line){ trap(m + " (строка " + line + ")"); };
 try {
 try{key.value=localStorage.getItem("tikki_bk")||""}catch(e){}

 var URLK="";
 try{ URLK = new URLSearchParams(location.search).get("k") || ""; }catch(e){}
 var TOK="";
 try{ TOK = new URLSearchParams(location.search).get("t") || localStorage.getItem("tikki_tok") || ""; }catch(e){}
 document.getElementById("dbgGo").onclick=function(){
  var out=document.getElementById("dbgOut");
  out.textContent="Запрашиваю…";
  var url = FN+"?users=1&key="+encodeURIComponent(key.value.trim()||"");
  fetch(url).then(function(r){
    return r.text().then(function(t){ return "HTTP "+r.status+"\n"+t.slice(0,900); });
  }).then(function(t){ out.textContent=t; })
   .catch(function(e){ out.textContent="СЕТЬ: "+e.message; });
 };

 if(TOK){ try{ localStorage.setItem("tikki_tok", TOK); }catch(e){} }
 var _f = window.fetch;
 window.fetch = function(u, o){
   if(TOK && typeof u === "string" && u.indexOf("/api/bot") === 0){
     u += (u.indexOf("?")>=0?"&":"?") + "t=" + encodeURIComponent(TOK);
   }
   return _f(u, o);
 };

 if(URLK){
   try{ localStorage.setItem("tikki_bk", URLK); }catch(e){}
   key.value = URLK;
 }

 function paint(){
   if(TOK){state.textContent="доступ по ссылке ✓";state.className="chip";return;}
   if(key.value.trim()){state.textContent="ключ сохранён";state.className="chip";}
   else{state.textContent="ключ не введён";state.className="chip bad";}
 }
 paint();
 (function(){
   var saved = "";
   try { saved = localStorage.getItem("tikki_bg") || ""; } catch(e) {}
   function applyBg(src, blur){
     document.documentElement.style.setProperty("--bgimg", "url('" + src + "')");
     if (blur) document.documentElement.style.setProperty("--bgblur", blur);
     document.querySelectorAll(".bgsw").forEach(function(b){ b.classList.toggle("on", b.dataset.bg === src); });
   }
   var savedBlur = ""; try{ savedBlur = localStorage.getItem("tikki_bgblur") || ""; }catch(e){}
   if (saved) applyBg(saved, savedBlur);
   document.querySelectorAll(".bgsw").forEach(function(b){
     b.onclick = function(){ applyBg(b.dataset.bg, b.dataset.blur); try{ localStorage.setItem("tikki_bg", b.dataset.bg); localStorage.setItem("tikki_bgblur", b.dataset.blur || ""); }catch(e){} };
   });
 })();

 document.getElementById("codeGo").onclick=function(){
   var btn = this;
   var c = (document.getElementById("code").value || "").trim();
   if(!c){ state.textContent="введите код из бота"; state.className="chip bad"; return; }
   btn.disabled = true; btn.textContent = "Проверяю…";
   state.textContent="проверяю код…"; state.className="chip";
   setTimeout(function(){ btn.disabled = false; btn.textContent = "Войти"; }, 4000);
   function tryKey(ok){
     if(ok) return;
     // вторым шагом пробуем как ключ
     fetch(FN+"?users=1&key="+encodeURIComponent(c))
       .then(function(r){ return r.json(); })
       .then(function(j2){
         if(j2 && j2.ok){
           try{ localStorage.setItem("tikki_bk", c); }catch(e){}
           key.value = c;
           state.textContent="доступ открыт ✓"; state.className="chip";
           var kb2=document.querySelector(".keybar"); if(kb2) kb2.hidden=true;
           loadNews(); loadUsers(); loadAvatars();
         } else {
           state.textContent="код/ключ не подошёл"; state.className="chip bad";
         }
       }).catch(function(){ state.textContent="сеть не отвечает"; state.className="chip bad"; });
   }

   fetch(FN+"?users=1&t="+encodeURIComponent(c))
     .then(function(r){ return r.json().then(function(j){ return {code:r.status, j:j}; }); })
     .then(function(res){
       if(!(res.j && res.j.ok)){ tryKey(false); return; }
       if(res.j && res.j.ok){
         TOK = c;
         try{ localStorage.setItem("tikki_tok", c); }catch(e){}
         state.textContent="доступ открыт ✓"; state.className="chip";
         var kb=document.querySelector(".keybar"); if(kb) kb.hidden=true;
         loadNews(); loadUsers(); loadAvatars();
       } else {
         state.textContent="код не подошёл"; state.className="chip bad";
       }
     })
     .catch(function(){ state.textContent="сеть не отвечает"; state.className="chip bad"; });
 };

 document.getElementById("saveKey").onclick=function(){
   var val = key.value.trim();
   try{localStorage.setItem("tikki_bk",val)}catch(e){}
   paint();
   if(!val){ state.textContent="ключ пустой"; state.className="chip bad"; return; }
   state.textContent="проверяю ключ…"; state.className="chip";
   fetch(FN+"?users=1&key="+encodeURIComponent(val))
     .then(function(r){ return r.json().then(function(j){ return {code:r.status, j:j}; }); })
     .then(function(res){
       if(res.j && res.j.ok){
         state.textContent="ключ верный ✓"; state.className="chip";
         loadNews(); loadUsers(); loadAvatars();
       } else if(res.code===403){
         state.textContent="ключ неверный"; state.className="chip bad";
       } else {
         state.textContent="сервер: "+((res.j&&res.j.error)||res.code); state.className="chip bad";
       }
     })
     .catch(function(){ state.textContent="сеть не отвечает"; state.className="chip bad"; });
 };
 key.addEventListener("change",function(){try{localStorage.setItem("tikki_bk",key.value.trim())}catch(e){} paint();});
 function say(id,t,c){var el=document.getElementById(id);if(!el)return;el.className="msg "+(c||"");el.textContent=t}
 function k(){return key.value.trim()}
 function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

 /* новинки */
 document.getElementById("addNew").onclick=function(){
  var label=document.getElementById("nl").value.trim(),
      title=document.getElementById("nt").value.trim(),
      url=document.getElementById("nu").value.trim();
  if(!k()){say("msgNew","Введите ключ","err");return}
  if(!title){say("msgNew","Нужно название","err");return}
  if(!url){say("msgNew","Нужна ссылка","err");return}
  say("msgNew","Добавляю…");
  fetch(FN+"?news_add=1",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({key:k(),label:label,title:title,url:url})})
  .then(function(r){return r.json()}).then(function(j){
   if(j&&j.ok){say("msgNew","Добавлено ✓","ok");
    document.getElementById("nt").value="";document.getElementById("nu").value="";loadNews()}
   else say("msgNew","Ошибка: "+((j&&j.error)||"?"),"err")})
  .catch(function(){say("msgNew","Сайт не ответил","err")});
 };

 function showUser(idx){
  var u = USERS[idx]; if(!u) return;
  var old = document.getElementById("ucard"); if(old) old.remove();
  var box = document.createElement("div");
  box.id = "ucard"; box.className = "ucard";
  box.innerHTML =
    '<div class="ucard-box">'+
      '<button class="ucard-x" type="button">✕</button>'+
      '<div class="ucard-top">'+
        '<img src="'+SITE+'/img/avatars/av-'+('0'+(u.avatar||1)).slice(-2)+'.png" alt="" onerror="this.style.display=\'none\'">'+
        '<div><div class="ucard-nick">'+esc(u.nick)+'</div>'+
        '<div class="ucard-sub">ID #'+u.id+' · с '+esc(u.since)+(u.tg?' · tg '+esc(u.tg):' · без Telegram')+'</div>'+
        (u.title?'<span class="title-chip">'+esc(u.title)+'</span>':'')+
        (u.hidden?'<span class="hide-chip">скрыт</span>':'')+'</div>'+
      '</div>'+
      '<div class="ucard-about">'+(u.about?esc(u.about):'<i>Описание не заполнено</i>')+'</div>'+
      '<div class="row" style="margin-top:16px">'+
        '<button class="ghost" type="button" id="ucardClose">Закрыть</button>'+
        '<button class="danger" type="button" id="ucardDel">Удалить аккаунт</button>'+
      '</div>'+
    '</div>';
  document.body.appendChild(box);
  box.querySelector(".ucard-x").onclick = function(){ box.remove(); };
  box.querySelector("#ucardClose").onclick = function(){ box.remove(); };
  box.onclick = function(e){ if(e.target === box) box.remove(); };
  box.querySelector("#ucardDel").onclick = function(){
    if(!confirm("Удалить аккаунт «"+u.nick+"»? Комментарии останутся, профиль и избранное исчезнут.")) return;
    fetch(FN+"?user_delete=1",{method:"POST",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({key:k(),id:u.id})}).then(function(r){return r.json()})
    .then(function(j){
      if(j&&j.ok){ box.remove(); say("msgTitle","Аккаунт «"+j.nick+"» удалён","ok"); loadUsers(); }
      else say("msgTitle","Ошибка: "+((j&&j.error)||"?"),"err");
    }).catch(function(){ say("msgTitle","Сайт не ответил","err"); });
  };
 }

 function setVisible(id, hidden){
  if(!k()){say("msgTitle","Введите ключ","err");return}
  fetch(FN+"?user_visibility=1",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({key:k(),id:id,hidden:hidden==="1"})}).then(function(r){return r.json()})
  .then(function(j){
   if(j&&j.ok){ say("msgTitle", j.hidden?"Аккаунт скрыт":"Аккаунт снова виден","ok"); loadUsers(); }
   else say("msgTitle","Ошибка: "+((j&&j.error)||"?"),"err");
  }).catch(function(){say("msgTitle","Сайт не ответил","err")});
 }

 function loadNews(){
  if(!k())return;
  fetch(FN+"?news_list=1&key="+encodeURIComponent(k())).then(function(r){return r.json()}).then(function(j){
   var box=document.getElementById("listNew");
   if(!j||!j.ok||!j.items.length){box.innerHTML='<div class="hint">Пока пусто</div>';return}
   box.innerHTML=j.items.map(function(it){
    return '<div class="item"><div>'+esc(it.label)+' — '+esc(it.title)+'<small>'+esc(it.url)+'</small></div>'+
     '<button data-id="'+it.id+'">Удалить</button></div>'}).join("");
   box.querySelectorAll("button[data-id]").forEach(function(b){
    b.onclick=function(){del(b.getAttribute("data-id"))}});
  }).catch(function(){});
 }
 function del(id){
  fetch(FN+"?news_del=1",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({key:k(),id:id})}).then(function(r){return r.json()})
  .then(function(j){if(j&&j.ok)loadNews()});
 }

 /* аватарки */
 document.getElementById("refreshAv").onclick=loadAvatars;
 function loadAvatars(){
  if(!k())return;
  fetch(FN+"?avatars=1&key="+encodeURIComponent(k())).then(function(r){return r.json()}).then(function(j){
   var box=document.getElementById("listAvatars");
   if(!j||!j.ok||!j.items.length){box.innerHTML='<div class="hint">Новых предложений нет</div>';return}
   box.innerHTML=j.items.map(function(it){
    return '<div class="avline"><img src="${SITE}/img/proposals/'+esc(it.file)+'" alt="">'+
      '<div class="avinfo">#'+it.id+(it.nick?' · '+esc(it.nick):'')+'<small>'+esc(it.date)+'</small></div>'+
      '<button data-act="approve" data-id="'+it.id+'" class="ok">Добавить</button>'+
      '<button data-act="reject" data-id="'+it.id+'" class="no">Нет</button></div>'}).join("");
   box.querySelectorAll("button[data-act]").forEach(function(b){
    b.onclick=function(){actAvatar(b.getAttribute("data-id"), b.getAttribute("data-act"))}});
  }).catch(function(){});
 }
 function actAvatar(id,what){
  say("msgAv","Сохраняю…");
  fetch(FN+"?avatar_act=1",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({key:k(),id:id,what:what})}).then(function(r){return r.json()})
  .then(function(j){
   if(j&&j.ok){ say("msgAv", what==="approve" ? ("Добавлена как av-"+j.n) : "Отклонена","ok"); loadAvatars(); }
   else say("msgAv","Ошибка: "+((j&&j.error)||"?"),"err");
  }).catch(function(){say("msgAv","Сайт не ответил","err")});
 }

 /* звания */
 var USERS=[], USERS_OPEN=false, USERS_ALL=false;
 document.getElementById("toggleUsers").onclick=function(){
  var box=document.getElementById("listUsers");
  USERS_OPEN=!USERS_OPEN; box.hidden=!USERS_OPEN;
  if(USERS_OPEN) paintUsers();
 };
 function paintUsers(){
  var box=document.getElementById("listUsers");
  var n=document.getElementById("usersN");
  if(n) n.textContent = USERS.length ? "("+USERS.length+")" : "";
  if(!USERS.length){box.innerHTML='<div class="hint">Пока нет аккаунтов</div>';return}
  var list = USERS_ALL ? USERS : USERS.slice(0,8);
  box.innerHTML=list.map(function(u){
    return '<div class="item urow" data-uid="'+u.id+'" data-i="'+USERS.indexOf(u)+'"><div>#'+u.id+' '+esc(u.nick)+
      (u.hidden?'<span class="hide-chip">скрыт</span>':'')+
      (u.title?'<span class="title-chip">'+esc(u.title)+'</span>':'')+
      '<small>'+(u.tg?'tg '+u.tg:'без Telegram')+' · с '+u.since+'</small></div>'+
      '<button data-id="'+u.id+'">Выбрать</button>'+
      '<button data-vis="'+(u.hidden?'0':'1')+'" data-uid="'+u.id+'">'+(u.hidden?'Показать':'Скрыть')+'</button></div>'}).join("");
   box.querySelectorAll("button[data-id]").forEach(function(b){
    b.onclick=function(){document.getElementById("tnick").value=b.getAttribute("data-id")}});
   box.querySelectorAll("button[data-vis]").forEach(function(b){
    b.onclick=function(ev){ ev.stopPropagation(); setVisible(b.getAttribute("data-uid"), b.getAttribute("data-vis")); }});
   box.querySelectorAll(".urow").forEach(function(r){
    r.onclick=function(ev){ if(ev.target.closest("button")) return; showUser(parseInt(r.getAttribute("data-i"),10)); }});
  if(!USERS_ALL && USERS.length>8){
    var more=document.createElement("div");
    more.className="hint";
    more.innerHTML='<button class="ghost" type="button" id="usersAll" style="margin-top:8px">Показать все ('+USERS.length+')</button>';
    box.appendChild(more);
    more.querySelector("#usersAll").onclick=function(){ USERS_ALL=true; paintUsers(); };
  }
 }
 function loadUsers(){
   if(!k())return;
   fetch(FN+"?users=1&key="+encodeURIComponent(k())).then(function(r){return r.json()}).then(function(j){
    if(!j || !j.ok){
      var box=document.getElementById("listUsers");
      if(box){ box.hidden=false; box.innerHTML='<div class="hint">Нет доступа: ' + ((j&&j.error)||'проверьте ключ') + '</div>'; }
      var n=document.getElementById("usersN"); if(n) n.textContent="";
      USERS=[]; return;
    }
    USERS = Array.isArray(j.users) ? j.users : [];
    paintUsers();
   }).catch(function(){
     var box=document.getElementById("listUsers");
     if(box){ box.hidden=false; box.innerHTML='<div class="hint">Сеть не отвечает</div>'; }
   });
 }

 document.getElementById("setTitle").onclick=function(){
  var nick=document.getElementById("tnick").value.trim(),
      ttl=document.getElementById("ttl").value.trim();
  if(!k()){say("msgTitle","Введите ключ","err");return}
  if(!nick){say("msgTitle","Введите ник или ID","err");return}
  say("msgTitle","Сохраняю…");
  fetch(FN+"?title_set=1",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({key:k(),nick:/^\d+$/.test(nick)?"":nick,id:/^\d+$/.test(nick)?parseInt(nick,10):0,title:ttl})})
  .then(function(r){return r.json()}).then(function(j){
   if(j&&j.ok) say("msgTitle","Готово: «"+(j.title||"без звания")+"» у "+j.nick,"ok");
   else say("msgTitle","Ошибка: "+((j&&j.error)||"?"),"err");
  }).catch(function(){say("msgTitle","Сайт не ответил","err")});
 };

 /* рассылка */
 document.getElementById("go").onclick=function(){
  var t=document.getElementById("txt").value.trim();
  if(!k()){say("msg","Введите ключ","err");return}
  if(!t){say("msg","Напишите текст","err");return}
  if(!confirm("Отправить всем подписчикам?"))return;
  say("msg","Отправляю…");
  fetch(FN+"?send=1",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({key:k(),text:t})}).then(function(r){return r.json()})
  .then(function(j){if(j&&j.ok)say("msg","Доставлено: "+j.sent+" из "+j.total,"ok");
   else say("msg","Ошибка: "+((j&&j.error)||"?"),"err")});
 };
 document.getElementById("cnt").onclick=function(){
  fetch(FN+"?count=1").then(function(r){return r.text()}).then(function(t){say("msg",t,"ok")});
 };

 if(TOK){
   var kb=document.querySelector(".keybar"); if(kb) kb.hidden=true;
   loadNews(); loadUsers(); loadAvatars();
 } else if(k()){ loadNews(); loadUsers(); loadAvatars(); }
 } catch(err){ trap(String(err && err.stack || err)); }
})();
</script></body></html>`;

/* ================= Telegram API ================= */
async function tg(method, params) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params || {}),
  });
  const j = await res.json().catch(() => null);
  if (!j || !j.ok) {
    const chat = params && params.chat_id ? params.chat_id : 0;
    const why = j ? `${j.error_code} ${j.description || ""}` : "нет ответа";
    await dbg(chat, "tgerr", `${method}: ${why}`.slice(0, 200));
  }
  return j;
}

async function apiCall(payload) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => null);
  return res ? res.json().catch(() => null) : null;
}

const sig = (s) => createHmac("sha256", TOKEN).update(s).digest("hex");

/* ================= Premium Cherry: интеграция в бота ================= */
const PREMIUM_ADMINS = (function () {
  const parts = [String(ADMIN_CHAT || ""), String(process.env.PREMIUM_ADMIN_IDS || "")].join(",").split(",");
  return Array.from(new Set(parts.map(function (x) { return Number(String(x).trim()); }).filter(function (n) { return Number.isInteger(n) && n > 0; })));
})();
const PREMIUM_CONFIG = {
  token: TOKEN,
  adminIds: PREMIUM_ADMINS,
  priceStars: Math.max(1, Number(process.env.PREMIUM_PRICE_STARS || 299) || 299),
  productTitle: "Premium Cherry",
  reservationMinutes: 30,
  sessionTtlMinutes: 30,
  promoDefaultUses: 1,
  promoDefaultDays: 30,
};
const premiumApi = new TelegramApi({ token: TOKEN, apiBase: "https://api.telegram.org" });
const premiumGift = {
  async create(items, createdBy) {
    const j = await apiCall({ action: "prem_gift_create", items: items, createdBy: createdBy, sig: sig("prem_gift_create") });
    return j || { ok: false };
  },
  async list() {
    const j = await apiCall({ action: "prem_gift_list", sig: sig("prem_gift_list") });
    return j || { ok: false };
  },
  async get(code) {
    const j = await apiCall({ action: "prem_gift_get", code: code, sig: sig("prem_gift_get") });
    return j || { ok: false };
  },
  async claim(payload) {
    const j = await apiCall(Object.assign({ action: "prem_gift_claim", sig: sig("prem_gift_claim") }, payload || {}));
    return j || { ok: false };
  },
  async revoke(code) {
    const j = await apiCall({ action: "prem_gift_revoke", code: code, sig: sig("prem_gift_revoke") });
    return j || { ok: false };
  }
};

function premStoreFrom(data) {
  const mem = {
    promos: data && data.promos && typeof data.promos === "object" ? data.promos : {},
    purchases: data && Array.isArray(data.purchases) ? data.purchases : [],
    state: data && data.state && typeof data.state === "object" ? data.state : {},
  };
  return {
    loadPromos: function () { return mem.promos; },
    savePromos: function (v) { mem.promos = (v && typeof v === "object") ? v : {}; },
    loadPurchases: function () { return mem.purchases; },
    savePurchases: function (v) { mem.purchases = Array.isArray(v) ? v : []; },
    loadState: function () { return mem.state; },
    saveState: function (v) { mem.state = (v && typeof v === "object") ? v : {}; },
  };
}

async function premiumLoad() {
  const j = await apiCall({ action: "prem_state", sig: sig("prem_state") });
  if (!j || !j.ok) return null;
  const data = j.data || {};
  const store = premStoreFrom(data);
  const core = new PremiumBotCore({ api: premiumApi, store, config: PREMIUM_CONFIG, logger: console, gift: premiumGift });
  const sess = data.sessions && typeof data.sessions === "object" ? data.sessions : {};
  const map = new Map();
  for (const k of Object.keys(sess)) map.set(Number(k), sess[k]);
  core.sessions = map;
  return { data, store, core };
}

async function premiumFlush(core, store) {
  const sessions = {};
  for (const entry of core.sessions) sessions[String(entry[0])] = entry[1];
  const data = {
    promos: store.loadPromos(),
    purchases: store.loadPurchases(),
    state: store.loadState(),
    sessions,
  };
  const j = await apiCall({ action: "prem_state_set", data, sig: sig("prem_state_set") });
  return !!(j && j.ok);
}

function premiumCommandOf(text) {
  const m = String(text || "").trim().match(/^\/([A-Za-z0-9_]+)(?:@[^\s]+)?(?:\s+([\s\S]*))?$/);
  if (!m) return "";
  const cmd = m[1].toLowerCase();
  if (cmd === "start") {
    const rest = String(m[2] || "").trim().toLowerCase();
    if (rest === "buy" || rest === "premium") return "start_buy";
    return "";
  }
  return cmd;
}

async function premiumMaybe(update) {
  const cb = update.callback_query;
  const msg = update.message;
  let wanted = false;
  let pre = null;
  if (update.pre_checkout_query) {
    wanted = true;
  } else if (cb) {
    const d = String(cb.data || "");
    if (["buy", "cancel", "promo", "clear_promo", "pay"].indexOf(d) >= 0 || d.indexOf("mode:") === 0) wanted = true;
  } else if (msg) {
    if (msg.successful_payment) {
      wanted = true;
    } else if (msg.text) {
      const t = String(msg.text).trim();
      if (t.charAt(0) === "/") {
        const cmd = premiumCommandOf(t);
        if (cmd === "start_buy" || ["buy", "premium", "promo", "orders", "sales", "promo_new", "promo_list", "promo_del", "promo_reset", "retry", "cancel"].indexOf(cmd) >= 0) wanted = true;
      } else if (!msg.chat || !msg.chat.type || msg.chat.type === "private") {
        pre = await premiumLoad();
        if (pre && msg.from && pre.core.getSession(msg.from.id)) wanted = true;
      }
    }
  }
  if (!wanted) return false;
  const loaded = pre || await premiumLoad();
  if (!loaded) {
    if (msg && msg.chat && msg.chat.id) {
      try { await tg("sendMessage", { chat_id: msg.chat.id, text: "Premium временно недоступен, попробуйте позже." }); } catch (e) {}
    }
    return true;
  }
  try {
    await loaded.core.handleUpdate(update);
  } catch (e) {
    const chat = msg && msg.chat ? msg.chat.id : (cb && cb.message && cb.message.chat ? cb.message.chat.id : 0);
    try { await dbg(chat, "prem", String(e && e.message || e).slice(0, 200)); } catch (e2) {}
  }
  try { await premiumFlush(loaded.core, loaded.store); } catch (e) {}
  return true;
}

/* --- подписчики --- */
async function register(chat, username) {
  await apiCall({ action: "tg_sub", chat_id: String(chat), username: username || "", sig: sig("sub|" + chat) });
}
async function subsList() {
  const j = await apiCall({ action: "tg_subs", sig: sig("list") });
  return j && j.ok && Array.isArray(j.ids) ? j.ids : [];
}

/* --- новинки --- */
async function newsList() {
  const j = await apiCall({ action: "news_list", sig: sig("news_list") });
  return j && j.ok && Array.isArray(j.items) ? j.items : [];
}
async function newsAdd(label, title, url) {
  return apiCall({ action: "news_add", label, title, url, sig: sig("news_add") });
}
async function newsDel(id) {
  return apiCall({ action: "news_del", id: String(id), sig: sig("news_del") });
}

/* --- память о своих сообщениях (для самоочистки) --- */
async function dbg(chat, kind, info) {
  try {
    await apiCall({ action: "dbg", chat_id: String(chat || 0), kind: String(kind || ""), info: String(info || ""), sig: sig("dbg") });
  } catch (e) {}
}

/* свои сообщения копим в памяти запроса, в базу пишем одним вызовом в конце */
let pendingIds = [];

async function remember(chat, resp) {
  const mid = resp && resp.ok && resp.result && resp.result.message_id;
  if (mid) pendingIds.push(String(mid));
}

async function flushLogs(chat) {
  if (!pendingIds.length) return;
  const list = pendingIds.join(",");
  pendingIds = [];
  await apiCall({ action: "tg_logs", chat_id: String(chat), ids: list, sig: sig("logs|" + chat + "|" + list) });
}

/* один вызов к сайту: подписчик + список старых сообщений бота */
async function dropSub(chat) {
  await apiCall({ action: "tg_sub_del", chat_id: String(chat), sig: sig("subdel|" + chat) });
}

async function hello(chat, username) {
  const j = await apiCall({
    action: "tg_hello",
    chat_id: String(chat),
    username: username || "",
    sig: sig("hello|" + chat),
  });
  return j && j.ok && Array.isArray(j.ids) ? j.ids : [];
}

async function purgeOld(chat) {
  const ids = await hello(chat, "");
  for (const id of ids) {
    await tg("deleteMessage", { chat_id: chat, message_id: id });
  }
}

/* ================= контент бота ================= */
let EP_CACHE = null;
async function episodes() {
  if (EP_CACHE) return EP_CACHE;
  try {
    const r = await fetch(SITE + "/episodes.json?ts=" + Date.now());
    if (r.ok) EP_CACHE = await r.json();
  } catch (e) {}
  return EP_CACHE || {};
}

// клавиатура со списком сезонов
async function seasonKeyboard() {
  const ep = await episodes();
  const order = ["s1","s2","s3","s4","s5","s6","s7","sp","ch","mv","tk"];
  const rows = [];
  let row = [];
  for (const key of order) {
    const d = ep[key]; if (!d) continue;
    row.push({ text: d.label || key, callback_data: "sz:" + key });
    if (row.length === 3) { rows.push(row); row = []; }
  }
  if (row.length) rows.push(row);
  rows.push([{ text: "← В меню", callback_data: "sz:back" }]);
  return { inline_keyboard: rows };
}

// клавиатура с сериями выбранного сезона
async function episodeKeyboard(key) {
  const ep = await episodes();
  const d = ep[key];
  if (!d) return null;
  const rows = [];
  let row = [];
  d.titles.forEach((t, idx) => {
    row.push({ text: String(idx + 1), callback_data: "ep:" + key + ":" + idx });
    if (row.length === 5) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  rows.push([{ text: "← Сезоны", callback_data: "sz:list" }]);
  return { inline_keyboard: rows };
}

const SHARE_TEXT = "Смотри «Леди Баг и Супер-Кот» без рекламы — все сезоны, спецэпизоды и фильм:";
const SHARE_URL = "https://t.me/share/url?url=" + encodeURIComponent(SITE) + "&text=" + encodeURIComponent(SHARE_TEXT);


/* языки бота: ru / en / uk */
const L10N = {
  ru: {
    new: "🆕 Что нового", watch: "▶ Смотреть серии", s7: "7 сезон", chibi: "Чиби",
    specials: "Спецэпизоды", movie: "Фильм", login: "🔑 Войти на сайт",
    pick: "🎬 Выбрать серию", share: "💌 Рассказать другу",
    hello: "Смотри «Леди Баг и Супер-Кот» без рекламы — все сезоны, спецэпизоды и фильм:",
    hint: "Кнопки ниже ведут сразу в нужный раздел. А «🆕 Что нового» покажет свежие серии.",
    pickseason: "Выбери сезон — покажу серии:", main: "Главное меню:",
    noseason: "Не нашёл этот сезон.", pickep: " — выбери серию:", open: "▶ Смотреть",
    newtitle: "🆕 Что нового на сайте", nonew: "Пока новинок нет.",
    logininfo: "Вход на сайт: получи код в окне входа и пришли его сюда — войдёшь без пароля.",
    done: "Готово ✨ Возвращайтесь на сайт — вы уже вошли в аккаунт.",
    opensite: "▶ Открыть сайт", owner: "Это команда владельца.",
    sharetext: "Смотри «Леди Баг и Супер-Кот» без рекламы — все сезоны, спецэпизоды и фильм:"
  },
  en: {
    new: "🆕 What's new", watch: "▶ Watch episodes", s7: "Season 7", chibi: "Chibi",
    specials: "Specials", movie: "Movie", login: "🔑 Sign in to the site",
    pick: "🎬 Pick an episode", share: "💌 Tell a friend",
    hello: "Watch Miraculous Ladybug ad-free — all seasons, specials and the movie:",
    hint: "The buttons below jump straight to a section. And “🆕 What's new” shows fresh episodes.",
    pickseason: "Pick a season and I'll show the episodes:", main: "Main menu:",
    noseason: "I couldn't find that season.", pickep: " — pick an episode:", open: "▶ Watch",
    newtitle: "🆕 What's new on the site", nonew: "Nothing new yet.",
    logininfo: "Site sign-in: get the code in the login window and send it here — you'll get in without a password.",
    done: "Done ✨ Head back to the site — you're signed in.",
    opensite: "▶ Open the site", owner: "That's the owner's command.",
    sharetext: "Watch Miraculous Ladybug ad-free — all seasons, specials and the movie:"
  },
  uk: {
    new: "🆕 Що нового", watch: "▶ Дивитися серії", s7: "7 сезон", chibi: "Чібі",
    specials: "Спецепізоди", movie: "Фільм", login: "🔑 Увійти на сайт",
    pick: "🎬 Обрати серію", share: "💌 Розповісти другу",
    hello: "Дивіться «Леді Баг і Супер-Кіт» без реклами — усі сезони, спецепізоди та фільм:",
    hint: "Кнопки нижче ведуть одразу в потрібний розділ. А «🆕 Що нового» покаже свіжі серії.",
    pickseason: "Обери сезон — покажу серії:", main: "Головне меню:",
    noseason: "Не знайшов цей сезон.", pickep: " — обери серію:", open: "▶ Дивитися",
    newtitle: "🆕 Що нового на сайті", nonew: "Поки новинок немає.",
    logininfo: "Вхід на сайт: отримай код у вікні входу й надішли його сюди — увійдеш без пароля.",
    done: "Готово ✨ Повертайтеся на сайт — ви вже увійшли в акаунт.",
    opensite: "▶ Відкрити сайт", owner: "Це команда власника.",
    sharetext: "Дивіться «Леді Баг і Супер-Кіт» без реклами — усі сезони, спецепізоди та фільм:"
  }
};
let CUR_LANG = "ru";
/* выбор языка, сделанный вручную (живёт, пока живёт инстанс) */
const LANG_PICK = new Map();

/* группы языков: кому понятен русский / английский / украинский */
const LANG_GROUPS = {
  uk: ["uk"],
  ru: ["ru","be","kk","ky","uz","tg","tk","az","hy","ka","mo","ab","os","ce","cv","ba","tt","sah","udm","kv","mhr","myv"],
  en: []   // всё остальное -> международный английский
};

function langOf(u){
  // у обновления язык лежит либо в message.from, либо в callback_query.from
  var f = (u && ((u.message && u.message.from) || (u.callback_query && u.callback_query.from))) || null;
  var id = f && f.id;
  if(id && LANG_PICK.has(id)) return LANG_PICK.get(id);

  var c = String((f && f.language_code) || "").toLowerCase();
  if(!c) return "en";                       // язык не указан -> английский

  for(var k in LANG_GROUPS){
    if(LANG_GROUPS[k].indexOf(c) !== -1) return k;
  }
  if(c.indexOf("uk") === 0) return "uk";
  if(c.indexOf("be") === 0) return "ru";
  if(c.indexOf("ru") === 0) return "ru";
  if(c.indexOf("en") === 0) return "en";
  return "en";                              // любой кастомный/редкий -> английский
}
function B(key){
  var row = L10N[CUR_LANG] || L10N.ru;
  return row[key] || L10N.ru[key] || key;
}

function mainKeyboard(){
  return {
  inline_keyboard: [
    [{ text: B("new"), callback_data: "new" }],
    [{ text: B("watch"), url: SITE }],
    [
      { text: B("s7"), url: SITE + "/#play/s7/1" },
      { text: B("chibi"), url: SITE + "/#play/ch/1" },
    ],
    [
      { text: B("specials"), url: SITE + "/#play/sp/1" },
      { text: B("movie"), url: SITE + "/#play/mv/1" },
    ],
    [{ text: "⭐ Premium Cherry", url: "https://t.me/tikkihelperBot?start=buy" }],
    [{ text: B("login"), url: SITE + "/#login" }],
    [{ text: B("pick"), callback_data: "sz:list" }],
    [{ text: B("share"), url: SHARE_URL }],
  ],
  };
}

const WELCOME = {
  ru: (f) => `Привет, ${f}! Я Тикки, квами созидания ✨\n\nЖиву на kingdom-of-miracle.ru: там все серии «Леди Баг и Супер-Кот» — 7 сезонов, спецэпизоды, фильм и 63 чиби.\n\nКнопки ниже ведут сразу в нужный раздел. А «🆕 Что нового» покажет свежие серии.`,
  en: (f) => `Hi ${f}! I'm Tikki, the kwami of creation ✨\n\nkingdom-of-miracle.ru has every Miraculous Ladybug episode — 7 seasons, specials, the movie and 63 chibi shorts.\n\nThe buttons below jump straight to a section. And “🆕 What's new” shows fresh episodes.`,
  uk: (f) => `Привіт, ${f}! Я Тіккі, квамі створення ✨\n\nЖиву на kingdom-of-miracle.ru: там усі серії «Леді Баг і Супер-Кіт» — 7 сезонів, спецепізоди, фільм і 63 чібі.\n\nКнопки нижче ведуть одразу в потрібний розділ. А «🆕 Що нового» покаже свіжі серії.`
};
const welcome = (first) => (WELCOME[CUR_LANG] || WELCOME.ru)(first);

async function sendPhotoOr(chat, photo, caption, keyboard) {
  const params = { chat_id: chat, photo, caption: (caption || "").slice(0, 1024) };
  if (keyboard) params.reply_markup = keyboard;
  let r = await tg("sendPhoto", params);
  if (!(r && r.ok)) {
    r = await tg("sendMessage", { chat_id: chat, text: caption, reply_markup: keyboard });
  }
  await remember(chat, r);
  return r;
}

function thumbFor(url) {
  if (!url) return WELCOME_IMG;
  const m = String(url).match(/#play\/([a-z]+)\/(\d+)/i);
  if (!m) return WELCOME_IMG;
  const id = m[1].toLowerCase() + "-" + ("0" + m[2]).slice(-2);
  return SITE + "/img/thumbs/" + id + ".jpg";
}

async function sendNew(chat) {
  const items = await newsList();
  if (items.length) {
    const lines = items.slice(0, 8).map((it, i) => `${i + 1}. ${it.label} — «${it.title}»`);
    const rows = items.slice(0, 8)
      .filter((it) => /^https?:\/\//i.test(String(it.url || "")))
      .map((it) => [{ text: "▶ " + it.title, url: it.url }]);
    rows.push([{ text: "⬅ Назад", callback_data: "back" }]);
    const top = items[0];
    const cover = thumbFor(top && top.url);
    await sendPhotoOr(chat, cover, B("newtitle"), null);
    const r = await tg("sendMessage", { chat_id: chat, text: lines.join("\n"), reply_markup: { inline_keyboard: rows } });
    await remember(chat, r);
    return;
  }

  // если свой список пуст — берём new.json с сайта
  const res = await fetch(SITE + "/new.json?t=" + Date.now()).catch(() => null);
  const data = res && res.ok ? await res.json().catch(() => null) : null;
  if (!data || !Array.isArray(data.items) || !data.items.length) {
    const r = await tg("sendMessage", { chat_id: chat, text: B("nonew") + " " + SITE, reply_markup: mainKeyboard() });
    await remember(chat, r);
    return;
  }
  const lines = data.items.map((it, i) => `${i + 1}. ${it.label} — «${it.title}»`);
  const rows = data.items.map((it) => [{ text: "▶ " + it.title, url: SITE + it.url }]);
  rows.push([{ text: "⬅ Назад", callback_data: "back" }]);
  const top = data.items[0];
  await sendPhotoOr(chat, SITE + "/img/thumbs/" + top.id + ".jpg", `🆕 Что нового · ${data.updated}`, null);
  const r = await tg("sendMessage", { chat_id: chat, text: lines.join("\n"), reply_markup: { inline_keyboard: rows } });
  await remember(chat, r);
}

async function confirmCode(code, tgId, nickname) {
  return apiCall({ action: "tg_link", code, tg_id: tgId, nickname, sig: sig(code + "|" + tgId) });
}

async function broadcast(text) {
  const ids = await subsList();
  let sent = 0, failed = 0;
  for (const id of ids) {
    const r = await tg("sendMessage", { chat_id: id, text, reply_markup: mainKeyboard() });
    if (r && r.ok) { sent++; pendingIds = []; await remember(id, r); await flushLogs(id); } else failed++;
    await new Promise((res) => setTimeout(res, 40));
  }
  return { ok: true, total: ids.length, sent, failed };
}

/* ================= обработчик ================= */
async function handle(req, res) {
  const q = req.query || {};
  const body = typeof req.body === "string" ? (() => { try { return JSON.parse(req.body || "{}"); } catch (e) { return {}; } })() : req.body || {};

  try{ CUR_LANG = langOf(body); }catch(e){}

  if (q.page === "broadcast" || q.page === "admin") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(PAGE);
  }

  if (q.dbg_last) {
    const j = await apiCall({ action: "dbg_last", sig: sig("dbg_last") });
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    let out = "Последние события\n\n";
    if (j && j.ok) {
      for (const r of j.rows) out += `${r.ts} | chat ${r.chat} | ${r.kind} | ${r.info}\n`;
    } else {
      out += "нет данных: " + JSON.stringify(j);
    }
    return res.status(200).send(out);
  }

  if (q.diag) {
    const j = await apiCall({ action: "diag", sig: sig("diag") });
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    let out = "Диагностика\n\n";
    if (j && j.ok && j.tables) {
      for (const [k, v] of Object.entries(j.tables)) out += `${k}: ${v}\n`;
      if (j.tables.users_test) out += `\nusers_test: ${j.tables.users_test}\n`;
      const u = await apiCall({ action: "users_list", sig: sig("users_list") });
      if (u && u.ok && Array.isArray(u.users)) {
        out += `users_list: ${u.users.length} шт., первый: ${u.users[0] ? u.users[0].nick : "нет"}\n`;
      } else {
        out += `users_list: ОШИБКА ${JSON.stringify(u)}\n`;
      }
    } else {
      out += "Ошибка: " + JSON.stringify(j) + "\n";
    }
    return res.status(200).send(out);
  }

  if (q.setup) {
    const host = req.headers.host;
    const url = `https://${host}/api/bot`;
    const me = await tg("getMe");
    const hook = await tg("setWebhook", { url, allowed_updates: ["message", "callback_query", "pre_checkout_query"] });
    const cmds = await tg("setMyCommands", {
      commands: [
        { command: "start", description: "Главное меню" },
        { command: "new", description: "Что нового на сайте" },
        { command: "site", description: "Ссылка на сайт" },
        { command: "help", description: "Что умеет бот" },
        { command: "id", description: "Мой chat_id для уведомлений" },
        { command: "lang", description: "Сменить язык / Change language" },
        { command: "buy", description: "Купить Premium Cherry" },
        { command: "orders", description: "Мои заказы и коды" },
        { command: "redeem", description: "Подарочный код" },
      ],
    });
    const info = await tg("getWebhookInfo");
    const tokInfo = TOKEN ? `задан, ${TOKEN.length} символов, ${TOKEN.slice(0, 4)}…${TOKEN.slice(-4)}` : "НЕ ЗАДАН";
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.status(200).send(
      `Вебхук: ${url}\n` +
      `TG_TOKEN: ${tokInfo}\n` +
      `BROADCAST_KEY: ${BROADCAST_KEY ? `задан, ${BROADCAST_KEY.length} символов, начало ${BROADCAST_KEY.slice(0,3)}…` : "НЕ ЗАДАН"}\n` +
      `Админка: https://${host}/api/bot?page=admin\n` +
      `getMe: ${JSON.stringify(me)}\n` +
      `setWebhook: ${JSON.stringify(hook)}\n` +
      `setMyCommands: ${JSON.stringify(cmds)}\n` +
      `BUILD: bot-45\n` +
      `getWebhookInfo: ${JSON.stringify(info)}\n`
    );
  }

  /* ---- доступ в админку: по ключу или по токену из бота ---- */
  let tokenOk = false;
  if (body.t || q.t) {
    const cand = String(body.t || q.t || "");
    const r = await apiCall({ action: "admintok_ok", token: cand });
    tokenOk = !!(r && r.ok);
  }

  const adminOk = tokenOk || (BROADCAST_KEY && body.key === BROADCAST_KEY);

  if (q.notify) {
    const expect = createHmac("sha256", TOKEN).update("notify").digest("hex");
    if (!TOKEN || body.sig !== expect) return res.status(403).json({ ok: false, error: "Подпись не совпала" });
    const text = String(body.text || "").slice(0, 900);
    const to = String(body.chat_id || "").replace(/\D/g, "") || ADMIN_CHAT;
    if (!to) return res.status(200).json({ ok: false, error: "Некуда отправлять" });
    const r = await tg("sendMessage", { chat_id: to, text, disable_web_page_preview: true });
    return res.status(200).json({ ok: !!(r && r.ok) });
  }

  if (q.avatars) {
    if (!tokenOk && (!BROADCAST_KEY || q.key !== BROADCAST_KEY)) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await apiCall({ action: "avatars_list", sig: sig("avatars_list") });
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }

  if (q.avatar_act) {
    if (!adminOk) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await apiCall({ action: "avatars_act", id: String(body.id || ""), what: String(body.what || ""), sig: sig("avatars_act") });
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }

  if (q.user_delete) {
    if (!adminOk) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await apiCall({ action: "user_delete", id: String(body.id || ""), sig: sig("user_delete") });
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }

  if (q.user_visibility) {
    if (!adminOk) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await apiCall({ action: "user_visibility", id: String(body.id || ""), hidden: body.hidden ? 1 : 0, sig: sig("user_visibility") });
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }

  if (q.users) {
    if (!tokenOk && (!BROADCAST_KEY || q.key !== BROADCAST_KEY)) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await apiCall({ action: "users_list", sig: sig("users_list") });
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }

  if (q.title_set) {
    if (!adminOk) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await apiCall({
      action: "title_set",
      nick: String(body.nick || "").trim(),
      title: String(body.title || "").trim(),
      sig: sig("title_set"),
    });
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }

  if (q.news_add) {
    if (!adminOk) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await newsAdd(body.label || "", body.title || "", body.url || "");
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }
  if (q.news_del) {
    if (!adminOk) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const r = await newsDel(body.id);
    return res.status(200).json(r || { ok: false, error: "Сервер не ответил" });
  }
  if (q.news_list) {
    if (!tokenOk && (!BROADCAST_KEY || q.key !== BROADCAST_KEY)) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    return res.status(200).json({ ok: true, items: await newsList() });
  }
  if (q.send) {
    if (!adminOk) return res.status(403).json({ ok: false, error: "Неверный ключ" });
    const text = (body.text || "").trim();
    if (!text) return res.status(400).json({ ok: false, error: "Пустой текст" });
    return res.status(200).json(await broadcast(text.slice(0, 4000)));
  }
  if (q.keycheck) {
    const cand = String(q.keycheck);
    const ok = !!BROADCAST_KEY && cand === BROADCAST_KEY;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.status(200).send(ok ? "СОВПАДАЕТ" : "не совпадает (длина ввода " + cand.length + ", ключа " + BROADCAST_KEY.length + ")");
  }

  if (q.count) {
    const ids = await subsList();
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.status(200).send(`Подписчиков: ${ids.length}`);
  }

  /* ---- обновления от Telegram ---- */
  const update = body;

  try {
    if (await premiumMaybe(update)) return res.status(200).send("ok");
  } catch (e) {
    try { await dbg(0, "prem", String(e && e.message || e).slice(0, 200)); } catch (e2) {}
  }

  const cb = update.callback_query;
  if (cb) {
    try { await tg("answerCallbackQuery", { callback_query_id: cb.id }); } catch (e) {}
    const chat = cb.message && cb.message.chat ? cb.message.chat.id : null;
    if (chat) {
      pendingIds = [];
      const oldIds = await hello(chat, cb.from && cb.from.username);
      for (const id of oldIds) await tg("deleteMessage", { chat_id: chat, message_id: id });
      if (String(cb.data).indexOf("lang:") === 0) {
      const pick = String(cb.data).split(":")[1];
      if (L10N[pick]) {
        const from = cb.from || null;
        if (from && from.id) LANG_PICK.set(from.id, pick);
        CUR_LANG = pick;
        await tg("answerCallbackQuery", { callback_query_id: cb.id });
        await tg("editMessageText", {
          chat_id: chat,
          message_id: cb.message && cb.message.message_id,
          text: B("hello"),
          reply_markup: mainKeyboard()
        });
        return res.status(200).send("ok");
      }
    }

if (cb.data === "sz:list") {
        const kb = await seasonKeyboard();
        const r = await tg("sendMessage", { chat_id: chat, text: B("pickseason"), reply_markup: kb });
        await remember(chat, r);
      } else if (cb.data === "sz:back") {
        const r = await tg("sendMessage", { chat_id: chat, text: B("main"), reply_markup: mainKeyboard() });
        await remember(chat, r);
      } else if (String(cb.data).indexOf("sz:") === 0) {
        const key = String(cb.data).slice(3);
        const ep = await episodes();
        const d = ep[key];
        if (!d) { const r = await tg("sendMessage", { chat_id: chat, text: B("noseason") }); await remember(chat, r); }
        else {
          const kb = await episodeKeyboard(key);
          const r = await tg("sendMessage", { chat_id: chat, text: (d.label || key) + B("pickep"), reply_markup: kb });
          await remember(chat, r);
        }
      } else if (String(cb.data).indexOf("ep:") === 0) {
        const parts = String(cb.data).split(":");
        const key = parts[1], idx = parseInt(parts[2], 10);
        const ep = await episodes();
        const d = ep[key];
        const title = d && d.titles[idx] ? d.titles[idx] : String(idx + 1) + " серия";
        const link = SITE + "/#play/" + key + "/" + (idx + 1);
        const r = await tg("sendMessage", {
          chat_id: chat,
          text: (d ? (d.label || key) : key) + " · " + (idx + 1) + " серия\n" + title,
          reply_markup: { inline_keyboard: [[{ text: B("open"), url: link }], [{ text: "← Серии", callback_data: "sz:" + key }]] },
        });
        await remember(chat, r);
      } else if (cb.data === "new") await sendNew(chat);
      else if (String(cb.data).indexOf("av:") === 0) {
        const parts = String(cb.data).split(":");
        const what = parts[1], id = parts[2];
        const r = await apiCall({ action: "avatars_act", id: id, what: what, sig: sig("avatars_act") });
        const txt = (r && r.ok)
          ? (what === "approve" ? "✅ Добавлена как av-" + r.n : "❌ Отклонена")
          : "Ошибка: " + ((r && r.error) || "?");
        try {
          await tg("editMessageCaption", {
            chat_id: chat, message_id: cb.message.message_id,
            caption: (cb.message.caption || "") + "\n\n" + txt,
          });
        } catch (e) { await tg("sendMessage", { chat_id: chat, text: txt }); }
      }
      else if (cb.data === "back") await sendPhotoOr(chat, WELCOME_IMG, welcome(cb.from && cb.from.first_name || "друг"), mainKeyboard());
      await flushLogs(chat);
    }
    return res.status(200).send("ok");
  }

  const msg = update.message;
  if (!msg || !msg.chat) return res.status(200).send("ok");

  const chat = msg.chat.id;
  const first = (msg.from && msg.from.first_name) || "друг";
  const text = (msg.text || "").trim();

  pendingIds = [];
  // один вызов: подписчик + список старых сообщений бота
  const oldIds = await hello(chat, msg.from && msg.from.username);
  for (const id of oldIds) await tg("deleteMessage", { chat_id: chat, message_id: id });

  let payload = "";
  if (/^\/start\s+/.test(text)) payload = text.split(/\s+/)[1] || "";
  else if (/^[A-Za-z2-9]{6,8}$/.test(text)) payload = text;

  if (payload && payload.toLowerCase() === "bcast") {
    // рассылка, подготовленная в веб-админке
    if (!ADMIN_CHAT || String(chat) !== String(ADMIN_CHAT)) {
      const r0 = await tg("sendMessage", { chat_id: chat, text: B("owner") });
      await remember(chat, r0);
      return res.status(200).send("ok");
    }
    const taken = await apiCall({ action: "bcast_take", sig: sig("bcast_take") });
    const txt = taken && taken.ok ? String(taken.text || "") : "";
    if (!txt) {
      const r0 = await tg("sendMessage", { chat_id: chat, text: "Нет готовой рассылки. Сначала нажми «Отправить всем» в админке." });
      await remember(chat, r0);
      return res.status(200).send("ok");
    }
    const ids = await subsList();
    let sent = 0, failed = 0; const reasons = [];
    for (const id of ids) {
      const r = await tg("sendMessage", { chat_id: id, text: txt, reply_markup: mainKeyboard() });
      if (r && r.ok) sent++;
      else {
        failed++;
        const d = String((r && r.description) || "");
        reasons.push((r && r.error_code ? r.error_code + " " : "") + d);
        if (r && r.error_code === 403 || /blocked|not found|deactivated/i.test(d)) await dropSub(id);
      }
      await new Promise((res2) => setTimeout(res2, 40));
    }
    const why = reasons.length ? "\nПричины: " + reasons.slice(0, 3).join("; ") : "";
    const r2 = await tg("sendMessage", { chat_id: chat, text: "Рассылка: доставлено " + sent + " из " + ids.length + (failed ? " (ошибок " + failed + ")" : "") + why });
    await remember(chat, r2);
    return res.status(200).send("ok");
  }

  if (payload) {
    const code = payload.toUpperCase();
    const r = await confirmCode(code, String(msg.from.id), (msg.from.username || first || "").slice(0, 64));
    const sent = r && r.ok
      ? await tg("sendMessage", {
          chat_id: chat,
          text: B("done"),
          reply_markup: { inline_keyboard: [[{ text: B("opensite"), url: SITE }]] },
        })
      : await tg("sendMessage", {
          chat_id: chat,
          text: "Не получилось: код не найден или истёк (он живёт 15 минут).\nНажмите «🔑 Войти на сайт» и получите новый.",
          reply_markup: mainKeyboard(),
        });
    await remember(chat, sent);
    await flushLogs(chat);
    return res.status(200).send("ok");
  }

  if (text === "/admin") {
    if (!ADMIN_CHAT || String(chat) !== String(ADMIN_CHAT)) {
      const r0 = await tg("sendMessage", { chat_id: chat, text: B("owner") });
      await remember(chat, r0);
      return res.status(200).send("ok");
    }
    const t = await apiCall({ action: "admintok_new", sig: sig("admintok_new") });
    if (t && t.ok && t.token) {
      const base = `https://${req.headers.host}/api/bot?page=admin`;
      const link = BROADCAST_KEY ? base + "&k=" + encodeURIComponent(BROADCAST_KEY) : base + "&t=" + t.token;
      const r = await tg("sendMessage", {
        chat_id: chat,
        text: "Ссылка в админку (уже с доступом):\n" + link + "\n\nЕсли в админке просит ключ — вот он:\n" + (BROADCAST_KEY || t.token) + "\n\nВставь его в поле «Код из бота» и нажми «Войти».",
        reply_markup: { inline_keyboard: [[{ text: "Открыть админку", url: link }]] },
      });
      await remember(chat, r);
      if (BROADCAST_KEY) {
        const r2 = await tg("sendMessage", { chat_id: chat, text: BROADCAST_KEY });
        await remember(chat, r2);
      }
    } else {
      const r = await tg("sendMessage", { chat_id: chat, text: "Не получилось выдать доступ: " + JSON.stringify(t) });
      await remember(chat, r);
    }
    return res.status(200).send("ok");
  }

  if (text.indexOf("/send") === 0) {
    if (!ADMIN_CHAT || String(chat) !== String(ADMIN_CHAT)) {
      const r0 = await tg("sendMessage", { chat_id: chat, text: B("owner") });
      await remember(chat, r0); return res.status(200).send("ok");
    }
    const body = text.replace(/^\/send\s*/, "").trim();
    if (!body) {
      const r0 = await tg("sendMessage", { chat_id: chat, text: "Напиши так:\n/send Привет! Вышла новая серия — заходи на сайт" });
      await remember(chat, r0); return res.status(200).send("ok");
    }
    const ids = await subsList();
    let sent = 0, failed = 0; const reasons2 = [];
    for (const id of ids) {
      const r = await tg("sendMessage", { chat_id: id, text: body, reply_markup: mainKeyboard() });
      if (r && r.ok) sent++;
      else {
        failed++;
        const d = String((r && r.description) || "");
        reasons2.push((r && r.error_code ? r.error_code + " " : "") + d);
        if (r && r.error_code === 403 || /blocked|not found|deactivated/i.test(d)) await dropSub(id);
      }
      await new Promise((res2) => setTimeout(res2, 40));
    }
    const why2 = reasons2.length ? "\nПричины: " + reasons2.slice(0, 3).join("; ") : "";
    const r2 = await tg("sendMessage", { chat_id: chat, text: "Рассылка: доставлено " + sent + " из " + ids.length + (failed ? " (ошибок " + failed + ")" : "") + why2 });
    await remember(chat, r2);
    return res.status(200).send("ok");
  }

  if (text === "/pending") {
    if (!ADMIN_CHAT || String(chat) !== String(ADMIN_CHAT)) { const r0 = await tg("sendMessage", { chat_id: chat, text: B("owner") }); await remember(chat, r0); return res.status(200).send("ok"); }
    const j = await apiCall({ action: "avatars_list", sig: sig("avatars_list") });
    const list = (j && j.ok && Array.isArray(j.items)) ? j.items : [];
    if (!list.length) { const r0 = await tg("sendMessage", { chat_id: chat, text: "Новых предложений нет." }); await remember(chat, r0); return res.status(200).send("ok"); }
    for (const it of list.slice(0, 8)) {
      const cap = "Аватарка #" + it.id + (it.nick ? " · " + it.nick : "") + "\n" + it.date;
      const r = await tg("sendPhoto", {
        chat_id: chat, photo: SITE + "/img/proposals/" + it.file, caption: cap,
        reply_markup: { inline_keyboard: [[
          { text: "✅ Добавить", callback_data: "av:approve:" + it.id },
          { text: "❌ Нет", callback_data: "av:reject:" + it.id },
        ]] },
      });
      if (!(r && r.ok)) await tg("sendMessage", { chat_id: chat, text: cap + "\n(файл: " + it.file + ")" });
    }
    return res.status(200).send("ok");
  }

  if (text === "/accounts") {
    if (!ADMIN_CHAT || String(chat) !== String(ADMIN_CHAT)) { const r0 = await tg("sendMessage", { chat_id: chat, text: B("owner") }); await remember(chat, r0); return res.status(200).send("ok"); }
    const j = await apiCall({ action: "users_list", sig: sig("users_list") });
    const list = (j && j.ok && Array.isArray(j.users)) ? j.users : [];
    const lines = list.slice(0, 25).map(u => "#" + u.id + " " + u.nick + (u.title ? " ★" : "") + (u.hidden ? " (скрыт)" : "") + (u.tg ? "" : " · без tg"));
    const r = await tg("sendMessage", { chat_id: chat, text: "Аккаунтов: " + list.length + "\n\n" + lines.join("\n") });
    await remember(chat, r);
    return res.status(200).send("ok");
  }

  if (text === "/id") {
    const isOwner = ADMIN_CHAT && String(chat) === String(ADMIN_CHAT);
    const msg = isOwner
      ? "Ваш chat_id: " + chat + "\n\nЭто ID владельца: он уже вписан в ADMIN_CHAT_ID, сюда приходят уведомления о комментариях."
      : "Ваш ID: " + chat + "\n\nОн нужен, чтобы бот присылал уведомления о ответах на ваши комментарии. Ничего вводить не надо — просто оставьте этот чат открытым.";
    const r = await tg("sendMessage", { chat_id: chat, text: msg });
    await remember(chat, r);
    return res.status(200).send("ok");
  }

  if (text === "/lang" || text === "язык" || text === "language") {
    const r = await tg("sendMessage", {
      chat_id: chat,
      text: "Язык бота / Bot language / Мова бота:",
      reply_markup: { inline_keyboard: [[
        { text: "Русский", callback_data: "lang:ru" },
        { text: "English", callback_data: "lang:en" },
        { text: "Українська", callback_data: "lang:uk" }
      ]] }
    });
    await remember(chat, r);
    return res.status(200).send("ok");
  }

  if (text === "/start" || text === "start" || text === "") {
    await sendPhotoOr(chat, WELCOME_IMG, welcome(first), mainKeyboard());
  } else if (text === "/new" || text === "/новое") {
    await sendNew(chat);
  } else if (text === "/help" || text === "/помощь" || text === "помощь") {
    const r = await tg("sendMessage", {
      chat_id: chat,
      text: "Что я умею:\n\n" +
        "/start — меню с кнопками\n" +
        "/new — что нового на сайте\n" +
        "/site — ссылка на сайт\n" +
        "/help — эта справка\n\n" +
        B("logininfo"),
      reply_markup: mainKeyboard(),
    });
    await remember(chat, r);
  } else if (text === "/site" || text === "сайт" || text.toLowerCase() === "site") {
    const r = await tg("sendMessage", { chat_id: chat, text: `Все серии, спецэпизоды, фильм и 63 чиби — тут:\n${SITE}`, reply_markup: mainKeyboard() });
    await remember(chat, r);
  } else {
    const r = await tg("sendMessage", {
      chat_id: chat,
      text: "Я Тикки. Команды: /start — меню, /new — что нового, /site — ссылка, /help — справка.\nДля входа: получи код на сайте и пришли его сюда.",
      reply_markup: mainKeyboard(),
    });
    await remember(chat, r);
  }

  await flushLogs(chat);
  return res.status(200).send("ok");
}

export default async function handler(req, res) {
  try {
    return await handle(req, res);
  } catch (e) {
    const text = "Ошибка: " + (e && e.message ? e.message : String(e));
    try {
      const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const chat = b.message && b.message.chat && b.message.chat.id;
      if (chat) { await dbg(chat, "err", text.slice(0, 200)); await tg("sendMessage", { chat_id: chat, text }); }
    } catch (e2) {}
    try { res.status(200).send("ok"); } catch (e3) {}
  }
}

// больше времени на ответ (Vercel Hobby разрешает до 60 с)
export const config = { maxDuration: 30 };
