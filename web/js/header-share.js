
/* نسخه ۴٫۹: مسیر لمس آیکون اشتراک مستقل از اسکریپت اصلی برنامه است تا حتی اگر جایی از
   اسکریپت اصلی خطا بدهد، اشتراک‌گذاری کار کند. اول پیام فارسی دیده می‌شود، بعد پنجره
   گزینه‌ها باز می‌شود و اگر پنجره باز نشد مستقیم اشتراک بومی اندروید صدا زده می‌شود. */
window.__shareTapAt=0;
window.headerShareTap=function(ev){
 var now=Date.now(); if(now-window.__shareTapAt<900) return; window.__shareTapAt=now;
 try{var t=document.getElementById('toast');
  if(t){t.textContent='📤 اشتراک‌گذاری برنامه «کریپتوپالس»';t.style.display='block';
   clearTimeout(t._shareT);t._shareT=setTimeout(function(){t.style.display='none'},2600);}}catch(e){}
 try{['tourOverlay','tourSpot','tourCard'].forEach(function(id){
   var e=document.getElementById(id); if(e)e.style.display='none';});}catch(e){}
 var opened=false;
 try{var sh=document.getElementById('shareSheet');
  if(sh){sh.style.display='flex';sh.style.visibility='visible';sh.style.opacity='1';
   var st=document.getElementById('shareSheetStatus'); if(st)st.textContent='';
   opened=(window.getComputedStyle?getComputedStyle(sh).display!=='none':true);}}catch(e){opened=false;}
 if(!opened){
  var txt='📈 اپ «کریپتوپالس» (CryptoPulse) — نبض زنده بازار ارز دیجیتال\n🛠️ سازنده: سعید اسعدی\nدستیار فارسی بازار ارز دیجیتال: قیمت لحظه‌ای دلار و تومان، سیگنال اسپات و فیوچرز، هشدار پامپ و دامپ، ایردراپ معتبر و DCA هوشمند. سیگنال سود را تضمین نمی‌کند.';
  try{txt=(typeof appShareText==='function')?appShareText():txt;}catch(e){}
  try{if(window.Android&&Android.shareAppApk){Android.shareAppApk('اپ کریپتوپالس (CryptoPulse) — نبض زنده بازار ارز دیجیتال',txt);return;}}catch(e){}
  try{if(window.Android&&Android.shareText){Android.shareText('اپ کریپتوپالس (CryptoPulse) — نبض زنده بازار ارز دیجیتال',txt);return;}}catch(e){}
  try{if(navigator.share){navigator.share({title:'اپ کریپتوپالس (CryptoPulse) — نبض زنده بازار ارز دیجیتال',text:txt});return;}}catch(e){}
 }
};
window.testShare=function(){
 try{var st=document.getElementById('shareSetStatus');
  if(st)st.textContent='🧪 تست اشتراک: پنجره گزینه‌های اشتراک‌گذاری باز شد؛ اگر باز نشد، اشتراک بومی اندروید مستقیم صدا زده می‌شود.';}catch(e){}
 window.__shareTapAt=0; window.headerShareTap(null);
};
(function(){
 var b=document.getElementById('shareAppBtn'); if(!b)return;
 b.addEventListener('pointerup',function(e){window.headerShareTap(e);},{passive:true});
})();
