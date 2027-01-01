
/* نسخه ۹٫۳: دسته‌بندی تنظیمات مستقل از بقیه برنامه؛ اگر اجرای برنامه اصلی وسط راه خطا بدهد،
   این بخش جدا تنظیمات را حتماً آیکونی و دسته‌بندی‌شده می‌کند. */
(function(){
 function q(sel){return document.querySelector(sel)}
 function qa(sel){return Array.prototype.slice.call(document.querySelectorAll(sel))}
 function cardByH3(txt){return qa('#tab-settings .card').find(function(c){var h=c.querySelector('h3');return h&&h.textContent.indexOf(txt)>=0})}
 function cardWith(sel){return qa('#tab-settings .card').find(function(c){return c.querySelector(sel)})}
 function split(card,marker,title){
  if(!card)return null;
  var nodes=Array.prototype.slice.call(card.children);
  var idx=nodes.findIndex(function(n){return n.tagName==='H4'&&n.textContent.indexOf(marker)>=0});
  if(idx<0)return null;
  var nc=document.createElement('div');nc.className='card';
  var h=document.createElement('h3');h.textContent=title;nc.appendChild(h);
  nodes.slice(idx).forEach(function(n){nc.appendChild(n)});
  return nc}
 function organize(){
  function put(secId,card){var t=document.getElementById(secId);if(t&&card)t.after(card)}
  var first=cardWith('#themeSeg');
  var alarmFx=split(first,'صدا و لرزش آلارم','🔔 صدا و لرزش آلارم‌ها');
  if(first){var fh=first.querySelector('h3');if(fh)fh.textContent='🎨 ظاهر، روز و شب و بازخورد لمسی'}
  var dataCard=cardByH3('کم‌مصرف، آفلاین و اندازه فونت');
  var fontCard=split(dataCard,'اندازه فونت','🔤 اندازه فونت و کنتراست');
  if(dataCard){var dh=dataCard.querySelector('h3');if(dh)dh.textContent='📶 کم‌مصرف و آفلاین'}
  var risk=cardByH3('ریسک‌پذیری و اندازه موقعیت');
  var pin=cardWith('#newPin');
  var backup=cardByH3('پشتیبان‌گیری و بازیابی');
  var alarmSet=cardByH3('تنظیمات آلارم خرید و فروش');
  var voice=cardByH3('هشدار صوتی فارسی');
  var assistant=cardByH3('دستیار صوتی فارسی');
  var telegram=document.getElementById('telegramCard');
  var personal=cardByH3('🎨 شخصی‌سازی');
  var widget=cardByH3('ویجت صفحه اصلی');
  var live=cardByH3('قیمت لحظه‌ای');
  var update=cardWith('#updCheckBtn');
  var about=qa('#tab-settings .card').find(function(c){var h=c.querySelector('h3');return h&&h.textContent.trim().indexOf('ℹ️ درباره')===0});
  var copy=cardByH3('کپی و اشتراک‌گذاری');
  [risk].forEach(function(c){put('setSecProfile',c)});
  [pin].forEach(function(c){put('setSecSecurity',c)});
  [telegram,voice,alarmSet,alarmFx].forEach(function(c){put('setSecNotify',c)});
  [widget,fontCard,personal,first].forEach(function(c){put('setSecLook',c)});
  [backup,dataCard,live].forEach(function(c){put('setSecData',c)});
  [update].forEach(function(c){put('setSecUpdate',c)});
  [about].forEach(function(c){put('setSecAbout',c)});
  var shareCard=document.getElementById('shareSettingsCard');if(shareCard&&copy)shareCard.after(copy);
  var pc=document.getElementById('profileCard');if(pc&&risk)pc.after(risk);
  var sc=document.getElementById('securityCard'),st=document.getElementById('setSecSecurity'),alc=document.getElementById('autoLockCard');
  if(sc&&st)st.after(sc);if(sc&&pin)sc.after(pin);if(alc&&st)st.after(alc);
  var daily=cardByH3('📰 خلاصه روزانه'),nt=document.getElementById('setSecNotify');
  if(daily&&nt)nt.after(daily);
  var dataT=document.getElementById('setSecData');
  if(dataT&&!document.getElementById('setSecAssistant')){
   var t=document.createElement('h3');t.className='setSecTitle';t.id='setSecAssistant';t.textContent='🎙️ دستیار صوتی';
   dataT.before(t);if(assistant)t.after(assistant)}
 }
 function catOf(el){var n=el;while(n){if(n.classList&&n.classList.contains('setSecTitle'))return n.id;n=n.previousElementSibling}return null}
 var cur='home';
 window.showSetCat=function(id){
  cur=id;var tab=document.getElementById('tab-settings');if(!tab)return;
  var inp=document.getElementById('settingsSearch');
  if(inp&&inp.value.trim()&&id!=='home')inp.value='';
  Array.prototype.slice.call(tab.children).forEach(function(el){
   if(el.classList.contains('setTopBar')){el.style.display='';return}
   if(el.id==='setHomeCard'){el.style.display=(id==='home')?'':'none';return}
   if(id==='home'){el.style.display='none';return}
   var cat=el.classList.contains('setSecTitle')?el.id:catOf(el);
   el.style.display=(cat===id)?'':'none'});
  qa('#setNav button').forEach(function(b){b.classList.toggle('on',b.dataset.setcat===id)});
  if(id==='setSecShare'&&typeof renderShareQr==='function'){try{renderShareQr(false)}catch(e){}}
  if(id==='setSecUpdate'&&typeof refreshUpdateUI==='function'){try{refreshUpdateUI()}catch(e){}}
  window.scrollTo(0,0)};
 window.settingsBack=function(){
  var inp=document.getElementById('settingsSearch');
  if(inp&&inp.value.trim()){inp.value='';window.showSetCat('home');return}
  if(cur!=='home'){window.showSetCat('home');return}
  var prev='market';try{if(typeof setPrevTab!=='undefined'&&setPrevTab&&setPrevTab!=='settings')prev=setPrevTab}catch(e){}
  if(typeof gotoTab==='function')gotoTab(prev)};
 window.filterSettings=function(qv){
  qv=(qv||'').trim().replace(/ي/g,'ی').replace(/ك/g,'ک');
  var tab=document.getElementById('tab-settings');if(!tab)return;
  if(!qv){window.showSetCat('home');return}
  cur='home';
  qa('#setNav button').forEach(function(b){b.classList.remove('on')});
  var curTitle=null,curVisible=false;
  Array.prototype.slice.call(tab.children).forEach(function(el){
   if(el.classList.contains('setTopBar')){el.style.display='';return}
   if(el.id==='setHomeCard'){el.style.display='';return}
   if(el.classList.contains('setSecTitle')){
    if(curTitle)curTitle.style.display=curVisible?'':'none';
    curTitle=el;curVisible=false;return}
   if(el.classList.contains('card')){
    var txt=el.textContent.replace(/ي/g,'ی').replace(/ك/g,'ک');
    var lockQ=/قفل|مدت|زمان.*صفحه|صفحه نمایش|بی‌استفاده|خودکار/.test(qv);
    var show=txt.indexOf(qv)>=0||(lockQ&&el.id==='autoLockCard');
    el.style.display=show?'':'none';if(show)curVisible=true}});
  if(curTitle)curTitle.style.display=curVisible?'':'none'};
 var already=!!document.getElementById('setSecAssistant');
 if(already){try{localStorage.removeItem('cpLastError')}catch(e){}}
 if(!already){
  try{organize()}catch(e){}
  try{
   var err=localStorage.getItem('cpLastError');
   var home=document.getElementById('setHomeCard');
   if(err&&home&&!document.getElementById('cpErrNote')){
    var d=document.createElement('div');d.id='cpErrNote';
    d.style.cssText='font-size:13px;line-height:1.9;color:var(--red,#ea3943);margin-top:8px';
    d.textContent='⚠️ خطای داخلی برنامه: '+err;
    home.appendChild(d)}
  }catch(e){}
 }
 var navBtn=q('nav button[data-tab="settings"]');
 if(navBtn)navBtn.addEventListener('click',function(){setTimeout(function(){window.showSetCat('home')},60)});
 var hdr=document.getElementById('settingsBtn');
 if(hdr)hdr.addEventListener('click',function(){setTimeout(function(){window.showSetCat('home')},60)});
 var tab=document.getElementById('tab-settings');
 if(tab&&tab.classList.contains('on'))window.showSetCat('home');
})();
