
const $=id=>document.getElementById(id);
let coins=[],futures={},futSource='',usdtToman=0,globalData=null,query='';
const fmt=(n,d=2)=>n==null||isNaN(n)?'—':Number(n).toLocaleString('en-US',{maximumFractionDigits:d});
const money=n=>{if(n==null||isNaN(n))return'—';const a=Math.abs(n);if(a>=1e12)return'$'+(n/1e12).toFixed(2)+'T';if(a>=1e9)return'$'+(n/1e9).toFixed(2)+'B';if(a>=1e6)return'$'+(n/1e6).toFixed(2)+'M';if(a>=1)return'$'+fmt(n,2);return'$'+Number(n).toPrecision(4)};
const pct=n=>n==null||isNaN(n)?'—':(n>=0?'+':'')+Number(n).toFixed(2)+'%';
const cls=n=>n>=0?'up':'down';
/* نسخه ۴٫۴: پل HTTP بومی اندروید — APIها از خود گوشی (HttpURLConnection) خوانده می‌شوند،
   نه از WebView؛ پس CORS مبدأ file:// (مثل GeckoTerminal که هدر CORS ندارد) و محدودیت‌های
   WebView جلوی جست‌وجوی کانترکت را نمی‌گیرد. اگر پل نبود، fetch معمولی جایگزین است. */
window.__nativeFetchCbs={};
window.__nativeFetchDone=function(id,status,b64){
 const cb=window.__nativeFetchCbs[id];if(!cb)return;delete window.__nativeFetchCbs[id];
 let text='';try{const bin=atob(b64||'');const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  text=new TextDecoder('utf-8').decode(bytes)}catch(e){}
 cb(status,text)};
function nativeFetchJson(url,ms){
 return new Promise((resolve,reject)=>{
  if(!(window.Android&&Android.fetchJsonAsync))return reject(new Error('no-native-bridge'));
  const id='nf'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  const timer=setTimeout(()=>{delete window.__nativeFetchCbs[id];reject(new Error('native-timeout'))},(ms||12000)+6000);
  window.__nativeFetchCbs[id]=(status,text)=>{clearTimeout(timer);
   if(status>=200&&status<300){try{resolve(JSON.parse(text))}catch(e){reject(new Error('bad-json'))}}
   else if(status>0)reject(new Error(String(status)));
   else reject(new Error(text||'native-network-error'))};
  try{Android.fetchJsonAsync(url,ms||12000,id)}catch(e){clearTimeout(timer);delete window.__nativeFetchCbs[id];reject(e)}
 })}
async function fjWeb(url,ms){
 const c=new AbortController();const t=setTimeout(()=>c.abort(),ms||12000);
 try{const r=await fetch(url,{signal:c.signal,cache:'no-store'});if(!r.ok)throw new Error(r.status);return await r.json()}finally{clearTimeout(t)}}
async function fj(url,ms=12000){
 if(window.Android&&Android.fetchJsonAsync){
  try{return await nativeFetchJson(url,ms)}
  catch(e){if(e&&e.message==='404')throw e;}
 }
 return fjWeb(url,ms)}
/* نسخه ۶٫۸: جست‌وجوی کانترکت — پل بومی و fetch وب‌ویو هم‌زمان مسابقه می‌دهند و
   اولین پاسخ موفق برنده است؛ قبلاً اول بومی با تایم‌اوت کامل شکست می‌خورد و بعد
   وب‌ویو شروع می‌شد و روی اینترنت موبایل نتیجه دیر یا هرگز نمی‌آمد. */
function fjContract(url,ms){
 ms=ms||7000;
 const jobs=[];
 if(window.Android&&Android.fetchJsonAsync)
  jobs.push(Promise.race([nativeFetchJson(url,ms),
   new Promise((_,rej)=>setTimeout(()=>rej(new Error('native-timeout')),ms+1500))]));
 jobs.push(fjWeb(url,ms));
 return new Promise((resolve,reject)=>{
  let left=jobs.length,lastErr=null;
  jobs.forEach(j=>j.then(resolve,e=>{lastErr=e;if(--left===0)reject(lastErr)}));
 })}
async function fjRetry(url,ms,tries){
 let last=null;
 for(let i=0;i<(tries||2);i++){
  try{return await fj(url,ms)}catch(e){last=e;
   if(e&&e.message==='404')break;
   if(i<(tries||2)-1)await new Promise(r=>setTimeout(r,e&&e.message==='429'?1500:700*(i+1)))}}
 throw last}

// نسخه ۸٫۰: سرور FadeHost — ۱۴ ارز، همگام‌سازی آلارم و آلارم‌های ازدست‌رفته
const CP_SERVER='https://cryptopulse.fadehost.app';
const CP_SYMBOLS=['BTC','ETH','SOL','BNB','XRP','ADA','DOGE','LINK','AVAX','NEAR','UNI','ARB','OP','SUI'];
let cpServerEnabled=true;try{cpServerEnabled=localStorage.getItem('cpServerEnabled')!=='0'}catch(e){}
let cpDeviceId='';try{cpDeviceId=localStorage.getItem('cpDeviceId')||'';if(!cpDeviceId){cpDeviceId='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);localStorage.setItem('cpDeviceId',cpDeviceId)}}catch(e){cpDeviceId='device'}
let cpPumpLimit=10;try{const v=parseInt(localStorage.getItem('cpPumpLimit')||'10',10);if([5,10,20,30,50].includes(v))cpPumpLimit=v}catch(e){}
function refreshCpPumpLimitUI(){['cpPumpLimitSel','cpPumpLimitSelTab'].forEach(id=>{const el=$(id);if(el)el.value=String(cpPumpLimit)})}
function setCpPumpLimit(v){const n=parseInt(v,10);if(![5,10,20,30,50].includes(n))return;cpPumpLimit=n;try{localStorage.setItem('cpPumpLimit',String(n))}catch(e){}refreshCpPumpLimitUI();refreshCpPump()}
function cpServerCache(){try{return JSON.parse(localStorage.getItem('cpServerCache')||'null')}catch(e){return null}}
function cpCoinsOf(c){return c&&(c.coins&&c.coins.coins||c.coins)||null}

function cpValidSignal(x){
 if(!x||!CP_SYMBOLS.includes(String(x.symbol||'').toUpperCase()))return false;
 const d=String(x.direction||'').toUpperCase(),e=+x.entry,sl=+x.stopLoss,tp=+x.takeProfit;
 if(d==='NEUTRAL')return e>0;
 if(!(e>0&&sl>0&&tp>0))return false;
 return d==='LONG'?(sl<e&&tp>e):d==='SHORT'?(sl>e&&tp<e):false;
}
function cpDedupeSignals(list){
 const best={};
 (Array.isArray(list)?list:[]).filter(cpValidSignal).forEach(x=>{
  const sym=String(x.symbol).toUpperCase(),cur=best[sym];
  if(!cur||Math.abs(+x.score||0)>Math.abs(+cur.score||0))best[sym]=x;
 });
 return CP_SYMBOLS.map(sym=>best[sym]).filter(Boolean);
}

function cpSignalQuality(x){
 const d=String(x.direction||'').toUpperCase(),ind=x.indicators||{},reasons=[];
 let q=Math.min(45,Math.abs(+x.score||0)*0.55);
 const sc=+x.sourceCount||0; q+=sc>=8?20:sc>=5?14:sc>=3?8:0; if(sc>=5)reasons.push(sc+' منبع هم‌جهت');
 const vr=+ind.volumeRatio; if(vr>=1.5){q+=15;reasons.push('حجم '+fmt(vr,2)+'×')}else if(vr>=1){q+=9;reasons.push('حجم تأییدی')}else if(vr>0&&vr<0.5){q-=12;reasons.push('حجم ضعیف')}
 const c15=+ind.change15mPct,c1=+ind.change1hPct;
 if(d==='LONG'&&c15>0&&c1>0){q+=15;reasons.push('۱۵د و ۱س هم‌جهت')}else if(d==='SHORT'&&c15<0&&c1<0){q+=15;reasons.push('۱۵د و ۱س هم‌جهت')}
 else if((d==='LONG'&&(c15<0||c1<0))||(d==='SHORT'&&(c15>0||c1>0))){q-=15;reasons.push('تایم‌فریم‌ها متناقض')}
 const rsi=+ind.rsi14; if(d==='LONG'&&rsi>75){q-=15;reasons.push('RSI اشباع خرید')} if(d==='SHORT'&&rsi<25){q-=15;reasons.push('RSI اشباع فروش')}
 const atr=+ind.atrPct; if(atr>0&&atr<=3)q+=5; else if(atr>6){q-=10;reasons.push('نوسان خیلی بالا')}
 if(x.confidence==='high')q+=5;
 q=Math.max(0,Math.min(100,Math.round(q)));
 const label=d==='NEUTRAL'||q<55?'⏸️ صبر کن':q>=75?'🟢 قوی':q>=65?'🟡 متوسط':'🟠 ضعیف';
 return{quality:q,label,reasons:reasons.slice(0,3)};
}
function cpPumpAdjusted(x){
 let score=Math.min(100,Math.max(0,+x.score||0)*0.45),reasons=[];
 const liq=+x.liquidityUsd,vol=+x.volume24hUsd,sc=+x.sourceCount||0,vr=+x.volumeRatio;
 const c5=+x.change5mPct,c15=+x.change15mPct,c1=+x.change1hPct,c24=+x.change24hPct;
 if(sc>=3){score+=18;reasons.push(sc+' صرافی')}else if(sc===2){score+=10;reasons.push('۲ منبع')}else{score-=12;reasons.push('فقط ۱ منبع')}
 if(liq>=250000){score+=18;reasons.push('نقدینگی خوب')}else if(liq>=50000){score+=10;reasons.push('نقدینگی کافی')}else if(liq>0&&liq<10000){score-=28;reasons.push('نقدینگی خیلی کم')}else if(liq>0&&liq<50000){score-=14;reasons.push('نقدینگی کم')}
 if(vol>=1000000){score+=14;reasons.push('حجم بالا')}else if(vol>=100000){score+=8}else if(vol>0&&vol<10000){score-=15;reasons.push('حجم کم')}
 if(vr>=2){score+=16;reasons.push('حجم '+fmt(vr,2)+'×')}else if(vr>=1.2){score+=9;reasons.push('رشد حجم')}
 if(c15>0&&c1>0){score+=14;reasons.push('۱۵د و ۱س صعودی')}else if(c1<=0){score-=18;reasons.push('۱س هنوز صعودی نیست')}
 if(c5<0){score-=8;reasons.push('۵د برگشتی')}
 if(c24>150){score-=18;reasons.push('رشد ۲۴س افراطی؛ تعقیب نکن')}else if(c24>60){score-=8}
 if(String(x.risk||'').toLowerCase()==='high')score-=12;
 score=Math.max(0,Math.min(100,Math.round(score)));
 return{...x,adjustedScore:score,qualityLabel:score>=75?'🟢 قوی':score>=60?'🟡 متوسط':score>=45?'🟠 ضعیف':'🔴 پرریسک',reasons:reasons.slice(0,3)};
}
function renderCpServer(state,data,err){
 refreshCpPumpLimitUI();const el=$('cpServerStatus'),tg=$('cpServerToggle'),coinsEl=$('cpServerCoins'),missEl=$('cpMissedAlerts');
 if(tg)tg.checked=cpServerEnabled;if(!el)return;
 const c=data||cpServerCache(),map=cpCoinsOf(c);
 const when=c&&c.savedAt?new Date(c.savedAt).toLocaleString('fa-IR'):'';
 const stale=c&&c.coins&&c.coins.stale;
 const synced=c&&typeof c.syncedAlerts==='number'?c.syncedAlerts:null;
 if(!cpServerEnabled)el.innerHTML='⚪ اتصال به سرور خاموش است.'+(when?'<br>📦 آخرین داده ذخیره‌شده: '+when:'');
 else if(state==='ok')el.innerHTML='🟢 سرور وصل است'+(stale?' · داده کش سرور':'')+(when?'<br>آخرین بروزرسانی: '+when:'')+(synced!=null?'<br>🔔 آلارم همگام‌شده با سرور: '+synced:'');
 else if(state==='cached')el.innerHTML='🟡 سرور فعلاً در دسترس نیست؛ آخرین داده ذخیره‌شده نمایش داده می‌شود.'+(when?'<br>زمان ذخیره: '+when:'');
 else if(state==='checking')el.innerHTML='⏳ در حال بررسی سرور…'+(when?'<br>📦 آخرین داده ذخیره‌شده: '+when:'');
 else el.innerHTML='🔴 سرور در دسترس نیست و داده ذخیره‌شده‌ای هم نیست.'+(err?'<br>'+err:'');
 if(coinsEl){
  if(map){const rows=CP_SYMBOLS.filter(sym=>map[sym]&&map[sym].price>0).map(sym=>sym+': '+money(map[sym].price)+' ('+(map[sym].sourceCount||0)+' منبع)');coinsEl.innerHTML=rows.length?'<br><b>۱۴ ارز سرور:</b><br>'+rows.join(' · '):''}
  else if(c&&c.market&&c.market.price)coinsEl.innerHTML='<br>BTC: '+money(c.market.price);
  else coinsEl.innerHTML='';
 }

 const sigEl=$('cpServerSignals'),sumEl=$('cpServerSummary'),healthEl=$('cpSourceHealth');
 if(sigEl){
  const sigs=cpDedupeSignals(c&&c.signals&&c.signals.signals);
  sigEl.innerHTML=sigs.length?'<br><b>🎯 سیگنال سرور (۱۴ ارز):</b><br>'+sigs.map(x=>{
   const d=String(x.direction).toUpperCase();
   const label=d==='LONG'?'🟢 خرید/LONG':d==='SHORT'?'🔴 فروش/SHORT':'⏸️ صبر کن';
   const q=cpSignalQuality(x);const conf=x.confidenceScore!=null?Math.round(+x.confidenceScore):q.quality;const reasons=(Array.isArray(x.reasons)&&x.reasons.length?x.reasons:q.reasons);const show=conf>=55&&d!=='NEUTRAL';return x.symbol+' '+(show?label:'⏸️ صبر کن')+' · اطمینان '+conf+'٪'+(x.confidenceGrade?' ('+escHtml(x.confidenceGrade)+')':' '+q.label)+(show?' · ورود '+money(+x.entry)+' · SL '+money(+x.stopLoss)+' · TP '+money(+x.takeProfit):'')+(reasons.length?' · دلیل: '+reasons.slice(0,4).map(r=>escHtml(String(r))).join('، '):'');
  }).join('<br>'):'';
 }
 if(sumEl){
  const sm=c&&c.summary;
  sumEl.innerHTML=sm&&sm.market?'<br><b>📊 خلاصه سرور:</b> '+sm.market.coinsUp+' ارز بالا، '+sm.market.coinsDown+' ارز پایین · سیگنال خرید '+(sm.signals?sm.signals.long:0)+'، فروش '+(sm.signals?sm.signals.short:0)+'، صبر '+(sm.signals?sm.signals.neutral:0):'';
 }
 if(healthEl){
  const h=c&&c.sourceHealth;
  if(h&&Array.isArray(h.sources)){
   const bad=h.sources.filter(x=>!x.ok).map(x=>x.source);
   healthEl.innerHTML='<br><b>📡 سلامت منابع:</b> '+h.sourcesOk+' از '+h.sourcesTotal+' سالم'+(bad.length?' · قطع: '+bad.join('، '):'');
  }else healthEl.innerHTML='';
 }

 const ovEl=$('cpOverview'),fuEl=$('cpFutures'),whEl=$('cpWhales'),gsEl=$('cpGoldSilver'),nwEl=$('cpNews'),adEl=$('cpAirdrops');
 if(ovEl){const o=c&&c.overview,g=o&&o.global,f=o&&o.fearGreed;ovEl.innerHTML=g?'<br><b>🌍 نمای کلی سرور:</b> ارزش بازار $'+fmt(g.totalMarketCapUsd/1e12,2)+'T · دامیننس BTC '+fmt(g.btcDominancePct,2)+'٪ · ETH '+fmt(g.ethDominancePct,2)+'٪'+(f?' · ترس/طمع '+f.value+' ('+escHtml(f.classification||'')+')':''):''}
 if(fuEl){const rows=(c&&c.futures&&c.futures.coins)||[];fuEl.innerHTML=rows.length?'<br><b>📈 فیوچرز سرور:</b><br>'+rows.slice(0,14).map(x=>x.symbol+' · فاندینگ '+fmt(+x.avgFundingRatePct,4)+'٪ · OI $'+fmt((+x.totalOpenInterestUsd||0)/1e9,2)+'B').join('<br>'):''}
 if(whEl){const w=c&&c.whales,rows=(w&&w.trades)||[];whEl.innerHTML=w?'<br><b>🐋 نهنگ‌های سرور:</b> '+(rows.length?rows.slice(0,5).map(x=>escHtml(String(x.symbol||x.instId||''))+' $'+fmt(+x.usd||+x.valueUsd||0,0)).join(' · '):'معامله بزرگ تازه‌ای بالای $100k دیده نشد'):''}
 if(gsEl){const g=c&&c.goldSilver;gsEl.innerHTML=g&&g.gold?'<br><b>🥇 طلا/نقره سرور:</b> طلا $'+fmt(g.gold.priceUsdPerOz,2)+' · نقره $'+fmt(g.silver.priceUsdPerOz,2)+' · نسبت '+fmt(g.goldSilverRatio,2):''}
 if(nwEl){const rows=(c&&c.news&&c.news.items)||[];nwEl.innerHTML=rows.length?'<br><b>📰 اخبار سرور:</b><br>'+rows.slice(0,5).map(x=>'• '+escHtml(x.title||'')+' ('+escHtml(x.source||'')+')').join('<br>'):''}
 if(adEl){const rows=(c&&c.airdrops&&c.airdrops.items)||[];adEl.innerHTML=rows.length?'<br><b>🎁 ایردراپ‌های سرور:</b><br>'+rows.slice(0,5).map(x=>'• '+escHtml(x.title||'')+' ('+escHtml(x.source||'')+')').join('<br>'):''}
 const outEl=$('cpOutcomes'),dayEl=$('cpDailySummary');
 if(outEl){const o=c&&c.outcomes;outEl.innerHTML=o?'<br><b>🏆 نتیجه سیگنال‌های سرور:</b> برد '+(o.wins||0)+' · باخت '+(o.losses||0)+' · باز '+(o.open||0)+' · منقضی '+(o.expired||0)+' · نرخ برد '+(o.winRatePct==null?'هنوز سیگنال بسته‌ای نیست':fmt(+o.winRatePct,1)+'٪'):''}
 if(dayEl){const sm=c&&c.summary,ov=c&&c.overview,g=ov&&ov.global,f=ov&&ov.fearGreed,h=new Date().getHours(),when=h<12?'🌅 خلاصه صبحگاهی':h>=18?'🌙 خلاصه شبانه':'📊 خلاصه بازار';dayEl.innerHTML=(sm&&sm.market)?'<br><b>'+when+':</b> '+(sm.market.coinsUp||0)+' ارز بالا، '+(sm.market.coinsDown||0)+' ارز پایین'+(g?' · ارزش بازار $'+fmt(g.totalMarketCapUsd/1e12,2)+'T · تغییر ۲۴س '+pct(g.marketCapChange24hPct):'')+(f?' · ترس/طمع '+f.value:'')+(sm.signals?' · خرید '+(sm.signals.long||0)+'، فروش '+(sm.signals.short||0)+'، صبر '+(sm.signals.neutral||0):''):''}
 const pumpEl=$('cpPumpScanner');
 if(pumpEl){
  const pump=c&&c.pump,rows=pump&&(pump.candidates||pump.coins||pump.items||pump.results);
  if(Array.isArray(rows)&&rows.length){
   const pumpWhen=pump.fetchedAt?new Date(pump.fetchedAt).toLocaleTimeString('fa-IR'):(c&&c.savedAt?new Date(c.savedAt).toLocaleTimeString('fa-IR'):'');
   pumpEl.innerHTML='<b>🚀 کاندیدهای پامپ سرور ('+Math.min(rows.length,cpPumpLimit)+' از '+cpPumpLimit+'):</b>'+(pumpWhen?' · آخرین بروزرسانی '+pumpWhen:'')+'<br>'+rows.map(cpPumpAdjusted).sort((a,b)=>b.adjustedScore-a.adjustedScore).slice(0,cpPumpLimit).map(x=>{
    const sym=escHtml(String(x.symbol||x.sym||'—').toUpperCase());
    const score=x.adjustedScore;
    const chg=x.change1hPct!=null?x.change1hPct:(x.change1h!=null?x.change1h:null);
    const vol=x.volumeRatio!=null?' · حجم '+fmt(+x.volumeRatio,2)+'×':'';
    return sym+' · '+x.qualityLabel+' · اطمینان '+score+'٪'+(chg!=null?' · ۱س '+pct(+chg):'')+vol+(x.liquidityUsd?' · نقدینگی $'+fmt(+x.liquidityUsd,0):'')+(x.reasons.length?' · '+x.reasons.join('، '):'');
   }).join('<br>');
  }else if(pump&&pump.ok===true){
   pumpEl.innerHTML='🟢 اسکنر سرور وصل است؛ فعلاً کاندید پامپ قوی دیده نمی‌شود.';
  }else{
   const sigs=cpDedupeSignals(c&&c.signals&&c.signals.signals).filter(x=>x.pumpDump||x.pump||x.isPump);
   pumpEl.innerHTML=sigs.length?'<b>🚀 هشدار پامپ سرور:</b><br>'+sigs.map(x=>escHtml(String(x.symbol).toUpperCase())+' · امتیاز '+(x.score==null?'—':x.score)).join('<br>'):'🟡 اسکنر پامپ سرور هنوز فعال نشده؛ رتبه‌بندی پامپ داخل برنامه مثل قبل کار می‌کند.';
  }
 }
 if(missEl){
  const missed=(c&&c.missed&&c.missed.missed)||[];
  missEl.innerHTML=missed.length?'<br><b>🔔 آلارم‌های ازدست‌رفته ('+missed.length+'):</b><br>'+missed.map(a=>a.symbol+' '+(a.condition==='above'?'بالاتر از':'پایین‌تر از')+' '+money(a.price)+(a.triggeredAt?' · '+new Date(a.triggeredAt).toLocaleString('fa-IR'):'')).join('<br>'):'';
 }
}
async function cpPost(path,body){return fjPost(CP_SERVER+path,body,20000)}
async function syncCpAlerts(){
 if(!cpServerEnabled||typeof alerts==='undefined'||!Array.isArray(alerts))return 0;
 const eligible=alerts.filter(a=>a&&CP_SYMBOLS.includes(String(a.symbol||'').toUpperCase())&&(a.type==='above'||a.type==='below')&&a.cur!=='toman'&&+a.value>0);
 if(!eligible.length)return 0;
 let existing=[];try{const r=await fj(CP_SERVER+'/api/alerts',20000);existing=(r&&r.alerts)||[]}catch(e){}
 let changed=false,synced=0;
 for(const a of eligible){
  const sym=String(a.symbol).toUpperCase(),note='cryptopulse:'+cpDeviceId;
  const found=existing.find(x=>x.note===note&&x.symbol===sym&&x.condition===a.type&&Math.abs(+x.price-+a.value)<1e-12);
  if(found){if(a.serverId!==found.id){a.serverId=found.id;changed=true}synced++;continue}
  try{const r=await cpPost('/api/alerts',{symbol:sym,condition:a.type,price:+a.value,note});
   const id=r&&(r.id||(r.alert&&r.alert.id));if(id){a.serverId=id;changed=true}synced++;
  }catch(e){}
 }
 if(changed){try{localStorage.setItem('alerts',JSON.stringify(alerts))}catch(e){}}
 return synced;
}
async function ackCpMissed(){
 const c=cpServerCache(),missed=(c&&c.missed&&c.missed.missed)||[];
 if(!missed.length){toast('آلارم ازدست‌رفته‌ای نیست');return}
 try{for(const a of missed)await cpPost('/api/alerts/ack',{id:a.id});
  toast('✅ آلارم‌های ازدست‌رفته پاک شد');await checkCpServer(false);
 }catch(e){toast('🔴 پاک کردن آلارم‌ها ناموفق بود')}
}
function fjFast(url,ms){
 ms=ms||20000;const jobs=[];
 if(window.Android&&Android.fetchJsonAsync)
  jobs.push(Promise.race([nativeFetchJson(url,ms),
   new Promise((_,rej)=>setTimeout(()=>rej(new Error('native-timeout')),ms+1500))]));
 jobs.push(fjWeb(url,ms));
 return new Promise((resolve,reject)=>{
  let left=jobs.length,lastErr=null;
  jobs.forEach(j=>j.then(resolve,e=>{lastErr=e;if(--left===0)reject(lastErr)}));
 })}
let cpPumpRefreshing=false;
async function refreshCpPump(btn){
 if(cpPumpRefreshing)return;cpPumpRefreshing=true;
 const b=btn||$('cpPumpRefreshBtn'),pumpEl=$('cpPumpScanner');
 const oldHtml=pumpEl?pumpEl.innerHTML:'';
 if(b){b.disabled=true;b.textContent='⏳ در حال بروزرسانی اسکنر…'}
 if(pumpEl)pumpEl.innerHTML='⏳ در حال اسکن سرور…'+(oldHtml&&!oldHtml.includes('در حال')?'<br>'+oldHtml:'');
 if(!cpServerEnabled){
  if(pumpEl)pumpEl.innerHTML='⚪ اتصال به سرور خاموش است؛ از تنظیمات ← داده‌ها روشنش کن.';
  toast('⚪ اتصال به سرور خاموش است');
  if(b){b.disabled=false;b.textContent='🔄 بروزرسانی اسکنر سرور'}
  cpPumpRefreshing=false;return}
 let pump=null,lastErr=null;
 for(let i=0;i<2&&!pump;i++){
  try{const r=await fjFast(CP_SERVER+'/api/pump?limit='+cpPumpLimit,20000);
   if(r&&r.ok===true)pump=r;else lastErr=new Error('bad-pump-response');
  }catch(e){lastErr=e}
  if(!pump&&i===0)await new Promise(r=>setTimeout(r,800));
 }
 if(pump){
  const data=cpServerCache()||{};data.pump=pump;data.savedAt=Date.now();
  try{localStorage.setItem('cpServerCache',JSON.stringify(data))}catch(e){}
  renderCpServer('ok',data);
  toast('🟢 اسکنر سرور بروزرسانی شد · '+new Date().toLocaleTimeString('fa-IR'));
 }else{
  if(pumpEl)pumpEl.innerHTML='🔴 اسکنر سرور پاسخ نداد؛ اینترنت را بررسی کن و دوباره بزن.'+(oldHtml&&!oldHtml.includes('در حال')?'<br>'+oldHtml:'');
  toast('🔴 اسکنر سرور پاسخ نداد؛ دوباره بزن');
 }
 if(b){b.disabled=false;b.textContent='🔄 بروزرسانی اسکنر سرور'}
 cpPumpRefreshing=false;
}
let cpCheckInFlight=null;
async function checkCpServer(manual){
 if(cpCheckInFlight)return cpCheckInFlight;
 cpCheckInFlight=checkCpServerInner(manual);
 try{return await cpCheckInFlight}finally{cpCheckInFlight=null}
}
async function checkCpServerInner(manual){
 renderCpServer('checking');
 if(!cpServerEnabled){renderCpServer('off');return null}
 const prev=cpServerCache()||{};
 const reqs=[
  ['health',()=>fjRetry(CP_SERVER+'/health',15000,2)],
  ['coins',()=>fjRetry(CP_SERVER+'/api/coins',30000,2)],
  ['missed',()=>fj(CP_SERVER+'/api/alerts/missed',20000)],
  ['signals',()=>fj(CP_SERVER+'/api/signals',30000)],
  ['summary',()=>fj(CP_SERVER+'/api/summary',30000)],
  ['sourceHealth',()=>fj(CP_SERVER+'/api/source-health',30000)],
  ['pump',()=>fj(CP_SERVER+'/api/pump?limit='+cpPumpLimit,30000)],
  ['overview',()=>fj(CP_SERVER+'/api/overview',30000)],['futures',()=>fj(CP_SERVER+'/api/futures',30000)],['whales',()=>fj(CP_SERVER+'/api/whales',30000)],['news',()=>fj(CP_SERVER+'/api/news',30000)],['airdrops',()=>fj(CP_SERVER+'/api/airdrops',30000)],['goldSilver',()=>fj(CP_SERVER+'/api/gold-silver',30000)],['outcomes',()=>fj(CP_SERVER+'/api/signals/outcomes',30000)]
 ];
 const settled=await Promise.allSettled(reqs.map(x=>x[1]()));
 const got={};settled.forEach((r,i)=>{if(r.status==='fulfilled'&&r.value)got[reqs[i][0]]=r.value});
 const coinsOk=got.coins&&got.coins.ok===true&&got.coins.coins&&got.coins.coins.BTC&&got.coins.coins.BTC.price>0;
 if(coinsOk||got.health&&got.health.ok===true){
  let syncedAlerts=typeof prev.syncedAlerts==='number'?prev.syncedAlerts:0;
  try{syncedAlerts=await syncCpAlerts()}catch(e){}
  const data={health:got.health||prev.health||null,coins:coinsOk?got.coins:(prev.coins||null),
   missed:got.missed||prev.missed||{ok:true,missed:[]},signals:got.signals||prev.signals||null,
   summary:got.summary||prev.summary||null,sourceHealth:got.sourceHealth||prev.sourceHealth||null,
   pump:got.pump||prev.pump||null,overview:got.overview||prev.overview||null,futures:got.futures||prev.futures||null,whales:got.whales||prev.whales||null,news:got.news||prev.news||null,airdrops:got.airdrops||prev.airdrops||null,goldSilver:got.goldSilver||prev.goldSilver||null,outcomes:got.outcomes||prev.outcomes||null,syncedAlerts,savedAt:Date.now(),
   failedParts:reqs.filter((x,i)=>settled[i].status!=='fulfilled').map(x=>x[0])};
  try{localStorage.setItem('cpServerCache',JSON.stringify(data))}catch(e){}
  renderCpServer('ok',data);
  if(manual)toast(coinsOk?'🟢 سرور کریپتوپالس وصل و همگام شد':'🟡 سرور وصل است؛ قیمت‌های سرور فعلاً نیامد و داده ذخیره‌شده نمایش داده شد');
  return data;
 }
 const c=cpServerCache();renderCpServer(c?'cached':'error',c);
 if(manual)toast(c?'🟡 سرور در دسترس نیست؛ داده ذخیره‌شده نمایش داده شد':'🔴 اتصال به سرور ناموفق بود');
 return c;
}
function setCpServerEnabled(on){cpServerEnabled=!!on;try{localStorage.setItem('cpServerEnabled',on?'1':'0')}catch(e){}renderCpServer(on?'checking':'off');if(on)checkCpServer(false)}
setTimeout(()=>{renderCpServer(cpServerCache()?'cached':'checking');checkCpServer(false)},2500);
setInterval(()=>{if(!document.hidden&&cpServerEnabled)checkCpServer(false)},5*60000);
function toast(m){const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(toast._t);toast._t=setTimeout(()=>t.style.display='none',4200)}
/* --- بازخورد لمسی + لرزش قابل تنظیم (نسخه ۱٫۹) --- */
let tapVib=true;try{tapVib=localStorage.getItem('tapVibration')!=='0'}catch(e){}
function tapVibrate(){if(!tapVib)return;try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}}
function setTapVib(on){tapVib=!!on;try{localStorage.setItem('tapVibration',on?'1':'0')}catch(e){}const t=$('tapVibToggle');if(t)t.checked=tapVib;if(on)tapVibrate();toast(on?'📳 لرزش لمس آیکون‌ها روشن شد':'🔇 لرزش لمس آیکون‌ها خاموش شد')}
function refreshTapVibUI(){const t=$('tapVibToggle');if(t)t.checked=tapVib}
document.addEventListener('pointerdown',e=>{
 const el=e.target.closest&&e.target.closest('button,.coin,.railItem,.histItem,.newsItem,.pdHead,.tradeBtn,summary,a[href]');
 if(!el||el.disabled)return;
 el.classList.add('tapPressed');tapVibrate();
 clearTimeout(el._tapT);el._tapT=setTimeout(()=>el.classList.remove('tapPressed'),300);
},{passive:true});
document.addEventListener('pointerup',e=>{document.querySelectorAll('.tapPressed').forEach(el=>setTimeout(()=>el.classList.remove('tapPressed'),120))},{passive:true});
/* --- نسخه ۴٫۰: باز شدن مطمئن ارز از جست‌وجو (کلیک هنگام باز بودن کیبورد/رندر مجدد گم نمی‌شود) --- */
let _coinTap=null,_coinTapSuppressUntil=0;
document.addEventListener('pointerdown',e=>{
 const el=e.target.closest&&e.target.closest('[data-open-coin]');if(!el){_coinTap=null;return}
 const inner=e.target.closest('button,a');
 if(inner&&inner!==el&&!el.dataset.suggest){_coinTap=null;return}
 _coinTap={id:el.dataset.openCoin,suggest:!!el.dataset.suggest,x:e.clientX,y:e.clientY,t:Date.now()};
},{passive:true});
document.addEventListener('pointerup',e=>{
 if(!_coinTap)return;const tap=_coinTap;_coinTap=null;
 if(Date.now()-tap.t>700)return;
 if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>14)return;
 _coinTapSuppressUntil=Date.now()+600;
 if(tap.suggest)pickSearchSuggestion(tap.id);else openCoin(tap.id);
},{passive:true});
document.addEventListener('pointercancel',()=>{_coinTap=null},{passive:true});
document.addEventListener('click',e=>{
 if(Date.now()<_coinTapSuppressUntil&&e.target.closest&&e.target.closest('[data-open-coin]')){
  e.preventDefault();e.stopPropagation();}
},true);
/* --- نسخه ۴٫۷: آیکون اشتراک هدر مستقیم پنجره گزینه‌های اشتراک را باز می‌کند ---
   قبلاً فقط به تب «اشتراک‌گذاری» پایین صفحه می‌رفت که زیر آمار/سرچ/نوار ارزها دیده نمی‌شد و دکمه هم استایل پایه نداشت؛
   حالا مثل اصلاح جست‌وجو با pointerup مطمئن کار می‌کند و click جایگزین است (بدون اجرای دوباره). */
function openShareSheet(){window.__shareTapAt=0;window.headerShareTap(null)}
function closeShareSheet(){const sh=$('shareSheet');if(sh)sh.style.display='none'}
function shareSheetAction(kind){const st=$('shareSheetStatus');
 try{
  if(kind==='copy'){copyAppIntro();if(st)st.textContent='📋 متن معرفی کپی شد.';return}
  closeShareSheet();
  toast('⏳ در حال آماده‌سازی اشتراک‌گذاری…');
  if(kind==='apk')shareAppApk();
  else if(kind==='text')shareAppText();
  else shareAppVia(kind);
 }catch(e){if(st)st.textContent='⚠️ ارسال فایل نشد؛ متن معرفی فرستاده می‌شود.';
  try{shareAppText()}catch(e2){toast('⚠️ اشتراک‌گذاری ناموفق بود؛ دوباره امتحان کن')}}}
(function bindHeaderButtons(){
 const acts={refresh:b=>loadAll(true,b),share:()=>window.headerShareTap(null),settings:()=>gotoSettings()};
 document.querySelectorAll('[data-hdr]').forEach(btn=>{
  let down=null,lastRun=0;
  const run=()=>{const now=Date.now();if(now-lastRun<700)return;lastRun=now;
   try{acts[btn.dataset.hdr](btn)}catch(e){toast('⚠️ این دکمه باز نشد؛ دوباره امتحان کن')}};
  btn.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:Date.now()}},{passive:true});
  btn.addEventListener('pointerup',e=>{if(!down)return;const d=down;down=null;
   if(Date.now()-d.t>800)return;
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>16)return;
   run()},{passive:true});
  btn.addEventListener('pointercancel',()=>{down=null},{passive:true});
  btn.addEventListener('click',run);
 });
})();
function setBtnLoading(btn,on,label){if(!btn)return;if(on){if(btn.dataset.origHtml==null)btn.dataset.origHtml=btn.innerHTML;btn.classList.add('spinning');btn.disabled=true;btn.innerHTML='<span class="spinIc">↻</span> '+(label||'در حال بروزرسانی…')}else{btn.classList.remove('spinning');btn.disabled=false;if(btn.dataset.origHtml!=null){btn.innerHTML=btn.dataset.origHtml;delete btn.dataset.origHtml}}}
function score(c,useFunding){const h1=c.price_change_percentage_1h_in_currency||0,h24=c.price_change_percentage_24h_in_currency||0,d7=c.price_change_percentage_7d_in_currency||0;
 const vr=c.market_cap?c.total_volume/c.market_cap:0;let s=h1*2.2+h24*1.15+d7*.28+Math.min(vr*60,18)*(h24>=0?1:-1);
 const f=useFunding?futures[c.symbol.toUpperCase()+'USDT']:null;if(f&&f.funding!=null)s+=Math.max(-8,Math.min(8,-f.funding*4000));
 return Math.max(-100,Math.min(100,Math.round(s)))}
function signalBadge(s){if(s>=45)return'<span class="badge buy">خرید قوی '+s+'</span>';if(s>=18)return'<span class="badge buy">خرید '+s+'</span>';if(s<=-45)return'<span class="badge sell">فروش قوی '+s+'</span>';if(s<=-18)return'<span class="badge sell">فروش '+s+'</span>';return'<span class="badge hold">خنثی '+s+'</span>'}
let favFilter='all';
/* --- نسخه ۳٫۹: جست‌وجوی بی‌تفاوت به حروف کوچک/بزرگ + پیشنهاد ارزهای مشابه (فازی) --- */
function normSearch(x){return String(x==null?'':x).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 .replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/[\u064b-\u0652\u0640\u200c\u200d]/g,'')
 .toLowerCase().trim().replace(/\s+/g,' ')}
function compactSearch(x){return normSearch(x).replace(/[^a-z0-9\u0600-\u06ff]/g,'')}
function editDist(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>3)return 99;
 let prev=Array.from({length:n+1},(_,j)=>j);
 for(let i=1;i<=m;i++){const cur=[i];for(let j=1;j<=n;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1))}prev=cur}
 return prev[n]}
function coinSearchScore(c,qRaw){
 const q=normSearch(qRaw),qc=compactSearch(qRaw);if(!q||!qc)return -1;
 const name=normSearch(c.name),sym=normSearch(c.symbol),id=normSearch(String(c.id||'').replace(/-/g,' '));
 const nameC=compactSearch(c.name),symC=compactSearch(c.symbol),idC=compactSearch(c.id);
 let sc=-1;
 if(sym===q||symC===qc)sc=1000;
 else if(name===q||id===q||nameC===qc||idC===qc)sc=985;
 else if(sym.startsWith(q))sc=920-(sym.length-q.length)*4;
 else if(name.startsWith(q)||id.startsWith(q))sc=900-Math.min(name.length-q.length,30);
 else if(name.split(' ').some(w=>w.startsWith(q))||id.split(' ').some(w=>w.startsWith(q)))sc=860;
 else if(nameC.startsWith(qc)||idC.startsWith(qc))sc=845;
 else if(sym.includes(q))sc=820-sym.indexOf(q)*5;
 else if(name.includes(q)||id.includes(q))sc=800-Math.max(name.indexOf(q),0);
 else if(nameC.includes(qc)||idC.includes(qc))sc=780;
 else if(qc.length>=3){
  const thr=Math.max(1,Math.floor(qc.length/3));let best=99;
  [nameC,symC,idC].concat(nameC.split(/(?=[A-Z])|\s+/)).forEach(f=>{if(!f)return;
   best=Math.min(best,editDist(qc,f),editDist(qc,f.slice(0,qc.length+1)))});
  name.split(' ').forEach(w=>{best=Math.min(best,editDist(q,compactSearch(w)))});
  if(best<=thr)sc=720-best*70;
  else if(nameC.split('').filter((ch,i,a)=>a.indexOf(ch)===i).length&&qc.split('').every(ch=>nameC.includes(ch)))sc=560;
 }
 if(sc<0)return -1;
 const rank=c.market_cap_rank||999;
 return sc+Math.max(0,30-Math.log10(rank+1)*10)+(c.market_cap?Math.min(20,Math.log10(c.market_cap)-6):0)}
function searchCoins(qRaw,limit,base){
 const q=normSearch(qRaw);if(!q)return[];
 return (base||coins).map(c=>({c,sc:coinSearchScore(c,qRaw)})).filter(x=>x.sc>=0)
  .sort((a,b)=>b.sc-a.sc||(a.c.market_cap_rank||999)-(b.c.market_cap_rank||999))
  .slice(0,limit||250).map(x=>x.c)}
function highlightMatch(text,qRaw){
 const t=String(text==null?'':text),q=String(qRaw||'').trim();
 if(!q)return escHtml(t);
 const i=t.toLowerCase().indexOf(q.toLowerCase());
 if(i<0)return escHtml(t);
 return escHtml(t.slice(0,i))+'<mark>'+escHtml(t.slice(i,i+q.length))+'</mark>'+escHtml(t.slice(i+q.length))}
function isContractLike(q){const t=String(q||'').trim();
 return t.length>24||/^0x[0-9a-fA-F]{6,}$/i.test(t)||(typeof detectContract==='function'&&!!detectContract(t))}
function renderSearchSuggestions(){
 const box=$('searchSuggest');if(!box)return;
 const q=String(query||'').trim();
 if(!q||isContractLike(q)||!coins.length){box.innerHTML='';return}
 const sug=searchCoins(q,8);
 if(!sug.length){box.innerHTML='<div class="suggestBox"><div class="suggestTitle">🤔 ارزی با این اسم پیدا نشد؛ املای انگلیسی را چک کن یا چند حرف اول اسم/نماد را بنویس.</div></div>';return}
 const exactish=sug.some(c=>coinSearchScore(c,q)>=800);
 box.innerHTML='<div class="suggestBox"><div class="suggestTitle">'+(exactish?'💡 پیشنهادهای نزدیک — روی ارز بزن تا اسمش کامل و باز شود':'🤔 شاید منظورت اینه؟ — روی ارز بزن تا اسمش کامل و باز شود')+'</div>'+
  sug.map(c=>'<button type="button" class="suggestItem" data-open-coin="'+c.id+'" data-suggest="1" onclick="pickSearchSuggestion(\''+c.id+'\')">'+
   '<img loading="lazy" src="'+c.image+'" alt="">'+
   '<span class="sgNm"><b>'+highlightMatch(c.name,q)+'</b><span>'+highlightMatch(c.symbol.toUpperCase(),q)+' · #'+(c.market_cap_rank||'—')+'</span></span>'+
   '<span class="sgPr"><b>'+money(c.current_price)+'</b><span>'+(usdtToman?fmt(c.current_price*usdtToman,0)+' تومان':'')+'</span></span></button>').join('')+'</div>'}
function pickSearchSuggestion(id){
 const c=coins.find(x=>x.id===id);if(!c){toast('ارز پیدا نشد؛ یک بار بروزرسانی کن.');return}
 const box=$('searchSuggest');if(box)box.innerHTML='';
 const inp=$('search');if(inp){inp.value=c.name;inp.blur()}
 query=c.name;
 if(typeof saveRecentSearch==='function')try{saveRecentSearch(c.name)}catch(e){}
 openCoin(c.id);
 setTimeout(()=>{try{render()}catch(e){} const b=$('searchSuggest');if(b)b.innerHTML=''},60)}
function populateSymbolDatalist(){
 let dl=$('coinSymbolList');
 if(!dl){dl=document.createElement('datalist');dl.id='coinSymbolList';document.body.appendChild(dl)}
 if(coins.length&&dl.children.length!==coins.length)
  dl.innerHTML=coins.map(c=>'<option value="'+c.symbol.toUpperCase()+'" label="'+escHtml(c.name)+'"></option>').join('');
 ['alSymbol','sa2Sym','pfSymbol','jrSymbol','chartWidgetCoin'].forEach(id=>{const el=$(id);if(el&&!el.getAttribute('list'))el.setAttribute('list','coinSymbolList')});
 document.querySelectorAll('input[id^="wgSym"]').forEach(el=>{if(!el.getAttribute('list'))el.setAttribute('list','coinSymbolList')})}
function filtered(){const q=normSearch(query);let base=favFilter==='fav'?coins.filter(c=>isFav(c.id)):coins;if(!q)return base;
 if(isContractLike(query))return base.filter(c=>normSearch(c.name).includes(q)||normSearch(c.symbol).includes(q));
 return searchCoins(query,250,base)}
function render(){
 const list=(typeof dataSaver!=='undefined'&&dataSaver&&!query)?filtered().slice(0,60):filtered();
 $('railCount').textContent=list.length?list.length+' ارز':'';
 $('iconRail').innerHTML=list.map(c=>`<div class="railItem" data-open-coin="${c.id}" onclick="openCoin('${c.id}')">${railStar(c)}<img loading="lazy" src="${c.image}" alt=""><div class="sym">${c.symbol.toUpperCase()}</div><div class="chg ${cls(c.price_change_percentage_24h_in_currency)}" data-livechg="${c.symbol.toUpperCase()}">${pct(c.price_change_percentage_24h_in_currency)}</div></div>`).join('')||emptyStateHTML('🔍','ارزی پیدا نشد','اسم یا نماد دیگری امتحان کن، یا جست‌وجو را پاک کن.','🧹 پاک کردن جست‌وجو','clearCoinSearch()');
 $('coinList').innerHTML=list.map(c=>{const s=score(c);return `<div class="coin" data-open-coin="${c.id}" onclick="openCoin('${c.id}')"><img loading="lazy" src="${c.image}"><div class="nm"><b>${c.name}</b><span>#${c.market_cap_rank||'—'} ${c.symbol.toUpperCase()} · حجم ${money(c.total_volume)}</span><br>${signalBadge(s)}${copyBtns(c.name+' ('+c.symbol.toUpperCase()+')')}</div>${indBtn(c)}${starBtn(c)}<div class="price"><b data-live="${c.symbol.toUpperCase()}">${money(c.current_price)}</b>${liveMark(c.symbol)}<span data-livechg="${c.symbol.toUpperCase()}" class="${cls(c.price_change_percentage_24h_in_currency)}">${pct(c.price_change_percentage_24h_in_currency)}</span><span data-livetoman="${c.symbol.toUpperCase()}">${usdtToman?fmt(c.current_price*usdtToman,0)+' تومان':''}</span><span>${c.ath_change_percentage!=null?'از سقف تاریخی '+pct(c.ath_change_percentage):''}</span></div></div>`}).join('')||'<div class="loading">ارزی پیدا نشد</div>';
 renderSearchSuggestions();populateSymbolDatalist();
 const sigAll=[...coins].filter(c=>!STABLES.has(c.symbol.toUpperCase())).map(c=>({c,cons:consensusSignal(c)}));
 const sigRank=v=>v.startsWith('strong')?0:(v==='buy'||v==='sell')?1:2;
 const sig=sigAll.sort((a,b)=>sigRank(a.cons.verdict)-sigRank(b.cons.verdict)||b.cons.confidence-a.cons.confidence).slice(0,30);
 const waitCount=sigAll.filter(x=>x.cons.verdict==='wait').length;
 $('signalList').innerHTML='<p class="small">🧠 سیگنال اجماعی چندمنبعی با دروازه کیفیت: فقط وقتی تکنیکال چندتایم‌فریمی، حجم/نهنگ، فیوچرز، DEX، اجتماعی/اخبار و وضعیت کلان هم‌جهت باشند «سیگنال قوی» می‌بینی؛ در بازار خنثی یا کم‌نقدینگی می‌گوید «⏸️ صبر کن». الان '+waitCount+' ارز در وضعیت صبر هستند. هیچ سیگنالی سود را تضمین نمی‌کند.</p>'+
  sig.map(({c,cons})=>{return `<div class="coin" onclick="openCoin('${c.id}')"><img src="${c.image}"><div class="nm"><b>${c.name}</b><span>${c.symbol.toUpperCase()} · <b data-live="${c.symbol.toUpperCase()}">${money(c.current_price)}</b>${liveMark(c.symbol)}${usdtToman?' · <span data-livetoman="'+c.symbol.toUpperCase()+'">'+fmt(c.current_price*usdtToman,0)+' تومان</span>':''} · اسپات · 1h ${pct(c.price_change_percentage_1h_in_currency)} · 24h ${pct(c.price_change_percentage_24h_in_currency)}</span><br>${consBadge(cons)}${copyBtns(c.name+' ('+c.symbol.toUpperCase()+')')}</div>${indBtn(c)}${starBtn(c)}</div>`}).join('');
 const spikes=coins.filter(c=>c.market_cap>0).map(c=>({c,vr:c.total_volume/c.market_cap,h1:Math.abs(c.price_change_percentage_1h_in_currency||0)})).filter(x=>x.vr>.18||x.h1>4).sort((a,b)=>b.vr-a.vr).slice(0,20);
 $('spikeList').innerHTML=spikes.length?spikes.map(({c,vr})=>`<div class="coin" onclick="openCoin('${c.id}')"><img src="${c.image}"><div class="nm"><b>${c.name}</b><span>حجم/ارزش بازار ${(vr*100).toFixed(1)}٪ · 1h ${pct(c.price_change_percentage_1h_in_currency)}</span></div><span class="badge ${(c.price_change_percentage_1h_in_currency||0)>=0?'buy':'sell'}">${(c.price_change_percentage_1h_in_currency||0)>=0?'⚡ پامپ؟':'⚠️ ریزش؟'}</span></div>`).join(''):'<p class="small">فعلاً حرکت غیرعادی مهمی بین ارزهای اصلی دیده نمی‌شود.</p>';
 renderTotals();renderFutures();renderUsdtDom();renderPumpDump();renderMetals();checkAlerts();renderFavs();renderHot();renderPortfolio();populateToolCoins();renderHeatmap();populateV21();renderJournal();
}
function totals(){if(!coins.length||!globalData)return null;const total=globalData.total_market_cap.usd;const btc=coins.find(c=>c.id==='bitcoin')?.market_cap||0;const eth=coins.find(c=>c.id==='ethereum')?.market_cap||0;const top10=coins.slice(0,10).reduce((a,c)=>a+(c.market_cap||0),0);
 return{TOTAL:total,TOTAL2:total-btc,TOTAL3:total-btc-eth,TOTAL4:total-top10,dom:globalData.market_cap_percentage.btc}}
function drawBars(cv,labels,vals,color){const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);const max=Math.max(...vals);const bw=cv.width/(vals.length*1.7);
 vals.forEach((v,i)=>{const h=(cv.height-90)*v/max;const px=40+i*(bw*1.55);x.fillStyle=color;x.fillRect(px,cv.height-55-h,bw,h);x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--txt');x.font='bold 24px Arial';x.textAlign='center';x.fillText(labels[i],px+bw/2,cv.height-18);x.font='20px Arial';x.fillText(money(v),px+bw/2,cv.height-65-h)})}
function renderTotals(){const t=totals();if(!t)return;drawBars($('totalChart'),['TOTAL','TOTAL2','TOTAL3','TOTAL4'],[t.TOTAL,t.TOTAL2,t.TOTAL3,t.TOTAL4],'#4f8cff');
 $('totalRows').innerHTML=Object.entries(t).filter(([k])=>k!=='dom').map(([k,v])=>`<div class="row"><span>${k} (تقریبی)</span><b>${money(v)}</b></div>`).join('');
 let hist=[];try{hist=JSON.parse(localStorage.getItem('domHist')||'[]')}catch(e){}
 hist.push({t:Date.now(),d:t.dom});hist=hist.filter((h,i,a)=>i===a.length-1||h.t-a[i-1].t>60000).slice(-120);
 try{localStorage.setItem('domHist',JSON.stringify(hist))}catch(e){}
 const cv=$('domChart'),x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.strokeStyle='#f5b50a';x.lineWidth=4;x.beginPath();
 const ds=hist.map(h=>h.d),mn=Math.min(...ds)-.5,mx=Math.max(...ds)+.5;
 ds.forEach((d,i)=>{const px=30+i*(cv.width-60)/Math.max(ds.length-1,1),py=cv.height-50-(d-mn)/(mx-mn)*(cv.height-100);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke();
 x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--txt');x.font='bold 28px Arial';x.textAlign='center';x.fillText('BTC.D '+t.dom.toFixed(2)+'%',cv.width/2,42)}
let loadAllBusy=false;
async function loadAll(manual,btn){
 if(loadAllBusy){if(manual)toast('⏳ بروزرسانی در حال انجام است، چند لحظه صبر کن…');return}
 loadAllBusy=true;
 if(manual){setBtnLoading(btn||$('refreshBtn'),true);toast('🔄 در حال بروزرسانی داده‌ها…');$('updated').textContent='🔄 در حال بروزرسانی…'}
 const sourceNames=['CoinGecko','CoinGecko Global','ترس و طمع','Binance Futures','Binance ۲۴س','Bybit','Nobitex','Wallex'];
 let mkOk=false,serverFallback=false;
 try{
  const settled=await Promise.allSettled([
   fjRetry('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1&price_change_percentage=1h,24h,7d',20000,2),
   fj('https://api.coingecko.com/api/v3/global'),
   fj('https://api.alternative.me/fng/?limit=1'),
   fj('https://fapi.binance.com/fapi/v1/premiumIndex'),
   fj('https://fapi.binance.com/fapi/v1/ticker/24hr'),
   fj('https://api.bybit.com/v5/market/tickers?category=linear'),
   fj('https://api.nobitex.ir/v2/orderbook/USDTIRT'),
   fj('https://api.wallex.ir/v1/markets')
  ]);
  const [mk,gl,fg,prem,f24,byb,nb,wx]=settled;
  const failed=settled.map((r,i)=>r.status==='fulfilled'?null:sourceNames[i]).filter(Boolean);
  if(mk.status==='fulfilled'&&Array.isArray(mk.value)&&mk.value.length){coins=mk.value;mkOk=true}
  else{
   // پشتیبان سرور: فقط همان ۱۴ ارز؛ خطای CoinGecko نباید کل بروزرسانی را خراب کند.
   try{
    const sd=await fjRetry(CP_SERVER+'/api/coins',30000,2);
    const map=sd&&sd.coins;
    if(sd&&sd.ok===true&&map){
     const names={BTC:'Bitcoin',ETH:'Ethereum',SOL:'Solana',BNB:'BNB',XRP:'XRP',ADA:'Cardano',DOGE:'Dogecoin',LINK:'Chainlink',AVAX:'Avalanche',NEAR:'NEAR Protocol',UNI:'Uniswap',ARB:'Arbitrum',OP:'Optimism',SUI:'Sui'};
     CP_SYMBOLS.forEach(sym=>{
      const x=map[sym];if(!x||!(+x.price>0))return;
      let c=coins.find(y=>String(y.symbol||'').toUpperCase()===sym);
      if(!c){c={id:sym.toLowerCase(),symbol:sym.toLowerCase(),name:names[sym]||sym,image:'',market_cap:0,market_cap_rank:999,total_volume:0,ath_change_percentage:null};coins.push(c)}
      c.current_price=+x.price;
      if(x.change24h!=null)c.price_change_percentage_24h_in_currency=+x.change24h;
      if(x.change1h!=null)c.price_change_percentage_1h_in_currency=+x.change1h;
      if(x.volume24h!=null)c.total_volume=+x.volume24h;
      serverFallback=true;
     });
    }
   }catch(e){failed.push('سرور کریپتوپالس')}
  }
  try{if(gl.status==='fulfilled'&&gl.value&&gl.value.data){globalData=gl.value.data;$('btcDom').textContent=globalData.market_cap_percentage.btc.toFixed(2)+'%';$('totalMcap').textContent=money(globalData.total_market_cap.usd)}}catch(e){if(!failed.includes('CoinGecko Global'))failed.push('CoinGecko Global')}
  try{if(fg.status==='fulfilled'&&fg.value&&fg.value.data&&fg.value.data[0]){const f=fg.value.data[0];fearVal=+f.value;$('fear').textContent=f.value+' / 100'}}catch(e){}
  try{
   if(prem.status==='fulfilled'&&Array.isArray(prem.value)){futures={};futSource='Binance Futures';prem.value.forEach(p=>futures[p.symbol]={price:+p.markPrice,funding:+p.lastFundingRate});
    if(f24.status==='fulfilled'&&Array.isArray(f24.value))f24.value.forEach(t=>{if(futures[t.symbol]){futures[t.symbol].chg24=+t.priceChangePercent;futures[t.symbol].vol=+t.quoteVolume;futures[t.symbol].price=+t.lastPrice}})}
   else if(byb.status==='fulfilled'&&byb.value.result&&byb.value.result.list){futures={};futSource='Bybit Linear';byb.value.result.list.forEach(t=>{if(t.symbol.endsWith('USDT'))futures[t.symbol]={price:+t.lastPrice,funding:+t.fundingRate,chg24:+t.price24hPcnt*100,vol:+t.turnover24h}})}
  }catch(e){failed.push('فیوچرز')}
  try{
   if(nb.status==='fulfilled'&&nb.value.lastTradePrice){usdtToman=+nb.value.lastTradePrice/10}
   else if(wx.status==='fulfilled'){const w=wx.value.result&&wx.value.result.symbols&&wx.value.result.symbols.USDTTMN&&wx.value.result.symbols.USDTTMN.stats&&wx.value.result.symbols.USDTTMN.stats.lastPrice;if(w)usdtToman=+w}
   if(usdtToman)$('usdtToman').textContent=fmt(usdtToman,0);
  }catch(e){}
  const nowT=new Date().toLocaleTimeString('fa-IR');
  let renderOk=false;
  if(coins.length){
   // هر بخش جدا اجرا می‌شود تا خطای یک کارت، داده سالم و پیام موفقیت را از بین نبرد.
   [['نمایش بازار',()=>render()],['قیمت لحظه‌ای',()=>startLive()],['ویجت',()=>syncWidgetData()],['ذخیره آفلاین',()=>{if(typeof saveOfflineCache==='function')saveOfflineCache()}]]
    .forEach(([name,fn])=>{try{fn();if(name==='نمایش بازار')renderOk=true}catch(e){failed.push(name)}});
   const mainSource=mkOk?'CoinGecko':(serverFallback?'سرور کریپتوپالس (۱۴ ارز)':'داده قبلی');
   $('updated').textContent='آخرین بروزرسانی: '+nowT+' · منبع اصلی: '+mainSource+(failed.length?' · پاسخ نداد: '+[...new Set(failed)].join('، '):'');
  }else{
   $('coinList').innerHTML=errorStateHTML('دریافت قیمت‌ها از CoinGecko و سرور ناموفق بود؛ اینترنت یا VPN را بررسی کن.','loadAll(true,null)');
  }
  if(manual){
   if(mkOk&&renderOk)toast(failed.length?('✅ بروزرسانی شد · '+nowT+'؛ فقط '+[...new Set(failed)].join('، ')+' پاسخ نداد'):'✅ بروزرسانی شد · '+nowT);
   else if(serverFallback&&renderOk)toast('✅ با سرور کریپتوپالس بروزرسانی شد · '+nowT+'؛ CoinGecko پاسخ نداد');
   else if(coins.length)toast('🟡 داده قبلی نمایش داده می‌شود؛ منبع اصلی پاسخ نداد: '+([...new Set(failed)].join('، ')||'نامشخص'));
   else toast('⚠️ هیچ منبعی پاسخ نداد؛ اینترنت/VPN را بررسی کن و دوباره بزن');
  }
 }catch(e){
  // فقط خطای پیش‌بینی‌نشده خود مسیر؛ اگر داده روی صفحه هست، خطای سراسری نشان نده.
  if(manual)toast(coins.length?'🟡 داده فعلی حفظ شد؛ بروزرسانی کامل نشد، دوباره بزن':'⚠️ خطا در دریافت داده؛ اینترنت/VPN را بررسی کن');
 }finally{loadAllBusy=false;if(manual)setBtnLoading(btn||$('refreshBtn'),false)}
}
async function loadWhales(){
 $('whaleList').innerHTML='<div class="loading">در حال دریافت معاملات بزرگ…</div>';
 const syms=['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','DOGEUSDT','BNBUSDT'];let all=[];
 await Promise.allSettled(syms.map(async s=>{const d=await fj('https://api.binance.com/api/v3/aggTrades?symbol='+s+'&limit=500');
  d.forEach(t=>all.push({s,price:+t.p,qty:+t.q,val:+t.p*+t.q,buy:!t.m,time:t.T}))}));
 if(!all.length){await Promise.allSettled(syms.map(async s=>{const inst=s.replace('USDT','-USDT');const d=await fj('https://www.okx.com/api/v5/market/trades?instId='+inst+'&limit=100');
  (d.data||[]).forEach(t=>all.push({s:s+' (OKX)',price:+t.px,qty:+t.sz,val:+t.px*+t.sz,buy:t.side==='buy',time:+t.ts}))}))}
 all.sort((a,b)=>b.val-a.val);all=all.slice(0,30);
 $('whaleList').innerHTML=all.length?all.map(t=>`<div class="row"><span>${t.s} · ${t.buy?'🟢 خرید':'🔴 فروش'}<br><small class="small">${new Date(t.time).toLocaleTimeString('fa-IR')}</small></span><b>${money(t.val)}<br><small>${fmt(t.qty,4)} @ ${money(t.price)}</small></b></div>`).join(''):'<p class="small">داده‌ای دریافت نشد (ممکن است Binance در شبکه تو محدود باشد).</p>';
}
async function loadPools(q){
 $('poolList').innerHTML='<div class="loading">در حال جست‌وجوی استخرها…</div>';
 try{const d=await fj('https://api.dexscreener.com/latest/dex/search?q='+encodeURIComponent(q));
  const pairs=(d.pairs||[]).filter(p=>p.liquidity&&p.liquidity.usd>1000).sort((a,b)=>(b.volume?.h24||0)-(a.volume?.h24||0)).slice(0,25);
  $('poolList').innerHTML=pairs.length?pairs.map(p=>{const age=p.pairCreatedAt?Math.max(0,Math.round((Date.now()-p.pairCreatedAt)/86400000))+' روز':'نامشخص';
   return `<div class="pool"><div class="t">${p.baseToken.symbol} / ${p.quoteToken.symbol}</div>
   <div class="small">${p.chainId} · ${p.dexId} · عمر استخر: ${age}<br>قیمت: ${money(+p.priceUsd)}${usdtToman?' · '+fmt(+p.priceUsd*usdtToman,0)+' تومان':''} · تغییر ۲۴ساعته: <span class="${cls(p.priceChange?.h24)}">${pct(p.priceChange?.h24)}</span><br>
   نقدینگی: <b>${money(p.liquidity.usd)}</b> · حجم ۲۴ساعته: <b>${money(p.volume?.h24)}</b> · خرید/فروش ۲۴ساعته: ${p.txns?.h24?.buys||0} / ${p.txns?.h24?.sells||0}<br>
   کانترکت: <span style="direction:ltr;display:inline-block">${p.baseToken.address}</span>${copyBtns(p.baseToken.name+' ('+p.baseToken.symbol+')')}${copyBtns(p.chainId+'\n'+p.baseToken.address)}<br>${tradeBtn(p.url,'دیدن استخر و معامله در DexScreener')}</div></div>`}).join(''):'<p class="small">استخری پیدا نشد.</p>';
 }catch(e){$('poolList').innerHTML='<p class="small">خطا در دریافت DexScreener.</p>'}
}
async function loadArb(){
 $('arbList').innerHTML='<div class="loading">در حال مقایسه قیمت صرافی‌ها…</div>';
 const syms=['BTC','ETH','SOL','XRP','DOGE','ADA','LINK','AVAX','DOT','LTC','NEAR','UNI','ATOM','FIL','ARB','OP','INJ','SUI','PEPE','WIF'];
 const prices={};syms.forEach(s=>prices[s]={});
 const jobs=[
  ['Binance',async()=>{const d=await fj('https://api.binance.com/api/v3/ticker/price');d.forEach(t=>{const s=t.symbol.replace(/USDT$/,'');if(prices[s]&&t.symbol.endsWith('USDT'))prices[s].Binance=+t.price})}],
  ['Bybit',async()=>{const d=await fj('https://api.bybit.com/v5/market/tickers?category=spot');d.result.list.forEach(t=>{const s=t.symbol.replace(/USDT$/,'');if(prices[s]&&t.symbol.endsWith('USDT'))prices[s].Bybit=+t.lastPrice})}],
  ['OKX',async()=>{const d=await fj('https://www.okx.com/api/v5/market/tickers?instType=SPOT');d.data.forEach(t=>{const s=t.instId.replace('-USDT','');if(prices[s]&&t.instId.endsWith('-USDT'))prices[s].OKX=+t.last})}],
  ['KuCoin',async()=>{const d=await fj('https://api.kucoin.com/api/v1/market/allTickers');d.data.ticker.forEach(t=>{const s=t.symbol.replace('-USDT','');if(prices[s]&&t.symbol.endsWith('-USDT'))prices[s].KuCoin=+t.last})}],
  ['Gate',async()=>{const d=await fj('https://api.gateio.ws/api/v4/spot/tickers');d.forEach(t=>{const s=t.currency_pair.replace('_USDT','');if(prices[s]&&t.currency_pair.endsWith('_USDT'))prices[s].Gate=+t.last})}]
 ];
 const res=await Promise.allSettled(jobs.map(j=>j[1]()));
 const ok=jobs.filter((j,i)=>res[i].status==='fulfilled').map(j=>j[0]);
 let rows=[];
 syms.forEach(s=>{const e=Object.entries(prices[s]).filter(([,v])=>v>0);if(e.length<2)return;
  e.sort((a,b)=>a[1]-b[1]);const lo=e[0],hi=e[e.length-1];const spread=(hi[1]-lo[1])/lo[1]*100;
  rows.push({s,lo,hi,spread,net:spread-0.3})});
 rows.sort((a,b)=>b.spread-a.spread);
 $('arbTime').textContent='صرافی‌های پاسخ‌داده: '+(ok.join('، ')||'هیچ‌کدام')+' · زمان: '+new Date().toLocaleTimeString('fa-IR')+' · برآورد خالص = اختلاف منهای ۰٫۳٪ کارمزد/اسلیپیج فرضی';
 $('arbList').innerHTML=rows.length?rows.map(r=>`<div class="pool"><div class="t">${r.s}/USDT <span class="badge ${r.net>0.15?'buy':'hold'}">${r.spread.toFixed(3)}%</span></div>
 ${copyBtns(r.s+'/USDT')}<div class="small">خرید ارزان‌تر: <b>${r.lo[0]}</b> ${money(r.lo[1])}${usdtToman?' ('+fmt(r.lo[1]*usdtToman,0)+' تومان)':''} ← فروش گران‌تر: <b>${r.hi[0]}</b> ${money(r.hi[1])}${usdtToman?' ('+fmt(r.hi[1]*usdtToman,0)+' تومان)':''}<br>برآورد بعد از ۰٫۳٪ هزینه فرضی: <b class="${cls(r.net)}">${r.net.toFixed(3)}٪</b> (بدون کارمزد برداشت و زمان انتقال)</div></div>`).join(''):'<p class="small">داده کافی از صرافی‌ها دریافت نشد؛ اینترنت/VPN را بررسی کن.</p>';
}
function ema(a,p){const k=2/(p+1);let e=a[0];const out=[e];for(let i=1;i<a.length;i++){e=a[i]*k+e*(1-k);out.push(e)}return out}
function rsi(a,p=14){if(a.length<=p)return null;let g=0,l=0;for(let i=a.length-p;i<a.length;i++){const d=a[i]-a[i-1];d>0?g+=d:l-=d}if(l===0)return 100;return 100-100/(1+(g/p)/(l/p))}
function macd(a){const e12=ema(a,12),e26=ema(a,26);const m=a.map((_,i)=>e12[i]-e26[i]);const sig=ema(m,9);return{macd:m[m.length-1],signal:sig[sig.length-1],hist:m[m.length-1]-sig[sig.length-1]}}
function drawLine(cv,vals){const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);const mn=Math.min(...vals),mx=Math.max(...vals);
 x.strokeStyle=vals[vals.length-1]>=vals[0]?'#16c784':'#ea3943';x.lineWidth=3.5;x.beginPath();
 vals.forEach((v,i)=>{const px=20+i*(cv.width-40)/(vals.length-1),py=cv.height-35-(v-mn)/(mx-mn||1)*(cv.height-70);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke();
 x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--mut');x.font='20px Arial';x.fillText(money(mx),24,28);x.fillText(money(mn),24,cv.height-10)}
function faDate(d){if(!d)return'—';try{return new Date(d).toLocaleDateString('fa-IR',{year:'numeric',month:'long',day:'numeric'})}catch(e){return String(d).slice(0,10)}}

// ===== 🛒 از کجا بخرم؟ (CEX/DEX با لینک امن ضد فیشینگ) =====
function escHtml(x){return String(x==null?'':x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
const OFFICIAL_DOMAINS=['binance.com','binance.tr','bybit.com','okx.com','kucoin.com','gate.io','gate.com','mexc.com','bitget.com','htx.com','huobi.com','coinbase.com','kraken.com','crypto.com','bitstamp.net','bitfinex.com','gemini.com','upbit.com','bithumb.com','bitmart.com','bingx.com','lbank.com','whitebit.com','bitrue.com','phemex.com','woo.org','dydx.exchange','hyperliquid.xyz','wallex.ir','nobitex.ir','bitpin.ir','tabdeal.org','ramzinex.com','exir.io','abantether.com','bitbarg.com','dexscreener.com','app.uniswap.org','uniswap.org','pancakeswap.finance','raydium.io','jup.ag','orca.so','curve.finance','app.balancer.fi','balancer.fi','sushi.com','camelot.exchange','aerodrome.finance','velodrome.finance','traderjoexyz.com','lfj.gg','quickswap.exchange','kyberswap.com','meteora.ag','1inch.io','app.1inch.io','coingecko.com','geckoterminal.com','defillama.com','x.com','twitter.com','reddit.com','github.com','t.me','telegram.me','coindesk.com','cointelegraph.com','federalreserve.gov','bls.gov','ledger.com','trezor.io','trustwallet.com','metamask.io','phantom.app','phantom.com','rabby.io','bluewallet.io','electrum.org','tonkeeper.com','safepal.com','play.google.com','apps.apple.com','discord.com','discord.gg','medium.com'];
function safeTradeUrl(raw){
 if(!raw||typeof raw!=='string')return null;
 let u;try{u=new URL(raw.trim())}catch(e){return null}
 if(u.protocol!=='https:')return null;
 const host=u.hostname.toLowerCase();
 if(!host||host.includes('xn--')||/^\d+\.\d+\.\d+\.\d+$/.test(host)||u.username||u.password)return null;
 const ok=OFFICIAL_DOMAINS.some(d=>host===d||host.endsWith('.'+d));
 if(!ok)return null;
 return{url:u.href,domain:host}}
function tradeBtn(raw,label){
 const v=safeTradeUrl(raw);
 if(!v)return `<div class="small">⚠️ لینک تأیید نشده — برای امنیت ضد فیشینگ قابل کلیک نیست. خودت دامنه رسمی صرافی را دستی وارد کن.</div>`;
 return `<button class="tradeBtn" onclick="openExternal(decodeURIComponent('${enc(v.url)}'))">🔗 ${escHtml(label||'رفتن به صفحه خرید و فروش')}</button> <span class="dom">${escHtml(v.domain)}</span>`}
// ===== نسخه ۴٫۱: خرید مستقیم از DEX با تأیید ایمنی =====
// DEXBUY-PURE-START
const DEX_PRETTY=[['uniswap','Uniswap','🦄'],['pancakeswap','PancakeSwap','🥞'],['raydium','Raydium','☀️'],['jupiter','Jupiter','🪐'],['orca','Orca','🐋'],['sushiswap','SushiSwap','🍣'],['sushi','SushiSwap','🍣'],['curve','Curve','🌈'],['balancer','Balancer','⚖️'],['aerodrome','Aerodrome','✈️'],['velodrome','Velodrome','🚲'],['camelot','Camelot','🏰'],['quickswap','QuickSwap','🐉'],['traderjoe','Trader Joe','🎩'],['lfj','LFJ (Trader Joe)','🎩'],['1inch','1inch','🦄'],['meteora','Meteora','☄️'],['kyberswap','KyberSwap','🔷'],['gmx','GMX','📘'],['dydx','dYdX','📐'],['hyperliquid','Hyperliquid','💧']];
function dexPretty(dexId){const d=String(dexId||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const hit=DEX_PRETTY.find(x=>d.includes(x[0]));return hit?{name:hit[1],icon:hit[2]}:{name:String(dexId||'DEX'),icon:'🔀'}}
function buildDexSwapUrl(dexId,chainId,token){
 if(!token||typeof token!=='string')return null;
 const d=String(dexId||'').toLowerCase(),ch=String(chainId||'').toLowerCase(),t=encodeURIComponent(token.trim());
 if(!t)return null;
 if(d.includes('uniswap')){const cm={base:'base',arbitrum:'arbitrum',polygon:'polygon',optimism:'optimism',avalanche:'avalanche',celo:'celo',blast:'blast'};
  return{url:'https://app.uniswap.org/swap?outputCurrency='+t+(cm[ch]?'&chain='+cm[ch]:''),prefilled:true}}
 if(d.includes('pancake'))return{url:'https://pancakeswap.finance/swap?outputCurrency='+t,prefilled:true};
 if(d.includes('raydium'))return{url:'https://raydium.io/swap/?outputMint='+t,prefilled:true};
 if(d.includes('jupiter')||d==='jup')return{url:'https://jup.ag/swap/SOL-'+t,prefilled:true};
 if(d.includes('orca'))return{url:'https://www.orca.so/swap?outputMint='+t,prefilled:true};
 if(d.includes('sushi'))return{url:'https://www.sushi.com/swap?outputCurrency='+t,prefilled:true};
 if(d.includes('aerodrome'))return{url:'https://aerodrome.finance/swap?to='+t,prefilled:true};
 if(d.includes('velodrome'))return{url:'https://velodrome.finance/swap?to='+t,prefilled:true};
 if(d.includes('quickswap'))return{url:'https://quickswap.exchange/#/swap?outputCurrency='+t,prefilled:true};
 if(d.includes('balancer')){const cm={ethereum:['ethereum','ETH'],arbitrum:['arbitrum','ETH'],polygon:['polygon','MATIC'],base:['base','ETH'],avalanche:['avalanche','AVAX'],optimism:['optimism','ETH'],gnosis:['gnosis','XDAI']};
  const m=cm[ch];return m?{url:'https://app.balancer.fi/#/'+m[0]+'/swap/'+m[1]+'/'+t,prefilled:true}:{url:'https://app.balancer.fi/',prefilled:false}}
 if(d.includes('1inch')){const cm={ethereum:[1,'ETH'],bsc:[56,'BNB'],polygon:[137,'MATIC'],arbitrum:[42161,'ETH'],optimism:[10,'ETH'],avalanche:[43114,'AVAX'],base:[8453,'ETH'],gnosis:[100,'XDAI'],fantom:[250,'FTM'],zksync:[324,'ETH'],linea:[59144,'ETH']};
  const m=cm[ch];return m?{url:'https://app.1inch.io/#/'+m[0]+'/simple/swap/'+m[1]+'/'+t,prefilled:true}:{url:'https://app.1inch.io/',prefilled:false}}
 if(d.includes('trader')||d.includes('lfj')){const cm={avalanche:'avalanche',arbitrum:'arbitrum',bsc:'bnb',base:'base'};
  return cm[ch]?{url:'https://lfj.gg/'+cm[ch]+'/swap?outputCurrency='+t,prefilled:true}:{url:'https://traderjoexyz.com/',prefilled:false}}
 if(d.includes('curve'))return{url:'https://curve.finance/',prefilled:false};
 if(d.includes('camelot'))return{url:'https://app.camelot.exchange/',prefilled:false};
 if(d.includes('meteora'))return{url:'https://app.meteora.ag/',prefilled:false};
 if(d.includes('kyber'))return{url:'https://kyberswap.com/',prefilled:false};
 return null}
// DEXBUY-PURE-END
let pendingBuy=null;
function dexBuyBtn(o){
 const pretty=dexPretty(o.dexId),built=buildDexSwapUrl(o.dexId,o.chainId,o.tokenAddress);
 const v=built?safeTradeUrl(built.url):null;
 if(!built||!v)return `<button class="buyNowBtn" disabled>🛒 خرید مستقیم در ${escHtml(pretty.name)} — لینک رسمی تأیید نشد ⚠️</button>`+
  (o.pairUrl?tradeBtn(o.pairUrl,'دیدن استخر در DexScreener'):'');
 const payload=enc(JSON.stringify({...o,dexName:pretty.name,dexIcon:pretty.icon,swapUrl:v.url,domain:v.domain,prefilled:built.prefilled}));
 return `<button class="buyNowBtn" onclick="confirmDexBuy('${payload}')">🛒 خرید در ${pretty.icon} <span style="direction:ltr">${escHtml(pretty.name)}</span><span class="dom2">${escHtml(v.domain)}</span></button>`+
  (o.pairUrl?tradeBtn(o.pairUrl,'دیدن استخر در DexScreener'):'')}
function cexBuyBtn(o){
 const v=safeTradeUrl(o.url);
 if(!v)return `<button class="buyNowBtn" disabled>🛒 خرید در ${escHtml(o.name)} — لینک تأیید نشده ⚠️</button>`;
 const payload=enc(JSON.stringify({...o,url:v.url,domain:v.domain}));
 return `<button class="buyNowBtn" onclick="confirmCexBuy('${payload}')">🛒 خرید در <span style="direction:ltr">${escHtml(o.name)}</span><span class="dom2">${escHtml(v.domain)}</span></button>`}
function showBuyConfirm(html,url){pendingBuy=url;$('buyConfirmBody').innerHTML=html;$('buyConfirm').style.display='flex'}
function closeBuyConfirm(){$('buyConfirm').style.display='none';pendingBuy=null}
function confirmOpenBuy(){const u=pendingBuy;closeBuyConfirm();if(u)openExternal(u)}
function confirmDexBuy(payload){
 let o;try{o=JSON.parse(decodeURIComponent(payload))}catch(e){return}
 const built=buildDexSwapUrl(o.dexId,o.chainId,o.tokenAddress),v=built?safeTradeUrl(built.url):null;
 if(!v){toast('⚠️ لینک این DEX تأیید نشد و باز نمی‌شود');return}
 const liq=+o.liquidityUsd||0;
 const liqWarn=liq&&liq<10000?'<div class="warnBox">🚨 <b>نقدینگی خیلی کم است ('+money(liq)+')</b>؛ خطر اسلیپیج شدید و راگ‌پول بالاست. با مبلغ خیلی کم یا اصلاً وارد نشو و اول بررسی امنیت توکن را بزن.</div>'
  :liq&&liq<50000?'<div class="warnBox">⚠️ نقدینگی این استخر کم است ('+money(liq)+')؛ اسلیپیج را کم نگه دار و با مبلغ کم شروع کن.</div>':'';
 showBuyConfirm(`<h3>🛒 خرید مستقیم در ${escHtml(o.dexIcon||'🔀')} <span style="direction:ltr;display:inline-block">${escHtml(o.dexName||o.dexId)}</span></h3>
 <div class="row"><span>ارز</span><b style="direction:ltr">${escHtml(o.tokenSymbol||'')}</b></div>
 <div class="row"><span>شبکه</span><b style="direction:ltr">${escHtml(o.chainId||'—')}</b></div>
 <div class="row"><span>دامنه رسمی مقصد</span><b style="direction:ltr">${escHtml(v.domain)}</b></div>
 ${liq?'<div class="row"><span>نقدینگی استخر</span><b>'+money(liq)+'</b></div>':''}
 <div class="small">کانترکت توکن (با منبع رسمی پروژه مقایسه کن):<br><span style="direction:ltr;display:inline-block;word-break:break-all">${escHtml(o.tokenAddress||'')}</span>${copyBtns(String(o.tokenAddress||''))}</div>
 ${built.prefilled?'<p class="small">✅ توکن در صفحه سواپ از قبل انتخاب شده؛ با این حال قبل از تأیید، اسم و کانترکت توکن و شبکه کیف پول را دوباره چک کن.</p>'
  :'<p class="small">ℹ️ این DEX انتخاب خودکار توکن ندارد؛ کانترکت بالا را کپی کن و در صفحه سواپ بچسبان تا توکن تقلبی هم‌اسم نخری.</p>'}
 ${liqWarn}
 <div class="warnBox">🛡️ <b>قبل از خرید:</b> کیف پول اصلی را وصل نکن (کیف پول جدا/برنر)، اسلیپیج را چک کن و خیلی بالا نگذار، مبلغ و قیمت نهایی را قبل از امضا بخوان و هرگز سید/کلید خصوصی را هیچ‌جا وارد نکن.</div>
 <button class="miniBtn" onclick="closeBuyConfirm();safetyFromDetail('${escHtml(String(o.chainId||''))}','${escHtml(String(o.tokenAddress||''))}')">🛡️ اول بررسی امنیت این توکن</button>`,v.url)}
function confirmCexBuy(payload){
 let o;try{o=JSON.parse(decodeURIComponent(payload))}catch(e){return}
 const v=safeTradeUrl(o.url);if(!v){toast('⚠️ لینک این صرافی تأیید نشد و باز نمی‌شود');return}
 showBuyConfirm(`<h3>🛒 خرید در <span style="direction:ltr;display:inline-block">${escHtml(o.name)}</span></h3>
 ${o.pair?'<div class="row"><span>جفت معاملاتی</span><b style="direction:ltr">'+escHtml(o.pair)+'</b></div>':''}
 <div class="row"><span>دامنه رسمی مقصد</span><b style="direction:ltr">${escHtml(v.domain)}</b></div>
 <div class="warnBox">🛡️ <b>ضد فیشینگ:</b> قبل از ورود دامنه را با دامنه بالا مقایسه کن؛ رمز و کد تأیید را فقط در سایت رسمی وارد کن و محدودیت کشور/احراز هویت صرافی را قبل از واریز چک کن تا حسابت بسته نشود.</div>`,v.url)}

const DEX_NAME_RE=/uniswap|pancake|raydium|orca|curve|sushi|balancer|camelot|aerodrome|velodrome|trader ?joe|quickswap|kyber|jupiter|meteora|phoenix|serum|dydx|hyperliquid|gmx|pangolin|spookyswap|biswap|apeswap|thena|woofi|syncswap|zkswap|mute|izumi|ambient|velocore|baseswap|alienbase|squadswap|hydradx|oswap|ref finance|stableswap/i;
function trustBadge(t){return t==='green'?'<span class="badge buy">اعتماد بالا 🟢</span>':t==='yellow'?'<span class="badge hold">اعتماد متوسط 🟡</span>':t==='red'?'<span class="badge sell">اعتماد پایین 🔴</span>':''}

// ===== نسخه ۳٫۷: پنل صرافی متمرکز CEX / غیرمتمرکز DEX =====
const CEX_LIST=[
 ['Binance','بایننس','https://www.binance.com','🏦'],['OKX','اوکی‌ایکس','https://www.okx.com','⬛'],
 ['Bybit','بای‌بیت','https://www.bybit.com','🟡'],['KuCoin','کوکوین','https://www.kucoin.com','🟢'],
 ['Gate.io','گیت','https://www.gate.io','🔵'],['MEXC','ام‌ای‌ایکس‌سی','https://www.mexc.com','🟩'],
 ['Bitget','بیت‌گت','https://www.bitget.com','🩵'],['HTX','اچ‌تی‌ایکس','https://www.htx.com','🔷'],
 ['Coinbase','کوین‌بیس','https://www.coinbase.com','🔵'],['Kraken','کراکن','https://www.kraken.com','🟣'],
 ['Crypto.com','کریپتو دات کام','https://crypto.com','🦁'],
 ['Wallex','والکس','https://wallex.ir','🇮🇷'],['Nobitex','نوبیتکس','https://nobitex.ir','🇮🇷'],
 ['Bitpin','بیت‌پین','https://bitpin.ir','🇮🇷'],['Tabdeal','تبدیل','https://tabdeal.org','🇮🇷'],
 ['Ramzinex','رمزینکس','https://ramzinex.com','🇮🇷']];
const DEX_LIST=[
 ['Uniswap','یونی‌سواپ','https://app.uniswap.org','🦄','Ethereum · Base · Arbitrum'],
 ['PancakeSwap','پنکیک‌سواپ','https://pancakeswap.finance','🥞','BNB Chain'],
 ['Raydium','ریدیوم','https://raydium.io','☀️','Solana'],
 ['Jupiter','ژوپیتر','https://jup.ag','🪐','Solana'],
 ['SushiSwap','سوشی‌سواپ','https://www.sushi.com','🍣','Ethereum و چند شبکه'],
 ['Curve','کرو','https://curve.finance','🌈','Ethereum و چند شبکه'],
 ['Balancer','بالانسر','https://app.balancer.fi','⚖️','Ethereum و چند شبکه'],
 ['Orca','اورکا','https://www.orca.so','🐋','Solana'],
 ['Aerodrome','آئرودروم','https://aerodrome.finance','✈️','Base'],
 ['Camelot','کملات','https://camelot.exchange','🏰','Arbitrum'],
 ['QuickSwap','کوییک‌سواپ','https://quickswap.exchange','🐉','Polygon'],
 ['Trader Joe','تریدر جو','https://traderjoexyz.com','🎩','Avalanche'],
 ['1inch','وان‌اینچ','https://app.1inch.io','🦄','تجمیع‌کننده چند شبکه']];
let exOpenKind='',exSelected={cex:'',dex:''};
function exCatalog(kind){return kind==='dex'?DEX_LIST:CEX_LIST}
function exMatches(kind,q){
 const t=String(q||'').trim().toLowerCase();if(!t)return exCatalog(kind);
 return exCatalog(kind).filter(x=>(x[0]+' '+x[1]+' '+(x[4]||'')).toLowerCase().includes(t))}
function renderExList(kind,q){
 const box=$(kind==='dex'?'exListDex':'exListCex');if(!box)return;
 const list=exMatches(kind,q);
 box.innerHTML=list.length?list.map(x=>`<button class="exRow${exSelected[kind]===x[0]?' sel':''}" data-exname="${escHtml(x[0].toLowerCase())}" onclick="selectExchange('${kind}','${escHtml(x[0])}')">
  <span class="exLogo">${x[3]}</span><span class="exNm"><b>${escHtml(x[1])}</b> · <b style="direction:ltr;display:inline-block">${escHtml(x[0])}</b>
  <span>${escHtml(x[4]||x[2].replace('https://',''))}</span></span><span>›</span></button>`).join('')
  :'<p class="small">صرافی‌ای با این اسم پیدا نشد؛ اسم را به فارسی یا انگلیسی دوباره امتحان کن.</p>'}
function toggleExPanel(kind){
 const panel=$(kind==='dex'?'exPanelDex':'exPanelCex'),btn=$(kind==='dex'?'exBtnDex':'exBtnCex');
 const other=$(kind==='dex'?'exPanelCex':'exPanelDex'),otherBtn=$(kind==='dex'?'exBtnCex':'exBtnDex');
 const willOpen=exOpenKind!==kind;
 if(other)other.classList.remove('open');if(otherBtn)otherBtn.classList.remove('on');
 if(panel)panel.classList.toggle('open',willOpen);if(btn)btn.classList.toggle('on',willOpen);
 exOpenKind=willOpen?kind:'';
 if(willOpen){renderExList(kind,'');const inp=panel&&panel.querySelector('.exSearch');if(inp)inp.value=''}
 return willOpen}
function selectExchange(kind,name){
 exSelected[kind]=name;renderExList(kind,'');
 const x=exCatalog(kind).find(v=>v[0]===name);if(!x)return;
 const box=$(kind==='dex'?'exDetailDex':'exDetailCex');if(!box)return;
 const v=safeTradeUrl(x[2]);
 box.innerHTML=`<div class="exDetail"><b>${x[3]} ${escHtml(x[1])} · <span style="direction:ltr;display:inline-block">${escHtml(x[0])}</span></b>
  <div class="small">${kind==='dex'?'صرافی غیرمتمرکز (DEX) · شبکه: <b style="direction:ltr;display:inline-block">'+escHtml(x[4]||'—')+'</b>':'صرافی متمرکز (CEX)'}${v?' · دامنه رسمی: <b style="direction:ltr;display:inline-block">'+escHtml(v.domain)+'</b>':''}</div>
  ${tradeBtn(x[2],'رفتن به سایت رسمی '+x[0])}
  <div class="small">برای دیدن جفت، قیمت دلار/تومان و حجم یک ارز در این صرافی، ارز را در بازار یا سرچ پیدا کن و رویش بزن؛ در صفحه ارز، بخش «از کجا بخرم؟» همین دو گزینه 🏦 CEX و 🔀 DEX را دارد.${kind==='dex'?' قبل از معامله در DEX، کانترکت توکن و شبکه را با منبع رسمی پروژه چک کن.':' قبل از ورود، دامنه سایت را چک کن و رمز و کد تأیید را فقط در سایت رسمی وارد کن.'}</div></div>`;
 box.scrollIntoView({behavior:'smooth',block:'nearest'})}
function toggleBuyPanel(btn,kind){
 const wrap=btn.closest('.buyAccWrap');if(!wrap)return false;
 const panel=wrap.querySelector('.exPanel[data-panel="'+kind+'"]');
 const wasOpen=panel&&panel.classList.contains('open');
 wrap.querySelectorAll('.exPanel').forEach(p=>p.classList.remove('open'));
 wrap.querySelectorAll('.exBtn').forEach(b=>b.classList.remove('on'));
 if(!wasOpen&&panel){panel.classList.add('open');btn.classList.add('on')}
 return !wasOpen}
function filterBuyRows(inp){
 const panel=inp.closest('.exPanel');if(!panel)return 0;
 const q=String(inp.value||'').trim().toLowerCase();let shown=0;
 panel.querySelectorAll('.buyRow').forEach(r=>{
  const hit=!q||(r.getAttribute('data-exname')||'').includes(q)||r.textContent.toLowerCase().includes(q);
  r.style.display=hit?'':'none';if(hit)shown++});
 const empty=panel.querySelector('.exEmpty');if(empty)empty.style.display=shown?'none':'block';
 return shown}

function renderBuySection(c,tickers){
 const sym=c.symbol.toUpperCase();
 const rows=(tickers||[]).filter(t=>t&&t.market&&t.market.name&&!t.is_anomaly&&!t.is_stale)
  .map(t=>({...t,_vol:(t.converted_volume&&t.converted_volume.usd)||0,_dex:DEX_NAME_RE.test(t.market.name)}))
  .sort((a,b)=>((b.trust_score==='green')-(a.trust_score==='green'))||b._vol-a._vol);
 const seen=new Set(),cex=[],dexT=[];
 rows.forEach(t=>{const key=t.market.name+'|'+t.base+'|'+t.target;if(seen.has(key))return;seen.add(key);
  (t._dex?dexT:cex).push(t)});
 const rowHtml=t=>{const pair=escHtml(t.base)+'/'+escHtml(t.target);
  const price=t.converted_last&&t.converted_last.usd?t.converted_last.usd:t.last;
  return `<div class="buyRow" data-exname="${escHtml(t.market.name.toLowerCase())}"><b style="direction:ltr;display:inline-block">${escHtml(t.market.name)}</b> ${trustBadge(t.trust_score)}
   <div class="small">جفت: <b style="direction:ltr;display:inline-block">${pair}</b> · قیمت: <b>${money(price)}</b>${usdtToman&&price?' ('+fmt(price*usdtToman,0)+' تومان)':''} · حجم ۲۴ساعته: <b>${money(t._vol)}</b></div>
   ${cexBuyBtn({name:t.market.name,pair:t.base+'/'+t.target,url:t.trade_url})}</div>`};
 return `<div class="buyAccWrap"><h4>🛒 از کجا بخرم؟ ${escHtml(sym)}</h4>
  <div class="warnBox">🛡️ <b>ضد فیشینگ:</b> لینک‌ها فقط از داده اصلی CoinGecko و DexScreener می‌آیند و دامنه‌شان با فهرست دامنه‌های رسمی چک شده؛ دامنه مقصد کنار هر دکمه نوشته شده. <b>قبل از ورود، دامنه را چک کن؛ رمز و کد تأیید را فقط در سایت رسمی وارد کن.</b> لینکی که دامنه‌اش تأیید نشده باشد اصلاً قابل کلیک نیست.</div>
  <div class="exBtns">
   <button class="exBtn cex on" onclick="toggleBuyPanel(this,'cex')"><span class="exIc">🏦</span>صرافی متمرکز<span class="exEn">CEX</span><span class="exArrow">▾</span></button>
   <button class="exBtn dex" onclick="toggleBuyPanel(this,'dex')"><span class="exIc">🔀</span>صرافی غیرمتمرکز<span class="exEn">DEX</span><span class="exArrow">▾</span></button>
  </div>
  <div class="exPanel open" data-panel="cex">
   <input class="exSearch" type="search" placeholder="🔍 جستجوی صرافی متمرکز… Binance، والکس" autocomplete="off" oninput="filterBuyRows(this)">
   ${cex.length?cex.slice(0,12).map(rowHtml).join(''):'<p class="small">صرافی متمرکزی در داده CoinGecko برای این ارز ثبت نشده است.</p>'}
   <p class="small exEmpty" style="display:none">صرافی متمرکزی با این اسم برای این ارز پیدا نشد.</p>
  </div>
  <div class="exPanel" data-panel="dex">
   <input class="exSearch" type="search" placeholder="🔍 جستجوی صرافی غیرمتمرکز… Uniswap، Raydium، شبکه" autocomplete="off" oninput="filterBuyRows(this)">
   <div id="dexBuyBox"><p class="small">در حال دریافت استخرهای DEX از DexScreener…</p></div>
   ${dexT.length?'<p class="small">بازارهای DEX ثبت‌شده در CoinGecko:</p>'+dexT.slice(0,6).map(rowHtml).join(''):''}
   <p class="small exEmpty" style="display:none">صرافی غیرمتمرکزی با این اسم برای این ارز پیدا نشد.</p>
  </div>
  <p class="small">منبع CEX/DEX: CoinGecko Tickers و DexScreener. قبل از خرید در DEX، کانترکت توکن و شبکه را با منبع رسمی پروژه چک کن؛ توکن تقلبی با اسم مشابه زیاد است.</p></div>`}

async function loadDexBuy(c,platforms){
 const box=$('dexBuyBox');if(!box)return;
 const sym=c.symbol.toUpperCase();let pairs=[];
 const addrs=Object.values(platforms||{}).filter(Boolean).slice(0,3);
 for(const a of addrs){try{const d=await fj('https://api.dexscreener.com/latest/dex/tokens/'+encodeURIComponent(a),9000);
   (d.pairs||[]).forEach(p=>{if(p.baseToken&&p.baseToken.address&&p.baseToken.address.toLowerCase()===String(a).toLowerCase())pairs.push(p)})}catch(e){}}
 if(!pairs.length){try{const d=await fj('https://api.dexscreener.com/latest/dex/search?q='+encodeURIComponent(sym),9000);
   pairs=(d.pairs||[]).filter(p=>p.baseToken&&p.baseToken.symbol&&p.baseToken.symbol.toUpperCase()===sym)}catch(e){}}
 const seen=new Set();
 pairs=pairs.filter(p=>p.liquidity&&p.liquidity.usd>5000&&!seen.has(p.pairAddress)&&(seen.add(p.pairAddress),true))
  .sort((a,b)=>(b.liquidity.usd||0)-(a.liquidity.usd||0)).slice(0,8);
 if(!$('dexBuyBox'))return;
 box.innerHTML=pairs.length?pairs.map(p=>`<div class="buyRow" data-exname="${escHtml((p.dexId+' '+p.chainId).toLowerCase())}">
   <b style="direction:ltr;display:inline-block">${escHtml(p.dexId)}</b> · شبکه: <b style="direction:ltr;display:inline-block">${escHtml(p.chainId)}</b>
   <div class="small">جفت: <b style="direction:ltr;display:inline-block">${escHtml(p.baseToken.symbol)}/${escHtml(p.quoteToken.symbol)}</b> · قیمت: <b>${money(+p.priceUsd)}</b>${usdtToman&&p.priceUsd?' ('+fmt(+p.priceUsd*usdtToman,0)+' تومان)':''}<br>
   نقدینگی: <b>${money(p.liquidity.usd)}</b> · حجم ۲۴ساعته: <b>${money(p.volume&&p.volume.h24)}</b><br>
   کانترکت توکن: <span style="direction:ltr;display:inline-block">${escHtml(p.baseToken.address)}</span>${copyBtns(p.chainId+'\n'+p.baseToken.address)}<br>
   آدرس استخر: <span style="direction:ltr;display:inline-block">${escHtml(p.pairAddress)}</span>${copyBtns(p.chainId+'\n'+p.pairAddress)}</div>
   ${dexBuyBtn({dexId:p.dexId,chainId:p.chainId,tokenAddress:p.baseToken.address,tokenSymbol:p.baseToken.symbol,liquidityUsd:p.liquidity&&p.liquidity.usd,pairUrl:p.url})}</div>`).join('')
  :'<p class="small">استخر DEX معتبری با نقدینگی کافی برای این ارز در DexScreener پیدا نشد.</p>'}

async function openCoin(id,gotoInd){ensureLiveSymbol(coins.find(x=>x.id===id)?.symbol);
 const c=coins.find(x=>x.id===id);if(!c)return;$('modal').style.display='block';
 const s=score(c),f=futures[c.symbol.toUpperCase()+'USDT'];
 $('detail').innerHTML=`<div style="display:flex;gap:12px;align-items:center"><img src="${c.image}" style="width:56px;height:56px;border-radius:50%;background:#fff;padding:3px"><div><h2 style="margin:0;direction:ltr;text-align:right">${c.name}</h2><div class="small">${c.symbol.toUpperCase()} · رتبه ${c.market_cap_rank||'—'}</div>${signalBadge(s)}${copyBtns(c.name+' ('+c.symbol.toUpperCase()+')')}</div>${starBtn(c)}</div>
 <div class="kpis"><div class="kpi"><span>قیمت دلار ⚡</span><b data-live="${c.symbol.toUpperCase()}">${money(c.current_price)}</b></div><div class="kpi"><span>قیمت تومان ⚡</span><b data-livetoman="${c.symbol.toUpperCase()}">${usdtToman?fmt(c.current_price*usdtToman,0):'—'}</b></div><div class="kpi"><span>تغییر ۲۴ساعته</span><b class="${cls(c.price_change_percentage_24h_in_currency)}">${pct(c.price_change_percentage_24h_in_currency)}</b></div>
 <div class="kpi"><span>حجم ۲۴ساعته</span><b>${money(c.total_volume)}</b></div><div class="kpi"><span>ارزش بازار</span><b>${money(c.market_cap)}</b></div><div class="kpi"><span>فیوچرز / فاندینگ</span><b>${f?money(f.price)+' / '+(f.funding*100).toFixed(4)+'%':'—'}</b></div></div>
 <div class="athBox"><h4 style="margin:2px 0 6px">🏆 سقف و کف تاریخی</h4>
 <div class="row"><span>بالاترین قیمت تاریخی (ATH)</span><b>${c.ath?money(c.ath):'—'}</b></div>
 <div class="row"><span>تاریخ بالاترین قیمت</span><b>${faDate(c.ath_date)}</b></div>
 <div class="row"><span>فاصله از بالاترین قیمت</span><b class="${cls(c.ath_change_percentage)}">${pct(c.ath_change_percentage)}</b></div>
 <div class="row"><span>پایین‌ترین قیمت تاریخی (ATL)</span><b>${c.atl?money(c.atl):'—'}</b></div>
 <div class="row"><span>تاریخ پایین‌ترین قیمت</span><b>${faDate(c.atl_date)}</b></div>
 <div class="row"><span>رشد از پایین‌ترین قیمت</span><b class="up">${pct(c.atl_change_percentage)}</b></div>
 <p class="small">منبع: CoinGecko. تاریخ‌ها به تقویم شمسی نمایش داده می‌شوند.</p></div>
 <div id="consBox" class="athBox"><h4 style="margin:2px 0 6px">🧠 سیگنال اجماعی چندمنبعی</h4><div class="small">در حال جمع‌کردن عوامل از همه منابع…</div></div>
 <div id="pdBox" class="athBox"><h4 style="margin:2px 0 6px">🚨 هشدار پامپ و دامپ این ارز</h4><div class="small">در حال محاسبه…</div></div>
 <div id="futBox" class="athBox"></div>
 <div id="yieldBox" class="athBox"></div>
 <div id="llamaBox" class="athBox"></div>
 <div id="arbBox" class="athBox"></div>
 <div id="obBox" class="athBox"><h4 style="margin:2px 0 6px">📚 دفتر سفارش و دیوارها</h4><div class="small">در حال دریافت دفتر سفارش…</div></div>
 <div id="corrBox" class="athBox"><h4 style="margin:2px 0 6px">🔗 همبستگی با بیت‌کوین</h4><div class="small">در حال محاسبه…</div></div>
 <div class="athBox"><h4 style="margin:2px 0 6px">⚡ اقدام سریع</h4>
 <button class="btn" onclick="coinQuickPortfolio('${c.symbol.toUpperCase()}',${c.current_price})">💼 افزودن به پورتفوی با حد ضرر/حد سود</button>
 <button class="btn" onclick="coinQuickAlarm('${c.symbol.toUpperCase()}')">🔔 ساخت آلارم برای این ارز</button>
 <button class="btn" onclick="document.getElementById('indSection').scrollIntoView({behavior:'smooth'})">📈 اندیکاتورهای این ارز</button>
 <button class="btn" onclick="paperQuick('${c.symbol.toUpperCase()}','buy')">🧪 خرید آزمایشی این ارز (پول مجازی)</button>
 <button class="btn" onclick="futQuick('${c.symbol.toUpperCase()}','long')">🎯 لانگ تستی فیوچرز (آموزشی)</button>
 <button class="btn" onclick="futQuick('${c.symbol.toUpperCase()}','short')">🎯 شورت تستی فیوچرز (آموزشی)</button><button class="btn" onclick="openChecklist('${c.id}')">✅ چک‌لیست امنیت قبل از خرید این ارز</button><button class="btn" onclick="shareSignalCard('${c.id}')">🖼️ ساخت کارت سیگنال قابل اشتراک</button><button class="btn" onclick="shareCoinText('${c.id}')">📤 اشتراک‌گذاری این ارز</button></div>
 <div id="srBox" class="athBox"><h4 style="margin:2px 0 6px">🎯 حمایت و مقاومت</h4><div class="small">در حال محاسبه از کندل‌های بازار…</div></div><div id="mtfBox" class="athBox"><h4 style="margin:2px 0 6px">🧭 امتیاز چندتایم‌فریمی</h4><div class="small">در حال بررسی تایم‌فریم‌های ۱ ساعته، ۴ ساعته و روزانه…</div></div>${indSectionHTML(c)}<div id="buyBox" class="athBox"><h4 style="margin:2px 0 6px">🛒 از کجا بخرم؟</h4><div class="small">در حال دریافت صرافی‌ها و لینک‌های امن خرید و فروش…</div></div><div id="extraDetail" class="small">در حال دریافت شبکه، کانترکت و احساسات اجتماعی…</div>`;
 loadDetailAdv(c);loadDetailExtra(c);loadIndicators(c);loadDetailV22(c);loadConsensusDetail(c);
 if(gotoInd)setTimeout(()=>{const el=document.getElementById('indSection');if(el)el.scrollIntoView({behavior:'smooth'})},350);
 try{const d=await fj('https://api.coingecko.com/api/v3/coins/'+id+'?localization=false&tickers=true&market_data=false&community_data=true&developer_data=true');
  const plats=Object.entries(d.platforms||{}).filter(([,v])=>v);
  if($('buyBox'))$('buyBox').innerHTML=renderBuySection(c,d.tickers||[]);
  loadDexBuy(c,d.platforms||{});
  $('extraDetail').innerHTML=`<h4>شبکه و کانترکت</h4>${plats.length?plats.map(([n,a])=>`<div class="row"><span>${n}${copyBtns(n+'\n'+a)}<button class="miniBtn" onclick="safetyFromDetail('${n}','${a}')">🛡️ بررسی امنیت</button></span><b>${a}</b></div>`).join(''):'<p>کانترکت عمومی ثبت نشده (ارز بومی شبکه خودش است).</p>'}
  <div id="socBox" class="athBox"><h4 style="margin:2px 0 6px">🐦 احساسات بازار و شبکه‌های اجتماعی</h4><div class="small">در حال دریافت از CoinGecko، اخبار و DexScreener…</div></div>`;
  loadSocialDetail(c,d);
 }catch(e){$('extraDetail').textContent='دریافت جزئیات تکمیلی ناموفق بود.'}
}
async function loadConsensusDetail(c){
 const box=$('consBox');if(!box)return;
 box.innerHTML=consensusBoxHTML(c,consensusSignal(c));
 await enrichConsensus(c);
 const box2=$('consBox');if(box2)box2.innerHTML=consensusBoxHTML(c,consensusSignal(c));
}
function closeModal(){$('modal').style.display='none'}
let alerts=[];try{alerts=JSON.parse(localStorage.getItem('alerts')||'[]')}catch(e){}
function saveAlerts(){try{localStorage.setItem('alerts',JSON.stringify(alerts))}catch(e){}renderAlerts();renderAlarmHistory();refreshAutoAlarmSummary()}
function renderAlerts(){$('alertList').innerHTML=alerts.map((a,i)=>{const cur=a.cur==='toman'?' تومان':' دلار';return `<div class="alertItem"><span>${a.symbol} · ${{above:'بالاتر از '+fmt(a.value,0)+cur,below:'پایین‌تر از '+fmt(a.value,0)+cur,buy:'سیگنال خرید قوی',sell:'سیگنال فروش قوی',spike:'حجم غیرعادی'}[a.type]}${a.repeat?' · 🔁 تکرار شونده':''}</span><button onclick="alerts.splice(${i},1);saveAlerts()">حذف</button></div>`}).join('')||'<p class="small">آلارمی ثبت نشده است.</p>'}
function addAlert(){const symbol=$('alSymbol').value.trim().toUpperCase(),type=$('alType').value,value=parseFloat($('alValue').value);
 const cur=($('alCur')&&$('alCur').value)||'usd',repeat=!!($('alRepeat')&&$('alRepeat').checked);
 if(!symbol)return toast('نماد ارز را وارد کن');if((type==='above'||type==='below')&&!value)return toast('مقدار قیمت را وارد کن');
 alerts.push({symbol,type,value,cur,repeat,fired:false});saveAlerts();toast('آلارم ثبت شد 🔔');
 if(window.Android&&Android.requestNotify)Android.requestNotify()}
function fireAlert(msg){deliverAlarm({kind:'manual',title:'🔔 آلارم',body:msg,coinId:null})}
function checkAlerts(){alerts.forEach(a=>{const c=coins.find(x=>x.symbol.toUpperCase()===a.symbol);if(!c)return;const s=score(c);let hit=false,msg='';
 const px=a.cur==='toman'?c.current_price*usdtToman:c.current_price;
 const pxTxt=a.cur==='toman'?fmt(px,0)+' تومان ('+money(c.current_price)+')':money(px);
 const tgTxt=a.cur==='toman'?fmt(a.value,0)+' تومان':money(a.value);
 if(a.type==='above'&&px>=a.value){hit=true;msg=a.symbol+' از '+tgTxt+' بالاتر رفت: '+pxTxt}
 if(a.type==='below'&&px<=a.value){hit=true;msg=a.symbol+' از '+tgTxt+' پایین‌تر رفت: '+pxTxt}
 if(a.type==='buy'&&s>=45){hit=true;msg='سیگنال خرید قوی '+a.symbol+' (امتیاز '+s+')'}
 if(a.type==='sell'&&s<=-45){hit=true;msg='سیگنال فروش قوی '+a.symbol+' (امتیاز '+s+')'}
 if(a.type==='spike'&&(c.total_volume/Math.max(c.market_cap,1)>.18||Math.abs(c.price_change_percentage_1h_in_currency||0)>4)){hit=true;msg='حرکت/حجم غیرعادی '+a.symbol+' — بررسی کن'}
 if(hit&&!a.fired){a.fired=true;fireAlert(msg)}if(!hit)a.fired=false});
 try{localStorage.setItem('alerts',JSON.stringify(alerts))}catch(e){}
 checkSignalAlarms();checkPortfolioStops();checkEconAlarms()}

// ===== آلارم خودکار خرید/فروش اسپات و لانگ/شورت فیوچرز =====
let sigAlarm={buy:true,sell:true,fut:true,sens:'balanced',scope:'all',cooldown:30,quietOn:false,quietFrom:'23:00',quietTo:'07:00'};
try{Object.assign(sigAlarm,JSON.parse(localStorage.getItem('sigAlarm')||'{}'))}catch(e){}
let watchlist=[];try{watchlist=JSON.parse(localStorage.getItem('watchlist')||'["BTC","ETH","SOL"]')}catch(e){}
let alarmHistory=[];try{alarmHistory=JSON.parse(localStorage.getItem('alarmHistory')||'[]')}catch(e){}
let sigState={};try{sigState=JSON.parse(localStorage.getItem('sigState')||'{}')}catch(e){}
let bannerCoinId=null,bannerTimer=null;
const SENS={conservative:{spot:65,fut:55,label:'محافظه‌کار: فقط سیگنال اجماعی قوی با اطمینان ۸۰٪ به بالا آلارم می‌دهد؛ آلارم کمتر، اطمینان بیشتر.'},
 balanced:{spot:45,fut:40,label:'متعادل (پیش‌فرض امن): فقط سیگنال اجماعی قوی با اطمینان ۷۰٪ به بالا آلارم می‌دهد.'},
 sensitive:{spot:30,fut:25,label:'حساس: سیگنال اجماعی قوی با اطمینان ۶۰٪ به بالا آلارم می‌دهد؛ آلارم بیشتر، خطای بیشتر.'}};
function saveSigAlarm(){try{localStorage.setItem('sigAlarm',JSON.stringify(sigAlarm))}catch(e){}}
function refreshSigAlarmUI(){
 const set=(id,v)=>{const e=$(id);if(e)e.checked=!!v};
 set('saBuy',sigAlarm.buy);set('saSell',sigAlarm.sell);set('saFut',sigAlarm.fut);set('saQuietOn',sigAlarm.quietOn);
 if($('saCooldown'))$('saCooldown').value=String(sigAlarm.cooldown||30);
 if($('saQuietFrom'))$('saQuietFrom').value=sigAlarm.quietFrom||'23:00';
 if($('saQuietTo'))$('saQuietTo').value=sigAlarm.quietTo||'07:00';
 if($('watchInput'))$('watchInput').value=watchlist.join(', ');
 document.querySelectorAll('#sensSeg button').forEach(b=>b.classList.toggle('on',b.dataset.sens===sigAlarm.sens));
 document.querySelectorAll('#scopeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.scope===sigAlarm.scope));
 if($('sensHint'))$('sensHint').textContent=SENS[sigAlarm.sens].label;
 refreshAutoAlarmSummary()}
function refreshAutoAlarmSummary(){const e=$('autoAlarmSummary');if(!e)return;
 const parts=[];if(sigAlarm.buy)parts.push('🟢 خرید اسپات');if(sigAlarm.sell)parts.push('🔴 فروش اسپات');if(sigAlarm.fut)parts.push('🎯 لانگ/شورت فیوچرز');
 e.textContent=parts.length?('فعال: '+parts.join(' · ')+' · حساسیت: '+({conservative:'محافظه‌کار',balanced:'متعادل',sensitive:'حساس'}[sigAlarm.sens])+' · دامنه: '+(sigAlarm.scope==='watch'?'فقط دیده‌بان ('+watchlist.join(', ')+')':'همه ارزهای برتر')+' · ضد اسپم: هر ارز حداکثر هر '+sigAlarm.cooldown+' دقیقه یک آلارم از هر نوع.')
 :'⚠️ همه آلارم‌های خودکار خاموش‌اند؛ از تنظیمات روشنشان کن.'}
function saveSigAlarmSettings(){
 sigAlarm.buy=$('saBuy').checked;sigAlarm.sell=$('saSell').checked;sigAlarm.fut=$('saFut').checked;
 sigAlarm.cooldown=parseInt($('saCooldown').value)||30;
 sigAlarm.quietOn=$('saQuietOn').checked;sigAlarm.quietFrom=$('saQuietFrom').value||'23:00';sigAlarm.quietTo=$('saQuietTo').value||'07:00';
 saveSigAlarm();refreshAutoAlarmSummary();toast('تنظیمات آلارم ذخیره شد 🔔');
 if(window.Android&&Android.requestNotify)Android.requestNotify()}
function setSensitivity(m){sigAlarm.sens=m;saveSigAlarm();refreshSigAlarmUI();toast('حساسیت آلارم: '+({conservative:'🛡️ محافظه‌کار',balanced:'⚖️ متعادل',sensitive:'⚡ حساس'}[m]))}
function setAlarmScope(m){sigAlarm.scope=m;saveSigAlarm();refreshSigAlarmUI();toast(m==='watch'?'⭐ آلارم فقط برای دیده‌بان':'🌐 آلارم برای همه ارزهای برتر')}
function saveWatchlist(){watchlist=$('watchInput').value.split(/[,\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean);
 try{localStorage.setItem('watchlist',JSON.stringify(watchlist))}catch(e){}
 refreshAutoAlarmSummary();toast('⭐ دیده‌بان ذخیره شد: '+(watchlist.join(', ')||'خالی'))}
function gotoSettings(){try{gotoTab('settings')}catch(e){document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.id==='tab-settings'));document.body.classList.add('settingsOnly');window.scrollTo(0,0)}}
function inQuietHours(){if(!sigAlarm.quietOn)return false;
 const now=new Date(),cur=now.getHours()*60+now.getMinutes();
 const parse=t=>{const[a,b]=(t||'0:0').split(':').map(Number);return a*60+(b||0)};
 const f=parse(sigAlarm.quietFrom),t=parse(sigAlarm.quietTo);
 return f<=t?(cur>=f&&cur<t):(cur>=f||cur<t)}
let alarmVib=true,alarmSoundOn=true;
try{alarmVib=localStorage.getItem('alarmVibration')!=='0';alarmSoundOn=localStorage.getItem('alarmSound')!=='0'}catch(e){}
function refreshAlarmFxUI(){const v=$('alarmVibToggle'),so=$('alarmSoundToggle'),st=$('alarmFxStatus');
 if(v)v.checked=alarmVib;if(so)so.checked=alarmSoundOn;
 if(st)st.textContent='وضعیت فعلی: لرزش آلارم '+(alarmVib?'📳 روشن':'🔇 خاموش')+' · صدای آلارم '+(alarmSoundOn?'🔊 روشن':'🔇 خاموش')}
function setAlarmVib(on){alarmVib=!!on;try{localStorage.setItem('alarmVibration',on?'1':'0')}catch(e){}refreshAlarmFxUI();toast(on?'📳 لرزش آلارم‌ها روشن شد':'🔇 لرزش آلارم‌ها خاموش شد')}
function setAlarmSoundOn(on){alarmSoundOn=!!on;try{localStorage.setItem('alarmSound',on?'1':'0')}catch(e){}refreshAlarmFxUI();toast(on?'🔊 صدای آلارم روشن شد':'🔇 صدای آلارم خاموش شد')}
function alarmSound(kind){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 const ctx=new AC(),notes=(kind==='buy'||kind==='long'||kind==='pump')?[660,880,1174,1568]:(kind==='econ')?[880,880,1174]:[880,660,440,330];
 notes.forEach((fr,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);
  o.frequency.value=fr;g.gain.value=.16;o.start(ctx.currentTime+i*.22);o.stop(ctx.currentTime+i*.22+.2)})}catch(e){}}
function showAlarmBanner(a){const b=$('alarmBanner');if(!b)return;
 bannerCoinId=a.coinId||null;
 b.className=a.kind==='econ'?'econ':(a.kind==='sell'||a.kind==='short'||a.kind==='dump')?'sell':'buy';b.style.display='block';
 $('abTitle').textContent=a.title;$('abBody').textContent=a.body;
 if(bannerTimer)clearTimeout(bannerTimer);bannerTimer=setTimeout(hideAlarmBanner,20000)}
function hideAlarmBanner(){const b=$('alarmBanner');if(b)b.style.display='none';bannerCoinId=null}
function alarmBannerTap(){const id=bannerCoinId;hideAlarmBanner();if(id)openCoin(id)}
function deliverAlarm(a){
 const quiet=inQuietHours()&&a.kind!=='test';
 showAlarmBanner(a);
 if(!quiet){if(alarmSoundOn)alarmSound(a.kind);if(alarmVib){try{navigator.vibrate&&navigator.vibrate(a.kind==='sell'||a.kind==='short'||a.kind==='dump'?[400,150,400,150,400,150,600]:[250,120,250,120,450])}catch(e){}}}
 if(!quiet&&window.Android&&Android.notify)Android.notify(a.title,a.body.replace(/\n/g,' · '));
 if(!quiet&&typeof voiceAlerts!=='undefined'&&voiceAlerts&&a.kind!=='test')speakFa(voiceAlarmText(a));
 if(window.Android&&Android.requestNotify)Android.requestNotify();
 if(a.kind!=='test'){alarmHistory.unshift({t:Date.now(),kind:a.kind,title:a.title,body:a.body,coinId:a.coinId||null,symbol:a.symbol||'',price:a.price||null});
  alarmHistory=alarmHistory.slice(0,80);
  try{localStorage.setItem('alarmHistory',JSON.stringify(alarmHistory))}catch(e){}
  renderAlarmHistory()}}
function renderAlarmHistory(){const e=$('alarmHistory');if(!e)return;
 const icons={buy:'🟢',sell:'🔴',long:'🎯🟢',short:'🎯🔴',manual:'🔔',pump:'🚀',dump:'📉',econ:'🇺🇸'};
 e.innerHTML=alarmHistory.length?alarmHistory.map(h=>`<div class="histItem" onclick="${h.coinId?`openCoin('${h.coinId}')`:''}"><div class="hi">${icons[h.kind]||'🔔'}</div><div class="hb"><b>${h.title}</b><br>${String(h.body||'').replace(/\n/g,'<br>')}<div class="ht">${new Date(h.t).toLocaleString('fa-IR')}</div></div></div>`).join('')
 :'<p class="small">هنوز آلارمی ثبت نشده است. وقتی سیگنال خرید یا فروش قوی شود، اینجا می‌بینی.</p>'}
function clearAlarmHistory(){alarmHistory=[];try{localStorage.removeItem('alarmHistory')}catch(e){}renderAlarmHistory();toast('تاریخچه آلارم پاک شد')}
function testAlarm(){deliverAlarm({kind:'test',title:'🔔 تست آلارم سیگنال',body:'تنظیمات فعلی: صدای آلارم '+(alarmSoundOn?'🔊 روشن':'🔇 خاموش')+' · لرزش آلارم '+(alarmVib?'📳 روشن':'🔇 خاموش')+'\nاگر این بنر را می‌بینی، آلارم کار می‌کند؛ صدا و لرزش طبق همین تنظیمات پخش می‌شود.\n🟢 آلارم خرید = وقت بررسی خرید · 🔴 آلارم فروش = وقت بررسی فروش\nسیگنال قطعی نیست.',coinId:null});
 toast('🔔 آلارم تست فرستاده شد · صدا '+(alarmSoundOn?'روشن':'خاموش')+' · لرزش '+(alarmVib?'روشن':'خاموش'))}
function spotReasons(c){const r=[];
 const h1=c.price_change_percentage_1h_in_currency||0,h24=c.price_change_percentage_24h_in_currency||0,d7=c.price_change_percentage_7d_in_currency||0;
 const vr=c.market_cap?c.total_volume/c.market_cap:0;
 r.push('مومنتوم ۱ساعته '+pct(h1)+' · ۲۴ساعته '+pct(h24)+' · ۷روزه '+pct(d7));
 r.push('حجم/ارزش بازار '+(vr*100).toFixed(1)+'٪'+(vr>.18?' (حجم غیرعادی بالا ⚡)':''));
 return r.join('\n')}
function checkSignalAlarms(){
 if(!coins.length||locked)return;
 const th=SENS[sigAlarm.sens]||SENS.balanced,now=Date.now(),cool=(sigAlarm.cooldown||30)*60000;
 const pool=sigAlarm.scope==='watch'?coins.filter(c=>watchlist.includes(c.symbol.toUpperCase())):coins;
 const cands=[];
 const confTh={conservative:80,balanced:70,sensitive:60}[sigAlarm.sens]||70;
 pool.forEach(c=>{const cons=consensusSignal(c),s=cons.score,sym=c.symbol.toUpperCase();
  const state=(cons.verdict==='strong-buy'&&cons.confidence>=confTh)?'buy':(cons.verdict==='strong-sell'&&cons.confidence>=confTh)?'sell':'none',key='spot:'+sym,prev=sigState[key]||{};
  if(state!=='none'&&prev.state!==state){
   if((state==='buy'&&sigAlarm.buy)||(state==='sell'&&sigAlarm.sell)){
    if(!prev.last||now-prev.last>=cool)cands.push({kind:state,c,s,cons,abs:cons.confidence,key});
   }
   sigState[key]={state,last:prev.last||0};
  }else if(state==='none'&&prev.state&&prev.state!=='none'){sigState[key]={state:'none',last:prev.last||0}}
  else if(!sigState[key])sigState[key]={state,last:0};
 });
 if(sigAlarm.fut){pool.forEach(c=>{const f=futures[c.symbol.toUpperCase()+'USDT'];if(!f||!f.price)return;
  const cons=consensusSignal(c),s=futScore(f),sym=c.symbol.toUpperCase();
  const state=(s>=th.fut&&cons.verdict==='strong-buy'&&cons.confidence>=confTh)?'long':(s<=-th.fut&&cons.verdict==='strong-sell'&&cons.confidence>=confTh)?'short':'none',key='fut:'+sym,prev=sigState[key]||{};
  if(state!=='none'&&prev.state!==state){
   if(!prev.last||now-prev.last>=cool)cands.push({kind:state,c,f,s,cons,abs:cons.confidence,key});
   sigState[key]={state,last:prev.last||0};
  }else if(state==='none'&&prev.state&&prev.state!=='none'){sigState[key]={state:'none',last:prev.last||0}}
  else if(!sigState[key])sigState[key]={state,last:0};
 })}
 try{localStorage.setItem('sigState',JSON.stringify(sigState))}catch(e){}
 if(!cands.length)return;
 cands.sort((a,b)=>b.abs-a.abs);
 // هر ارز فقط یک جهت: قوی‌ترین نامزد اسپات/فیوچرز همان ارز می‌ماند
 const _seenCoin=new Set(),_uniq=[];
 cands.forEach(x=>{const k=x.c.symbol.toUpperCase();
  if(_seenCoin.has(k))return;_seenCoin.add(k);_uniq.push(x)});
 _uniq.slice(0,3).forEach(x=>{
  const c=x.c,sym=c.symbol.toUpperCase(),price=x.f?x.f.price:c.current_price;
  const toman=usdtToman?' ('+fmt(price*usdtToman,0)+' تومان)':'';
  let title,body;
  const cons=x.cons||consensusSignal(c);
  const _dir=(x.kind==='sell'||x.kind==='short')?-1:1,_sp=cons.stopPct||3;
  const _pct=v=>(v>0?'+':'')+v.toFixed(1)+'٪';
  const _lvOk=validLevels(_dir,price,cons.stop,cons.target1,cons.target2,cons.target3||price*(1+_dir*_sp*4/100));
  const _stop=_lvOk?cons.stop:price*(1-_dir*_sp/100);
  const _t1=_lvOk?cons.target1:price*(1+_dir*_sp*2/100),_t2=_lvOk?cons.target2:price*(1+_dir*_sp*3/100),_t3=_lvOk?(cons.target3||price*(1+_dir*_sp*4/100)):price*(1+_dir*_sp*4/100);
  const plan='🎯 ورود: '+money(cons.entryZone[0])+' تا '+money(cons.entryZone[1])+
   '\n🛑 حد ضرر (SL): '+money(_stop)+' ('+_pct(-_dir*_sp)+')'+
   '\n✅ TP1 '+money(_t1)+' ('+_pct(_dir*_sp*2)+') | TP2 '+money(_t2)+' ('+_pct(_dir*_sp*3)+') | TP3 '+money(_t3)+' ('+_pct(_dir*_sp*4)+')'+
   '\nحجم پیشنهادی: حداکثر '+cons.posPct+'٪ سرمایه · اهرم حداکثر '+cons.maxLev+'×\n'+cons.warnings.slice(0,3).join('\n');
  if(x.kind==='buy'){title='🟢 آلارم خرید قوی: '+c.name+' ('+sym+')';
   body='سیگنال خرید قوی اجماعی چندمنبعی — امتیاز '+cons.score+' از ۱۰۰ · اطمینان '+cons.confidence+'٪\nقیمت: '+money(price)+toman+'\n'+spotReasons(c)+'\n'+plan+'\nسیگنال سود را تضمین نمی‌کند؛ با مدیریت سرمایه و حد ضرر وارد شو.'}
  else if(x.kind==='sell'){title='🔴 آلارم فروش قوی: '+c.name+' ('+sym+')';
   body='سیگنال فروش قوی اجماعی چندمنبعی — امتیاز '+cons.score+' از ۱۰۰ · اطمینان '+cons.confidence+'٪\nقیمت: '+money(price)+toman+'\n'+spotReasons(c)+
   '\nاگر داری، وقت بررسی فروش/کم کردن است.\n'+plan+'\nسیگنال سود را تضمین نمی‌کند.'}
  else{const dir=x.kind==='long'?1:-1;
   title=(dir>0?'🎯🟢 آلارم لانگ فیوچرز: ':'🎯🔴 آلارم شورت فیوچرز: ')+c.name+' ('+sym+'USDT)';
   body=(dir>0?'سیگنال خرید فیوچرز (لانگ)':'سیگنال فروش فیوچرز (شورت)')+' — اجماع چندمنبعی با اطمینان '+cons.confidence+'٪ · منبع فیوچرز: '+futSource+
   '\nقیمت: '+money(price)+toman+' · تغییر ۲۴ساعته '+pct(x.f.chg24)+' · فاندینگ '+(x.f.funding!=null?(x.f.funding*100).toFixed(4)+'%':'—')+' · حجم '+money(x.f.vol)+
   '\n'+plan+
   '\n⚠️ فیوچرز و اهرم ریسک لیکویید دارد؛ سیگنال سود را تضمین نمی‌کند.'}
  sigState[x.key]={state:x.kind,last:now};
  deliverAlarm({kind:x.kind,title,body,coinId:c.id,symbol:sym,price});
 });
 try{localStorage.setItem('sigState',JSON.stringify(sigState))}catch(e){}
}

const NAV_PARENT={hot:'menu',charts:'menu',pools:'menu',arb:'menu',whales:'menu',news:'menu',econ:'menu',alarms:'menu',tools:'menu',sources:'menu',heatmap:'menu',gas:'menu',events:'menu',backtest:'menu',journal:'menu',screener:'menu',wallets:'menu',global:'menu',liqmap:'menu',calendar:'menu',checklist:'menu',paper:'menu',safety:'menu',newpairs:'menu',daily:'menu',orderbook:'menu',corr:'menu',learn:'menu',tether:'menu',assistant:'menu',dca:'signals',qr:'menu',goals:'menu',onchain:'menu',chat:'menu',bots:'menu',watchgroups:'menu',taxfee:'menu',mining:'menu',nft:'menu',linkcheck:'menu',airdrops:'menu',shareapp:'menu',intro:'menu',walletguide:'menu'};
function setNavActive(name){const key=NAV_PARENT[name]||name;document.querySelectorAll('nav button').forEach(x=>{const on=x.dataset.tab===key;x.classList.toggle('on',on);x.setAttribute('aria-selected',on?'true':'false')})}
document.querySelectorAll('nav button').forEach(b=>{
 b.addEventListener('pointerdown',()=>{b.classList.add('tap');setTimeout(()=>b.classList.remove('tap'),260)});
 b.onclick=()=>{gotoTab(b.dataset.tab)}});
let _contractTimer=null;
$('search').addEventListener('input',e=>{query=e.target.value;
 // نسخه ۶٫۸: ورودی شبیه کانترکت، رندر سنگین کل بازار را اجرا نمی‌کند (صفحه قفل نمی‌شود)
 // و جست‌وجو خودکار با مکث کوتاه اجرا می‌شود؛ دکمه سبز هم آماده بودنش را نشان می‌دهد.
 const det=typeof detectContract==='function'?detectContract(e.target.value):null;
 refreshContractBtn();
 clearTimeout(_contractTimer);
 if(det&&det.full){const sg=$('searchSuggest');if(sg)sg.innerHTML='';
  _contractTimer=setTimeout(()=>{if(detectContract($('search').value))searchContract()},500);return}
 render();filtered().slice(0,20).forEach(c=>ensureLiveSymbol(c.symbol))});
$('search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();
 const v=e.target.value;if(isContractLike(v)){searchContract();return}
 const top=searchCoins(v,1)[0];if(top)pickSearchSuggestion(top.id);else toast('🤔 ارزی با این اسم پیدا نشد؛ چند حرف اول اسم یا نماد را بنویس.')}});
$('clearSearch').onclick=()=>{query='';$('search').value='';refreshContractBtn();const cr=$('contractResults');if(cr)cr.innerHTML='';const sg=$('searchSuggest');if(sg)sg.innerHTML='';render();$('search').focus()};
$('sourceText').innerHTML=`قیمت و آیکون و ارزش بازار: CoinGecko (۲۵۰ ارز برتر؛ جست‌وجو در همین فهرست فوری است).<br>
قیمت لحظه‌ای: وب‌سوکت عمومی Binance/Bybit/OKX/Gate برای همه ارزهای فهرست که جفت USDT دارند (هر کدام در شبکه تو پاسخ بدهد)؛ ارز بدون جفت USDT و در صورت مسدود بودن وب‌سوکت، بروزرسانی ۶۰ ثانیه‌ای. تعداد ارزهای واقعاً لحظه‌ای بالای اپ نوشته می‌شود.<br>فیوچرز و فاندینگ: Binance و در صورت عدم دسترسی Bybit. معاملات نهنگی: Binance و در صورت عدم دسترسی OKX.<br>بالاترین/پایین‌ترین قیمت تاریخی (ATH/ATL) و تاریخ آن‌ها: CoinGecko.<br>
استخرهای DEX: DexScreener. لینک‌های خرید و فروش هر ارز فقط از CoinGecko و DexScreener می‌آیند و دامنه‌شان با فهرست دامنه‌های رسمی چک می‌شود؛ دامنه مقصد کنار هر لینک نوشته شده و لینک تأییدنشده قابل کلیک نیست (ضد فیشینگ). آربیتراژ: Binance، Bybit، OKX، KuCoin، Gate.<br>
ترس و طمع: alternative.me. قیمت تتر تومان: Nobitex و در صورت عدم پاسخ Wallex.<br>
TOTALها و دامیننس: محاسبه تقریبی از CoinGecko، نه شاخص رسمی TradingView.<br>
احساسات توییتر لحظه‌ای و ورود/خروج خالص نهنگ‌ها داده پولی است و در این نسخه عدد ساختگی برایشان نمایش داده نمی‌شود.<br>
آلارم خودکار خرید/فروش اسپات و لانگ/شورت فیوچرز با عبور امتیاز سیگنال از آستانه حساسیت تنظیمات فعال می‌شود و تاریخچه‌اش در تب آلارم ذخیره می‌شود.<br>این اپ ابزار اطلاع‌رسانی است، نه مشاوره مالی. سیگنال و هشدار پامپ قطعی نیستند؛ قبل از معامله حد ضرر و مدیریت سرمایه داشته باش.<br>علاقه‌مندی‌ها و پورتفوی دستی فقط روی همین گوشی ذخیره می‌شوند و به هیچ صرافی وصل نیستند.<br>Open Interest و نسبت لانگ/شورت و فاندینگ پیشرفته: OKX (عمومی). اخبار: CoinDesk/Cointelegraph از راه RSS عمومی. حمایت/مقاومت و امتیاز چندتایم‌فریمی از کندل‌های Binance و در صورت عدم پاسخ OKX محاسبه می‌شود و تقریبی است.<br>
🚨 هشدار پامپ/دامپ: امتیاز چندعاملی از حجم، مومنتوم، اندیکاتور، حمایت/مقاومت، نهنگ، فیوچرز، DEX، آربیتراژ، اجتماعی/تیم، اخبار، دامیننس تتر و اقتصاد آمریکا؛ عامل بدون داده ناموجود نشان داده و از امتیاز حذف می‌شود. هیچ سیستمی پامپ/دامپ را قطعی پیش‌بینی نمی‌کند.<br>
🇺🇸 اقتصاد آمریکا: BLS، فدرال رزرو نیویورک و FRED؛ تقویم انتشار تقریبی است و پیش‌بینی در منبع عمومی رایگان نیست.<br>
💵 دامیننس تتر: ارزش بازار تتر ÷ ارزش کل بازار (CoinGecko).<br>
🦙 دیفای‌لاما: TVL کل/زنجیره/پروتکل، حجم DEX، کارمزد و درآمد، استیبل‌کوین و مینت/برن، پل و هک از API عمومی DefiLlama؛ آنلاک/Emissions پولی است و عدد ساختگی ندارد.<br>
💰 وام و سود: DefiLlama Yields؛ APY متغیر و غیرتضمینی است و ریسک قرارداد هوشمند، دی‌پگ، ضرر ناپایدار و لیکویید وجود دارد.<br>
🥇 طلا و نقره: قیمت جهانی Gold-API؛ قیمت تومانی برآورد محاسباتی با نرخ تتر است، نه قیمت رسمی بازار ایران.<br>🗺️ نقشه حرارتی از داده CoinGecko است. ⛽ کارمزد شبکه‌ها از RPC عمومی Ethereum/BNB Chain/Polygon/Solana/Tron و mempool.space برای بیت‌کوین می‌آید و هزینه انتقال تقریبی است.<br>🔓 تقویم آنلاک توکن‌ها منبع عمومی رایگان و معتبر ندارد و تاریخ ساختگی نمایش داده نمی‌شود. جریان ETF بیت‌کوین/اتریوم، ذخایر صرافی‌ها و مینت استیبل‌کوین هم منبع عمومی لحظه‌ای و قابل اعتماد ندارند و در این نسخه عدد ساختگی برایشان نیست.<br>📈 بک‌تست روی کندل‌های Binance/OKX با کارمزد فرضی ۰٫۱٪ است و گذشته آینده را تضمین نمی‌کند. 📓 ژورنال و 💾 پشتیبان فقط روی همین گوشی‌اند.<br>🧪 معامله آزمایشی اسپات و 🎯 فیوچرز تستی با پول مجازی‌اند و سفارش واقعی ثبت نمی‌شود؛ قیمت لیکویید و فاندینگ شبیه‌سازی تقریبی است.<br>🛡️ امنیت توکن: GoPlus، Honeypot.is و DexScreener؛ نتیجه قطعی نیست. 🔎 جفت‌ارزهای جدید: GeckoTerminal و DexScreener؛ توکن جدید پرریسک است.<br>📚 دفتر سفارش: Binance/OKX؛ دیوارها می‌توانند جعلی باشند. 🔗 همبستگی از بازده روزانه ۳۰ روزه کندل‌ها محاسبه می‌شود.<br>📱 ویجت صفحه اصلی هر ۳۰ دقیقه با داده CoinGecko و Nobitex تازه می‌شود.<br>🐦 احساسات اجتماعی هر ارز از CoinGecko (رأی جامعه، امتیاز جامعه/توسعه‌دهندگان، ترند)، اخبار CoinDesk/Cointelegraph و بوست DexScreener با لینک‌های امن ضد فیشینگ می‌آید؛ بازدید و لایک لحظه‌ای X API پولی می‌خواهد و عدد ساختگی نمایش داده نمی‌شود. همه لینک‌ها از داخل برنامه با مرورگر/برنامه مربوطه باز می‌شوند و با دکمه برگشت به برنامه برمی‌گردی.<br>🔎 اسکرینر روی همه ۲۵۰ ارز فهرست کار می‌کند و RSI از کندل روزانه Binance/OKX است. 👛 ردیابی کیف پول فقط با آدرس عمومی است و هرگز کلید خصوصی/سید نمی‌خواهد؛ منابع: RPC شبکه‌ها، Blockscout، TronGrid، mempool.space و Solana RPC. 🌍 بازارهای جهانی: Yahoo Finance عمومی. 🗺️ نقشه لیکویید مدل تقریبی بر اساس OI/فاندینگ/نسبت لانگ‌وشورت است، نه داده واقعی صرافی. 🔊 هشدار صوتی با موتور متن‌به‌گفتار خود اندروید است و به زبان نصب‌شده روی گوشی بستگی دارد. 📅 تاریخ هاوینگ از ارتفاع بلاک mempool.space برآورد می‌شود. 🔍 جست‌وجوی کانترکت از CoinGecko و DexScreener است و لینک‌های خرید CEX/DEX ضد فیشینگ چک می‌شوند؛ برای ارزی که داده‌ای نیست، پیام شفاف «داده‌ای نیست» نمایش داده می‌شود.<br>📊 رسم‌های نمودار روی همین گوشی ذخیره می‌شوند. 💵 نرخ تتر از API عمومی نوبیتکس، والکس، بیت‌پین و تبدیل می‌آید. 📶 در حالت کم‌مصرف و آفلاین، آخرین داده ذخیره‌شده با زمانش نمایش داده می‌شود. 📄 گزارش پورتفوی از داده همین گوشی ساخته می‌شود.<br>🤖 دستیار متنی از داده خود برنامه جواب می‌دهد و مدل هوش مصنوعی آنلاین نیست. ⚡ آلارم هوشمند و 👥 آلارم گروهی وقتی برنامه باز است کار می‌کند؛ آلارم قیمت، سیگنال، پامپ/دامپ، حد ضرر و DCA با «فعالیت در پس‌زمینه» هنگام بسته بودن برنامه هم بررسی می‌شود. 🤖 ربات DCA/گرید شبیه‌سازی آموزشی روی کندل گذشته است. 🧮 مالیات برآورد با نرخ واردشده توسط کاربر است و مشاوره مالیاتی نیست. ⛏️ ماینینگ برآورد ساده بر اساس سهم هش‌ریت است. 🖼️ کف قیمت NFT از CoinGecko عمومی است. 📬 هشدار تلگرام فقط با ربات خود کاربر و توکن ذخیره‌شده روی همین گوشی کار می‌کند و توکن در پشتیبان‌گیری نمی‌آید. 🎁 ایردراپ‌ها از فید عمومی Airdrops.io و خبرهای ارزدیجیتال/میهن بلاکچین می‌آیند؛ مهلت و پاداش فقط اگر منبع گفته باشد نشان داده می‌شود و اعتبار هر مورد برچسب دارد.<br>📷 اسکن QR با دوربین و کتابخانه ZXing روی خود گوشی انجام می‌شود و تصویر ارسال نمی‌شود. ⛓️ آنچین بیت‌کوین: Coin Metrics (MVRV، آدرس فعال، جریان صرافی، هش‌ریت) و mempool.space (سختی، مم‌پول، کارمزد)؛ SOPR منبع رایگان معتبر ندارد و ناموجود است. 🪜 امتیاز زمان‌بندی DCA از نمودار، آنچین، ترس و طمع، دامیننس و سیگنال اجماعی ساخته می‌شود و سود را تضمین نمی‌کند.`;

// ===== تنظیمات: تم روز/شب =====
let themeMode='dark';try{themeMode=localStorage.getItem('themeMode')||'dark'}catch(e){}
function effectiveTheme(){return themeMode==='auto'?(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):themeMode}
function applyTheme(){document.documentElement.dataset.theme=effectiveTheme();
 document.querySelectorAll('#themeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.themeMode===themeMode));
 if(coins.length)renderTotals()}
function setThemeMode(m){themeMode=m;try{localStorage.setItem('themeMode',m)}catch(e){}applyTheme();toast(m==='light'?'☀️ حالت روز فعال شد':m==='dark'?'🌙 حالت شب فعال شد':'📱 حالت خودکار سیستم فعال شد')}
if(window.matchMedia)matchMedia('(prefers-color-scheme: light)').addEventListener?.('change',()=>{if(themeMode==='auto')applyTheme()});
// ===== کپی و اشتراک‌گذاری =====
const enc=t=>encodeURIComponent(t);
function copyBtns(text){return `<span class="copyRow"><button class="miniBtn" onclick="event.stopPropagation();copyText(decodeURIComponent('${enc(text)}'))">📋 کپی</button><button class="miniBtn" onclick="event.stopPropagation();shareText(decodeURIComponent('${enc(text)}'))">↗ اشتراک</button></span>`}
async function copyText(text){let ok=false;
 if(window.Android&&Android.copyText){try{Android.copyText(text);ok=true}catch(e){}}
 if(!ok&&navigator.clipboard){try{await navigator.clipboard.writeText(text);ok=true}catch(e){}}
 if(!ok){try{const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();ok=document.execCommand('copy');ta.remove()}catch(e){}}
 toast(ok?'✅ کپی شد':'کپی ناموفق بود')}
function shareText(text){if(window.Android&&Android.shareText){try{Android.shareText('کریپتوپالس',text);return}catch(e){}}
 if(navigator.share){navigator.share({title:'کریپتوپالس',text}).catch(()=>{})}else copyText(text)}
// ===== قفل صفحه PIN =====
function pinHash(pin,salt){if(window.Android&&Android.hashPin){try{return Android.hashPin(pin,salt)}catch(e){}}
 let h1=0xdeadbeef^salt.length,h2=0x41c6ce57;const str=salt+':'+pin;
 for(let r=0;r<5000;r++)for(let i=0;i<str.length;i++){const ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
 return (h2>>>0).toString(16)+(h1>>>0).toString(16)}
function pinEnabled(){try{return localStorage.getItem('pinEnabled')==='1'&&!!localStorage.getItem('pinHash')}catch(e){return false}}
function checkPin(pin){try{return pinEnabled()&&pinHash(pin,localStorage.getItem('pinSalt')||'')===localStorage.getItem('pinHash')}catch(e){return false}}
function refreshPinStatus(){$('pinStatus').textContent=pinEnabled()?'✅ قفل صفحه فعال است. برای تغییر یا خاموش کردن، رمز فعلی را وارد کن.':'قفل صفحه خاموش است. یک رمز ۴ تا ۸ رقمی انتخاب و ذخیره کن.';
 $('curPinLabel').style.display=pinEnabled()?'block':'none';$('curPin').style.display=pinEnabled()?'block':'none'}
function savePin(){const cur=$('curPin').value.trim(),n1=$('newPin').value.trim(),n2=$('newPin2').value.trim();
 if(pinEnabled()&&!checkPin(cur))return toast('رمز فعلی اشتباه است');
 if(!/^\d{4,8}$/.test(n1))return toast('رمز جدید باید ۴ تا ۸ رقم باشد');
 if(n1!==n2)return toast('تکرار رمز با رمز جدید یکی نیست');
 const salt=Math.random().toString(36).slice(2)+Date.now().toString(36);
 try{localStorage.setItem('pinSalt',salt);localStorage.setItem('pinHash',pinHash(n1,salt));localStorage.setItem('pinEnabled','1')}catch(e){return toast('ذخیره رمز ناموفق بود')}
 $('curPin').value=$('newPin').value=$('newPin2').value='';refreshPinStatus();toast('🔒 قفل صفحه فعال شد')}
function disablePin(){if(!pinEnabled())return toast('قفل صفحه از قبل خاموش است');
 if(!checkPin($('curPin').value.trim()))return toast('برای خاموش کردن قفل، رمز فعلی را درست وارد کن');
 try{localStorage.removeItem('pinEnabled');localStorage.removeItem('pinHash');localStorage.removeItem('pinSalt');localStorage.removeItem('bioEnabled')}catch(e){}refreshBioStatus();
 $('curPin').value='';refreshPinStatus();toast('قفل صفحه خاموش شد')}

// ===== 🔐 قفل بیومتریک =====
let bioPending=null;
function bioEnabled(){try{return localStorage.getItem('bioEnabled')==='1'}catch(e){return false}}
function bioStatusCode(){try{if(window.Android&&Android.biometricStatus)return Android.biometricStatus()}catch(e){}return 'unavailable'}
function bioStatusText(code){return{ok:'✅ حسگر اثر انگشت/چهره آماده است.',no_hardware:'⚠️ این گوشی حسگر اثر انگشت/چهره ندارد.',none_enrolled:'⚠️ هنوز اثر انگشت/چهره‌ای در تنظیمات گوشی ثبت نکرده‌ای؛ اول از تنظیمات اندروید ثبتش کن.',unsupported:'⚠️ نسخه اندروید گوشی برای قفل بیومتریک قدیمی است (اندروید ۹ به بالا لازم است).',security_update:'⚠️ حسگر بیومتریک به به‌روزرسانی امنیتی گوشی نیاز دارد؛ گوشی را آپدیت کن یا با رمز PIN وارد شو.',unavailable:'⚠️ حسگر بیومتریک فعلاً در دسترس نیست.'}[String(code).split(':')[0]]||('⚠️ وضعیت بیومتریک نامشخص است ('+code+').')}
function refreshBioStatus(){const t=$('bioToggle'),st=$('bioStatus');if(!t||!st)return;
 t.checked=bioEnabled();
 st.textContent=bioStatusText(bioStatusCode())+(bioEnabled()?' قفل بیومتریک فعال است؛ رمز PIN جایگزین می‌ماند.':'')}
function setBioEnabled(on){
 if(!on){try{localStorage.removeItem('bioEnabled')}catch(e){}refreshBioStatus();toast('قفل بیومتریک خاموش شد');return}
 if(!pinEnabled()){refreshBioStatus();return toast('اول یک رمز PIN ذخیره کن؛ PIN جایگزین اثر انگشت است')}
 const code=bioStatusCode();
 if(code!=='ok'){refreshBioStatus();return toast(bioStatusText(code))}
 bioPending='enable';toast('👆 برای فعال‌سازی، اثر انگشت/چهره را تأیید کن');
 try{Android.authenticateBiometric()}catch(e){bioPending=null;refreshBioStatus();toast('اجرای بیومتریک ناموفق بود')}}
function testBiometric(){const code=bioStatusCode();
 if(code!=='ok')return toast(bioStatusText(code));
 bioPending='test';try{Android.authenticateBiometric()}catch(e){bioPending=null;toast('اجرای بیومتریک ناموفق بود')}}
function bioUnlock(){if(!bioEnabled())return;
 bioPending='unlock';try{Android.authenticateBiometric()}catch(e){bioPending=null;$('lockErr').textContent='بیومتریک اجرا نشد؛ رمز PIN را وارد کن'}}
window.onBiometricResult=function(ok,code,msg){
 const action=bioPending;bioPending=null;
 if(ok){
  if(action==='enable'){try{localStorage.setItem('bioEnabled','1')}catch(e){}refreshBioStatus();toast('🔐 قفل بیومتریک فعال شد')}
  else if(action==='unlock'){locked=false;resetAutoLockTimer();startLive(true);$('lockScreen').style.display='none';$('lockPin').value='';toast('🔓 خوش آمدی')}
  else toast('✅ اثر انگشت درست کار می‌کند');
  return}
 const fa={1:'حسگر بیومتریک فعلاً در دسترس نیست',2:'حسگر نتوانست اثر انگشت/چهره را بخواند؛ دوباره تلاش کن',3:'زمان تأیید تمام شد؛ دوباره تلاش کن',5:'لغو شد',7:'تلاش‌های ناموفق زیاد شد؛ کمی صبر کن یا رمز PIN را بزن',9:'بیومتریک به‌علت تلاش‌های ناموفق قفل شده؛ با رمز PIN وارد شو',10:'لغو شد',11:'اثر انگشت/چهره‌ای در گوشی ثبت نشده؛ از تنظیمات اندروید ثبتش کن',12:'این گوشی حسگر اثر انگشت/چهره ندارد',13:'استفاده از رمز PIN انتخاب شد',15:'حسگر به به‌روزرسانی امنیتی گوشی نیاز دارد'}[code]||('بیومتریک ناموفق بود'+(msg?' ('+msg+')':''));
 if(action==='unlock')$('lockErr').textContent=fa+'؛ یا رمز PIN را وارد کن';
 else{toast('⚠️ '+fa+' (کد '+code+')');const tg=$('bioToggle');if(tg)tg.checked=bioEnabled();const st=$('bioStatus');if(st)st.textContent='⚠️ آخرین تست بیومتریک ناموفق بود: '+fa+' (کد '+code+')'}
 if(action!=='test'&&action!=='enable')refreshBioStatus()};
window.onBiometricFailed=function(){if(bioPending==='unlock')$('lockErr').textContent='اثر انگشت/چهره شناخته نشد؛ دوباره تلاش کن یا رمز PIN را بزن';else toast('👆 شناخته نشد؛ دوباره اثر انگشت/چهره را امتحان کن')};
let locked=false,wasHidden=false;
function lockNow(manual){if(!pinEnabled()){if(manual)toast('اول یک رمز PIN ذخیره کن');return}
 locked=true;stopLive();$('lockErr').textContent='';$('lockPin').value='';$('lockScreen').style.display='flex';
 const bb=$('bioUnlockBtn');if(bb)bb.style.display=bioEnabled()?'block':'none';
 if(bioEnabled())setTimeout(()=>{if(locked)bioUnlock()},450);
 else setTimeout(()=>$('lockPin').focus(),150)}
function tryUnlock(){const pin=$('lockPin').value.trim();
 if(checkPin(pin)){locked=false;resetAutoLockTimer();startLive(true);$('lockScreen').style.display='none';$('lockPin').value='';toast('🔓 خوش آمدی')}
 else{$('lockErr').textContent='رمز اشتباه است، دوباره تلاش کن';$('lockPin').value='';try{navigator.vibrate&&navigator.vibrate(200)}catch(e){}}}
let hiddenAt=0,lastActivityAt=Date.now(),autoLockTimer=null;
function resetAutoLockTimer(){lastActivityAt=Date.now();if(autoLockTimer)clearTimeout(autoLockTimer);autoLockTimer=null;
 const secs=autoLockSecs();if(secs>0&&pinEnabled()&&!locked)autoLockTimer=setTimeout(()=>{if(!locked&&Date.now()-lastActivityAt>=secs*1000)lockNow(false)},secs*1000)}
['pointerdown','touchstart','keydown','wheel'].forEach(ev=>document.addEventListener(ev,()=>{if(!locked)resetAutoLockTimer()},{passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden){wasHidden=true;hiddenAt=Date.now()}else if(wasHidden){wasHidden=false;
 const secs=autoLockSecs();if(secs===0||(secs>0&&Date.now()-hiddenAt>=secs*1000))lockNow(false);else resetAutoLockTimer()}});
window.addEventListener('pageshow',()=>lockNow(false));

// ===== سیگنال فیوچرز (تب جدا) =====
function futScore(f){let s=(f.chg24||0)*2.4;if(f.funding!=null)s+=Math.max(-15,Math.min(15,-f.funding*6000));
 if(f.vol)s+=Math.min(12,Math.log10(Math.max(f.vol,1))-5)*( (f.chg24||0)>=0?1:-1);
 return Math.max(-100,Math.min(100,Math.round(s)))}
function renderFutures(){
 const elL=$('futLong'),elS=$('futShort');if(!elL)return;
 const rows=coins.map(c=>{const f=futures[c.symbol.toUpperCase()+'USDT'];return f&&f.price?{c,f,s:futScore(f),cons:consensusSignal(c)}:null}).filter(Boolean);
 $('futSource').textContent=rows.length?('منبع داده فیوچرز: '+futSource+' · آخرین بروزرسانی '+new Date().toLocaleTimeString('fa-IR')):'داده فیوچرز دریافت نشد؛ اینترنت/VPN را بررسی کن (Binance/Bybit ممکن است محدود باشند).';
 const card=({c,f,s,cons},dir)=>{const e=f.price,_ok=dir>0?(cons.stop<e&&cons.target1>e):(cons.stop>e&&cons.target1<e),stop=_ok?cons.stop:(dir>0?e*0.98:e*1.02),tgt=_ok?cons.target1:(dir>0?e*1.04:e*0.96);
  return `<div class="futCard"><div class="coin" style="border:0;padding:4px" onclick="openCoin('${c.id}')"><img src="${c.image}"><div class="nm"><b>${c.name}</b><span>${c.symbol.toUpperCase()}USDT · <b data-live="${c.symbol.toUpperCase()}">${money(f.price)}</b>${liveMark(c.symbol)} · تغییر ۲۴ساعته <span class="${cls(f.chg24)}">${pct(f.chg24)}</span> · فاندینگ ${f.funding!=null?(f.funding*100).toFixed(4)+'%':'—'} · حجم ${money(f.vol)}</span>${copyBtns(c.name+' ('+c.symbol.toUpperCase()+'USDT)')}</div><span class="badge ${dir>0?'buy':'sell'}">${dir>0?'🟢 لانگ':'🔴 شورت'} · اطمینان اجماع ${cons.confidence}٪</span></div>
  <div class="small">ورود نمونه: <b>${money(e)}</b>${usdtToman?' ('+fmt(e*usdtToman,0)+' تومان)':''} · حد ضرر: <b class="down">${money(stop)}</b> (${dir>0?'-2%':'+2%'}) · هدف: <b class="up">${money(tgt)}</b> (${dir>0?'+4%':'-4%'}) · اهرم پیشنهادی حداکثر: <b>${cons.maxLev}×</b> · حجم حداکثر ${cons.posPct}٪ سرمایه</div>
  <button class="miniBtn" onclick="event.stopPropagation();futQuick('${c.symbol.toUpperCase()}','${dir>0?'long':'short'}')">🧪 معامله تستی ${dir>0?'لانگ':'شورت'} (آموزشی)</button></div>`};
 const longs=rows.filter(r=>r.s>=15&&r.cons.verdict==='strong-buy').sort((a,b)=>b.cons.confidence-a.cons.confidence).slice(0,15);
 const shorts=rows.filter(r=>r.s<=-15&&r.cons.verdict==='strong-sell').sort((a,b)=>b.cons.confidence-a.cons.confidence).slice(0,15);
 elL.innerHTML=longs.length?longs.map(r=>card(r,1)).join(''):'<p class="small">⏸️ فعلاً سیگنال لانگ قویِ اجماعی نیست؛ صبر کن تا عوامل هم‌جهت شوند. معامله نکردن جلوی ضرر را می‌گیرد.</p>';
 elS.innerHTML=shorts.length?shorts.map(r=>card(r,-1)).join(''):'<p class="small">⏸️ فعلاً سیگنال شورت قویِ اجماعی نیست؛ صبر کن تا عوامل هم‌جهت شوند.</p>';
}
// ===== قیمت لحظه‌ای وب‌سوکت (همه ارزها) =====
let liveEnabled=true;try{liveEnabled=localStorage.getItem('liveEnabled')!=='0'}catch(e){}
let liveScope='all';try{liveScope=localStorage.getItem('liveScope')||'all'}catch(e){}
let wsList=[],wsProvider=null,wsTry=0,wsTimer=null,wsWatchdog=null,wsSymbols=[],wsExtra=new Set(),pendingTicks={},lastAlertCheck=0;
let wsGen=0,wsLiveSet=new Set(),wsRequested=0,wsNoPair=0,wsGotTick=false,wsPairCache={},wsRestartTimer=null;
const STABLES=new Set(['USDT','USDC','DAI','FDUSD','TUSD','USDE','PYUSD','USDS','BUSD']);
const SYMBOL_ALIAS={}; /* نگاشت نماد جایگزین فقط وقتی قطعی و یک‌به‌یک باشد */
const ALIAS_REV={};Object.entries(SYMBOL_ALIAS).forEach(([k,v])=>{if(k!==v&&!ALIAS_REV[v])ALIAS_REV[v]=k});
function exSym(sym){return SYMBOL_ALIAS[sym]||sym}
function coinSym(ex){return ALIAS_REV[ex]||ex}
function chunkArr(a,n){const out=[];for(let i=0;i<a.length;i+=n)out.push(a.slice(i,i+n));return out}
function liveMark(sym){sym=String(sym||'').toUpperCase();const on=wsLiveSet.has(sym);
 return `<span data-livemark="${sym}" title="${on?'قیمت لحظه‌ای وب‌سوکت':'بروزرسانی ۶۰ ثانیه‌ای'}">${on?'⚡':'🕐'}</span>`}
function liveStatus(state,txt){const d=$('liveDot'),t=$('liveStatus');if(!d)return;
 d.className=state==='on'?'on':state==='off'?'off':'';
 t.textContent=txt}
function refreshLiveSeg(){document.querySelectorAll('#liveSeg button').forEach(b=>b.classList.toggle('on',(b.dataset.liveMode==='on')===liveEnabled));
 document.querySelectorAll('#liveScopeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.liveScope===liveScope))}
function setLiveEnabled(on){liveEnabled=on;try{localStorage.setItem('liveEnabled',on?'1':'0')}catch(e){}refreshLiveSeg();
 if(on){toast('⚡ قیمت لحظه‌ای روشن شد');startLive(true)}else{stopLive();liveStatus('off','⏸ قیمت لحظه‌ای خاموش است؛ بروزرسانی هر ۶۰ ثانیه');toast('قیمت لحظه‌ای خاموش شد')}}
function setLiveScope(m){liveScope=m;try{localStorage.setItem('liveScope',m)}catch(e){}refreshLiveSeg();
 toast(m==='all'?'🌐 قیمت لحظه‌ای برای همه ارزها':'🔋 قیمت لحظه‌ای فقط برای ارزهای اصلی');
 if(liveEnabled)startLive(true)}
function liveSymbols(){
 const seen=new Set(),out=[];
 const add=sym=>{sym=String(sym||'').toUpperCase().trim();
  if(!sym||STABLES.has(sym)||seen.has(sym)||!/^[A-Z0-9]{2,15}$/.test(sym))return;
  seen.add(sym);out.push(sym)};
 const base=coins.filter(c=>!STABLES.has(c.symbol.toUpperCase()));
 (liveScope==='main'?base.slice(0,40):base).forEach(c=>add(c.symbol));
 if(typeof favs!=='undefined')coins.filter(c=>favs.includes(c.id)).forEach(c=>add(c.symbol));
 if(typeof watchlist!=='undefined')watchlist.forEach(add);
 if(typeof holdings!=='undefined')holdings.forEach(h=>add(h.sym));
 if(typeof alerts!=='undefined')alerts.forEach(a=>add(a.symbol));
 wsExtra.forEach(add);
 return out}
function ensureLiveSymbol(sym){if(!sym)return;sym=String(sym).toUpperCase();
 if(STABLES.has(sym)||wsSymbols.includes(sym)||wsExtra.has(sym))return;
 wsExtra.add(sym);
 if(liveEnabled&&!document.hidden&&!locked){if(wsRestartTimer)clearTimeout(wsRestartTimer);
  wsRestartTimer=setTimeout(()=>{wsRestartTimer=null;startLive(true)},600)}}
function closeSockets(){wsList.forEach(w=>{try{w.onclose=null;w.onerror=null;w.onmessage=null;w.close()}catch(e){}});wsList=[]}
function stopLive(){wsGen++;if(wsTimer){clearTimeout(wsTimer);wsTimer=null}
 if(wsWatchdog){clearTimeout(wsWatchdog);wsWatchdog=null}
 if(wsRestartTimer){clearTimeout(wsRestartTimer);wsRestartTimer=null}
 closeSockets();wsProvider=null;wsGotTick=false;wsLiveSet=new Set();
 document.querySelectorAll('[data-livemark]').forEach(el=>{el.textContent='🕐';el.title='بروزرسانی ۶۰ ثانیه‌ای'})}
const WS_PROVIDERS=[
 {name:'Binance',chunk:50,
  url:syms=>'wss://stream.binance.com:9443/stream?streams='+syms.map(s=>exSym(s).toLowerCase()+'usdt@miniTicker').join('/'),
  pairsUrl:'https://api.binance.com/api/v3/ticker/price',
  pairsParse:d=>new Set(d.filter(t=>t.symbol.endsWith('USDT')).map(t=>t.symbol.replace(/USDT$/,''))),
  parse:d=>{const t=d.data;if(!t||!t.s)return null;return{sym:coinSym(t.s.replace(/USDT$/,'')),price:+t.c,chg:t.o?(+t.c-+t.o)/+t.o*100:null,vol:+t.q}}},
 {name:'Bybit',subChunk:10,url:()=>'wss://stream.bybit.com/v5/public/spot',
  sub:syms=>JSON.stringify({op:'subscribe',args:syms.map(s=>'tickers.'+exSym(s)+'USDT')}),
  pairsUrl:'https://api.bybit.com/v5/market/instruments-info?category=spot&limit=1000',
  pairsParse:d=>new Set((d.result?.list||[]).filter(t=>t.quoteCoin==='USDT'&&t.status==='Trading').map(t=>t.baseCoin)),
  parse:d=>{const t=d.data;if(!t||!t.symbol||!t.lastPrice)return null;return{sym:coinSym(t.symbol.replace(/USDT$/,'')),price:+t.lastPrice,chg:t.price24hPcnt!=null?+t.price24hPcnt*100:null,vol:+t.turnover24h}}},
 {name:'OKX',subChunk:50,url:()=>'wss://ws.okx.com/ws/v5/public',
  sub:syms=>JSON.stringify({op:'subscribe',args:syms.map(s=>({channel:'tickers',instId:exSym(s)+'-USDT'}))}),
  pairsUrl:'https://www.okx.com/api/v5/public/instruments?instType=SPOT',
  pairsParse:d=>new Set((d.data||[]).filter(t=>t.quoteCcy==='USDT'&&t.state==='live').map(t=>t.baseCcy)),
  parse:d=>{const t=d.data&&d.data[0];if(!t||!t.instId)return null;return{sym:coinSym(t.instId.replace('-USDT','')),price:+t.last,chg:t.open24h?(+t.last-+t.open24h)/+t.open24h*100:null,vol:+t.volCcy24h}}},
 {name:'Gate',subChunk:50,url:()=>'wss://api.gateio.ws/ws/v4/',
  sub:syms=>JSON.stringify({time:Math.floor(Date.now()/1000),channel:'spot.tickers',event:'subscribe',payload:syms.map(s=>exSym(s)+'_USDT')}),
  pairsUrl:'https://api.gateio.ws/api/v4/spot/currency_pairs',
  pairsParse:d=>new Set(d.filter(t=>t.quote==='USDT'&&t.trade_status==='tradable').map(t=>t.base)),
  parse:d=>{const t=d.result;if(!t||!t.currency_pair||d.event!=='update')return null;return{sym:coinSym(t.currency_pair.replace('_USDT','')),price:+t.last,chg:t.change_percentage!=null?+t.change_percentage:null,vol:+t.quote_volume}}}
];
async function discoverPairs(prov){
 if(wsPairCache[prov.name])return wsPairCache[prov.name];
 try{const d=await fj(prov.pairsUrl,7000);const set=prov.pairsParse(d);
  if(set&&set.size>20){wsPairCache[prov.name]=set;return set}}catch(e){}
 return null}
/* هر ارز به اولین صرافیِ در دسترس که جفت USDT دارد سپرده می‌شود تا پوشش بیشینه شود */
function assignSymbols(syms,provPairs){
 const assign={},unassigned=[];
 syms.forEach(sym=>{const hit=provPairs.find(pp=>pp.pairs&&pp.pairs.has(exSym(sym)));
  if(hit){(assign[hit.name]=assign[hit.name]||[]).push(sym)}else unassigned.push(sym)});
 return{assign,unassigned}}
let wsProvState={},wsBadProv={};
function provLabel(){const names=Object.keys(wsProvState).filter(n=>wsProvState[n].got);
 return names.length?names.join('+'):wsProvider}
function openWsChunk(prov,syms,gen){
 let w;try{w=new WebSocket(prov.url(syms))}catch(e){return null}
 w._prov=prov.name;w._syms=syms;wsList.push(w);
 w.onopen=()=>{if(gen!==wsGen)return;
  if(prov.sub){chunkArr(syms,prov.subChunk||50).forEach(part=>{try{w.send(prov.sub(part))}catch(e){}})}};
 w.onmessage=ev=>{if(gen!==wsGen)return;let d;try{d=JSON.parse(ev.data)}catch(e){return}
  const tick=prov.parse(d);if(!tick||!tick.price||!isFinite(tick.price))return;
  if(wsProvState[prov.name])wsProvState[prov.name].got=true;
  if(!wsGotTick){wsGotTick=true;wsTry=0;
   liveStatus('on','⚡ متصل به '+prov.name+' — در حال دریافت قیمت '+wsRequested+' ارز…')}
  wsProvider=provLabel();
  wsLiveSet.add(tick.sym);pendingTicks[tick.sym]=tick};
 w.onerror=()=>{try{w.close()}catch(e){}};
 w.onclose=()=>{wsList=wsList.filter(x=>x!==w);
  if(gen!==wsGen||!liveEnabled||document.hidden||locked)return;
  if(wsList.length){ /* یک تکه قطع شد ولی بقیه زنده‌اند: همان تکه را دوباره وصل کن */
   setTimeout(()=>{if(gen===wsGen&&liveEnabled&&!document.hidden&&!locked)openWsChunk(prov,syms,gen)},5000);return}
  if(wsGotTick)liveStatus('off','⚡ قیمت لحظه‌ای قطع شد؛ در حال اتصال دوباره… (بروزرسانی ۶۰ ثانیه‌ای فعال است)');
  scheduleWsRetry(!wsGotTick)};
 return w}
async function startLive(force){
 if(!liveEnabled||document.hidden||locked||!coins.length)return;
 const syms=liveSymbols();if(!syms.length)return;
 if(wsList.length&&!force&&syms.join()===wsSymbols.join())return;
 const gen=++wsGen;
 if(wsTimer){clearTimeout(wsTimer);wsTimer=null}
 if(wsWatchdog){clearTimeout(wsWatchdog);wsWatchdog=null}
 closeSockets();wsSymbols=syms;wsGotTick=false;wsLiveSet=new Set();wsProvider=null;wsProvState={};
 liveStatus('wait','⚡ قیمت لحظه‌ای: در حال اتصال برای '+(liveScope==='all'?'همه ':'')+syms.length+' ارز…');
 const now=Date.now();
 const provPairs=await Promise.all(WS_PROVIDERS.map(async prov=>{
  if(wsBadProv[prov.name]&&now-wsBadProv[prov.name]<300000)return{name:prov.name,prov,pairs:null};
  return{name:prov.name,prov,pairs:await discoverPairs(prov)}}));
 if(gen!==wsGen||!liveEnabled||document.hidden||locked)return;
 const reachable=provPairs.filter(pp=>pp.pairs);
 if(!reachable.length){
  /* هیچ RESTای پاسخ نداد: زنجیره قدیمی، یک صرافی با همه نمادها */
  const prov=WS_PROVIDERS[wsTry%WS_PROVIDERS.length];
  wsRequested=syms.length;wsNoPair=0;wsProvState[prov.name]={got:false,syms};
  (prov.chunk?chunkArr(syms,prov.chunk):[syms]).forEach(part=>openWsChunk(prov,part,gen));
 }else{
  const{assign,unassigned}=assignSymbols(syms,reachable);
  wsRequested=syms.length-unassigned.length;wsNoPair=unassigned.length;
  reachable.forEach(pp=>{const mine=assign[pp.name];if(!mine||!mine.length)return;
   wsProvState[pp.name]={got:false,syms:mine};
   (pp.prov.chunk?chunkArr(mine,pp.prov.chunk):[mine]).forEach(part=>openWsChunk(pp.prov,part,gen))});
 }
 if(!wsList.length){scheduleWsRetry(true);return}
 wsWatchdog=setTimeout(async()=>{
  if(gen!==wsGen||!liveEnabled||document.hidden||locked)return;
  const dead=Object.keys(wsProvState).filter(n=>!wsProvState[n].got);
  if(!dead.length)return;
  if(!wsGotTick){ /* هیچ صرافی‌ای تیک نداد */
   dead.forEach(n=>{wsBadProv[n]=Date.now();delete wsPairCache[n]});
   closeSockets();scheduleWsRetry(true);return}
  /* صرافی‌های بی‌تیک را کنار بگذار و ارزهایشان را به بقیه بسپار */
  const orphans=[];
  dead.forEach(n=>{wsBadProv[n]=Date.now();delete wsPairCache[n];
   (wsProvState[n].syms||[]).forEach(s2=>{if(!wsLiveSet.has(s2))orphans.push(s2)});
   delete wsProvState[n]});
  wsList.filter(w=>dead.includes(w._prov)).forEach(w=>{try{w.onclose=null;w.close()}catch(e){}});
  wsList=wsList.filter(w=>!dead.includes(w._prov));
  if(!orphans.length)return;
  const alive=WS_PROVIDERS.filter(prov=>wsProvState[prov.name]&&wsProvState[prov.name].got);
  const provPairs2=await Promise.all(alive.map(async prov=>({name:prov.name,prov,pairs:await discoverPairs(prov)})));
  if(gen!==wsGen||!liveEnabled||document.hidden||locked)return;
  const{assign,unassigned}=assignSymbols(orphans,provPairs2.filter(pp=>pp.pairs));
  wsNoPair+=unassigned.length;wsRequested-=unassigned.length;
  Object.entries(assign).forEach(([name,mine])=>{const prov=WS_PROVIDERS.find(x=>x.name===name);
   wsProvState[name].syms=(wsProvState[name].syms||[]).concat(mine);
   (prov.chunk?chunkArr(mine,prov.chunk):[mine]).forEach(part=>openWsChunk(prov,part,gen))});
 },12000);
}
function scheduleWsRetry(advance){
 if(wsTimer||!liveEnabled||document.hidden||locked)return;
 if(advance)wsTry++;
 const delay=Math.min(30000,2000*Math.pow(1.7,Math.min(wsTry,6)));
 liveStatus('wait','⚡ قیمت لحظه‌ای: تلاش دوباره تا '+Math.round(delay/1000)+' ثانیه دیگر… (بروزرسانی ۶۰ ثانیه‌ای فعال است)');
 wsTimer=setTimeout(()=>{wsTimer=null;startLive(true)},delay)}
function flushTicks(){
 const syms=Object.keys(pendingTicks);if(!syms.length)return;
 syms.forEach(sym=>{const tick=pendingTicks[sym];const c=coins.find(x=>x.symbol.toUpperCase()===sym);
  const old=c?c.current_price:null;
  if(c){c.current_price=tick.price;if(tick.chg!=null)c.price_change_percentage_24h_in_currency=tick.chg;if(tick.vol)c.total_volume=tick.vol}
  const fut=futures[sym+'USDT'];if(fut)fut.price=tick.price;
  document.querySelectorAll('[data-live="'+sym+'"]').forEach(el=>{el.textContent=money(tick.price);
   if(old&&tick.price!==old){el.classList.remove('tickUp','tickDown');void el.offsetWidth;el.classList.add(tick.price>old?'tickUp':'tickDown')}});
  if(tick.chg!=null)document.querySelectorAll('[data-livechg="'+sym+'"]').forEach(el=>{el.textContent=pct(tick.chg);el.className=el.className.replace(/\b(up|down)\b/g,'').trim()+' '+cls(tick.chg)});
  if(usdtToman)document.querySelectorAll('[data-livetoman="'+sym+'"]').forEach(el=>{el.textContent=fmt(tick.price*usdtToman,0)+(el.closest('.kpi')?'':' تومان')});
  document.querySelectorAll('[data-livemark="'+sym+'"]').forEach(el=>{if(el.textContent!=='⚡'){el.textContent='⚡';el.title='قیمت لحظه‌ای وب‌سوکت'}});
 });
 pendingTicks={};
 if(wsProvider)liveStatus('on','⚡ متصل به '+wsProvider+' — '+wsLiveSet.size+' ارز لحظه‌ای'+(wsNoPair?' · '+wsNoPair+' ارز بدون جفت USDT (🕐 ۶۰ ثانیه‌ای)':'')+' · آخرین تیک '+new Date().toLocaleTimeString('fa-IR'));
 if(Date.now()-lastAlertCheck>5000){lastAlertCheck=Date.now();checkAlerts()}
}
setInterval(flushTicks,700);
async function refreshToman(){if(document.hidden||locked)return;
 try{const nb=await fj('https://api.nobitex.ir/v2/orderbook/USDTIRT',8000);
  if(nb.lastTradePrice){usdtToman=+nb.lastTradePrice/10;$('usdtToman').textContent=fmt(usdtToman,0);return}}catch(e){}
 try{const wx=await fj('https://api.wallex.ir/v1/markets',8000);const w=wx.result?.symbols?.USDTTMN?.stats?.lastPrice;
  if(w){usdtToman=+w;$('usdtToman').textContent=fmt(usdtToman,0)}}catch(e){}}
setInterval(refreshToman,45000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopLive()}else if(!locked){startLive(true)}});

applyTheme();refreshTapVibUI();refreshAlarmFxUI();refreshPinStatus();refreshBioStatus();refreshLiveSeg();refreshSigAlarmUI();renderAlarmHistory();lockNow(false);
if(!liveEnabled)liveStatus('off','⏸ قیمت لحظه‌ای خاموش است؛ بروزرسانی هر ۶۰ ثانیه');
$('lockPin').addEventListener('keydown',e=>{if(e.key==='Enter')tryUnlock()});

// ===== ⭐ علاقه‌مندی‌ها (Favorites) =====
let favs=[];try{favs=JSON.parse(localStorage.getItem('favs')||'[]')}catch(e){}
function isFav(id){return favs.includes(id)}
function saveFavs(){try{localStorage.setItem('favs',JSON.stringify(favs))}catch(e){}}
function starBtn(c){const on=isFav(c.id);return `<button class="starBtn ${on?'on':''}" title="علاقه‌مندی" onclick="toggleFav('${c.id}',event)">${on?'⭐':'☆'}</button>`}
function railStar(c){const on=isFav(c.id);return `<button class="railStar" title="علاقه‌مندی" onclick="toggleFav('${c.id}',event)">${on?'⭐':'☆'}</button>`}
function toggleFav(id,ev){if(ev)ev.stopPropagation();const c=coins.find(x=>x.id===id);const sym=c?c.symbol.toUpperCase():'';
 if(isFav(id)){favs=favs.filter(x=>x!==id);toast('☆ از علاقه‌مندی‌ها حذف شد'+(c?': '+c.name:''))}
 else{favs.push(id);toast('⭐ به علاقه‌مندی‌ها اضافه شد'+(c?': '+c.name:''))}
 saveFavs();
 // هم‌گام‌سازی با دیده‌بان آلارم
 if(sym){if(isFav(id)&&!watchlist.includes(sym))watchlist.push(sym);
  if(!isFav(id))watchlist=watchlist.filter(x=>x!==sym);
  try{localStorage.setItem('watchlist',JSON.stringify(watchlist))}catch(e){}
  if($('watchInput'))$('watchInput').value=watchlist.join(', ');refreshAutoAlarmSummary()}
 render();if(($('modal').style.display==='block'||$('modal').style.display==='flex')&&c)openCoin(id)}
function setFavFilter(m){favFilter=m;document.querySelectorAll('#favSeg button').forEach(b=>b.classList.toggle('on',b.dataset.favf===m));render()}
function setFavAlarmOnly(on){sigAlarm.scope=on?'watch':'all';saveSigAlarm();refreshSigAlarmUI();
 toast(on?'🔔 آلارم فقط برای علاقه‌مندی‌ها فعال شد':'🔔 آلارم برای همه ارزهای برتر فعال شد')}
function coinRow(c,extra){const s=score(c);return `<div class="coin" onclick="openCoin('${c.id}')"><img loading="lazy" src="${c.image}"><div class="nm"><b>${c.name}</b><span>${c.symbol.toUpperCase()} · ${extra||''}</span><br>${signalBadge(s)}${copyBtns(c.name+' ('+c.symbol.toUpperCase()+')')}</div>${indBtn(c)}${starBtn(c)}<div class="price"><b data-live="${c.symbol.toUpperCase()}">${money(c.current_price)}</b>${liveMark(c.symbol)}<span data-livechg="${c.symbol.toUpperCase()}" class="${cls(c.price_change_percentage_24h_in_currency)}">${pct(c.price_change_percentage_24h_in_currency)}</span><span data-livetoman="${c.symbol.toUpperCase()}">${usdtToman?fmt(c.current_price*usdtToman,0)+' تومان':''}</span></div></div>`}
function renderFavs(){const el=$('favList');if(!el)return;
 const chk=$('favAlarmOnly');if(chk)chk.checked=(sigAlarm.scope==='watch');
 const list=coins.filter(c=>isFav(c.id));
 el.innerHTML=list.length?list.map(c=>coinRow(c,'حجم '+money(c.total_volume))).join('')
  :'<div class="favEmpty">⭐ هنوز ارزی را نشانه‌دار نکرده‌ای.<br>در لیست بازار، نوار آیکون‌ها یا صفحه هر ارز روی ستاره ☆ بزن تا این‌جا بیاید.</div>'}
// ===== 🔥 داغ‌ترین‌ها =====
function renderHot(){if(!coins.length)return;const base=coins.filter(c=>(c.market_cap||0)>1e7);
 const fill=(id,arr,extra)=>{const e=$(id);if(e)e.innerHTML=arr.length?arr.map(c=>coinRow(c,extra(c))).join(''):'<p class="small">داده‌ای نیست.</p>'};
 fill('hotGainers',[...base].sort((a,b)=>(b.price_change_percentage_24h_in_currency||0)-(a.price_change_percentage_24h_in_currency||0)).slice(0,8),c=>'رشد ۲۴ساعته '+pct(c.price_change_percentage_24h_in_currency));
 fill('hotLosers',[...base].sort((a,b)=>(a.price_change_percentage_24h_in_currency||0)-(b.price_change_percentage_24h_in_currency||0)).slice(0,8),c=>'ریزش ۲۴ساعته '+pct(c.price_change_percentage_24h_in_currency));
 fill('hotVolume',[...base].sort((a,b)=>(b.total_volume||0)-(a.total_volume||0)).slice(0,8),c=>'حجم ۲۴ساعته '+money(c.total_volume));
 fill('hotVolatile',[...base].sort((a,b)=>(Math.abs(b.price_change_percentage_1h_in_currency||0)+Math.abs(b.price_change_percentage_24h_in_currency||0))-(Math.abs(a.price_change_percentage_1h_in_currency||0)+Math.abs(a.price_change_percentage_24h_in_currency||0))).slice(0,8),c=>'۱ساعته '+pct(c.price_change_percentage_1h_in_currency)+' · ۲۴ساعته '+pct(c.price_change_percentage_24h_in_currency))}
// ===== 💼 پورتفوی دستی =====
let holdings=[];try{holdings=JSON.parse(localStorage.getItem('holdings')||'[]')}catch(e){}
function saveHoldings(){try{localStorage.setItem('holdings',JSON.stringify(holdings))}catch(e){}}
function addHolding(){const sym=$('pfSymbol').value.trim().toUpperCase(),amt=parseFloat($('pfAmount').value),buy=parseFloat($('pfBuy').value);
 const sl=parseFloat($('pfStop')?$('pfStop').value:''),tp=parseFloat($('pfTarget')?$('pfTarget').value:''),trail=parseFloat($('pfTrail')?$('pfTrail').value:'');
 if(!sym||!(amt>0)||!(buy>0))return toast('نماد، مقدار و قیمت خرید را کامل وارد کن');
 const h={sym,amt,buy,sl:sl>0?sl:null,tp:tp>0?tp:null,trail:trail>0?trail:null,peak:null,firedSL:false,firedTP:false,warnedSL:false,pf:(typeof activePfId==='function'?activePfId():'main')};
 if(editingHolding>=0&&holdings[editingHolding]){holdings[editingHolding]={...holdings[editingHolding],...h,peak:holdings[editingHolding].peak};editingHolding=-1;toast('💼 '+sym+' ویرایش شد')}
 else{holdings.push(h);toast('💼 '+sym+' به پورتفوی اضافه شد')}
 saveHoldings();renderPortfolio();checkPortfolioStops();
 if(window.Android&&Android.requestNotify)Android.requestNotify()}
function delHolding(i){holdings.splice(i,1);if(editingHolding===i)editingHolding=-1;saveHoldings();renderPortfolio()}
function renderPortfolio(){const el=$('pfList'),sum=$('pfSummary');if(!el)return;
 if(typeof renderPfManager==='function')renderPfManager();
 const _act=(typeof activePfId==='function'?activePfId():'main');
 const _mine=holdings.filter(h=>(h.pf||'main')===_act);
 if(!_mine.length){el.innerHTML='<div class="favEmpty">💼 این پورتفوی خالی است؛ اولین دارایی‌ات را بالا ثبت کن.</div>';if(sum)sum.innerHTML='';if(typeof renderPortfolioPro==='function')renderPortfolioPro([],0,0,0);return}
 let totVal=0,totCost=0,totRisk=0;
 const rows=holdings.map((h,i)=>({h,i})).filter(x=>(x.h.pf||'main')===_act).map(({h,i})=>{const c=coins.find(x=>x.symbol.toUpperCase()===h.sym);
  const price=c?c.current_price:null,val=price!=null?price*h.amt:null,cost=h.buy*h.amt;
  if(val!=null){totVal+=val;totCost+=cost}
  const pl=val!=null?val-cost:null,plp=pl!=null&&cost?pl/cost*100:null;
  const sl=price!=null?effectiveStop(h,price):(h.sl||null),tp=h.tp||null;
  const risk=(sl&&price!=null&&price>sl)?(price-sl)*h.amt:0;totRisk+=risk;
  return{h,i,c,price,val,cost,pl,plp,sl,tp,risk}});
 el.innerHTML=rows.map(({h,i,price,val,pl,plp,sl,tp,risk})=>{
  const alloc=totVal&&val!=null?(val/totVal*100):null;
  return `<div class="alertItem"><span><b style="direction:ltr">${h.sym}</b> · ${fmt(h.amt,6)} عدد · خرید ${money(h.buy)}${alloc!=null?' · سهم از پورتفوی '+alloc.toFixed(1)+'٪':''}<br>
  <span class="small">قیمت فعلی ${price!=null?'<b data-live="'+h.sym+'">'+money(price)+'</b>'+liveMark(h.sym):'یافت نشد'}${usdtToman&&price!=null?' (<span data-livetoman="'+h.sym+'">'+fmt(price*usdtToman,0)+' تومان</span>)':''} · ارزش ${val!=null?money(val):'—'}${usdtToman&&val!=null?' ('+fmt(val*usdtToman,0)+' تومان)':''}<br>
  سود/ضرر: <b class="${cls(pl||0)}">${pl!=null?(pl>=0?'+':'')+money(pl)+' ('+pct(plp)+')':'—'}</b><br>
  🛑 حد ضرر: <b>${sl?money(sl):'ثبت نشده'}</b>${sl&&price!=null?' · فاصله '+((price/sl-1)*100).toFixed(1)+'٪ · ریسک تا حد ضرر '+money(risk)+(usdtToman?' ('+fmt(risk*usdtToman,0)+' تومان)':''):''}${h.trail?' · متحرک '+h.trail+'٪':''}<br>
  🎯 حد سود: <b>${tp?money(tp):'ثبت نشده'}</b>${tp&&price!=null?' · فاصله '+((tp/price-1)*100).toFixed(1)+'٪':''}</span></span>
  <span><button onclick="editHolding(${i})">ویرایش</button> <button onclick="delHolding(${i})">حذف</button></span></div>`}).join('');
 const tpl=totVal-totCost;
 if(sum)sum.innerHTML=`<div class="toolOut">💼 ارزش «${(typeof pfName==='function'?pfName(_act):'پورتفوی')}»: <b>${money(totVal)}</b>${usdtToman?' · <b>'+fmt(totVal*usdtToman,0)+' تومان</b>':''}<br>سرمایه واردشده: <b>${money(totCost)}</b> · سود/ضرر کل: <b class="${cls(tpl)}">${(tpl>=0?'+':'')+money(tpl)} (${totCost?pct(tpl/totCost*100):'—'})</b><br>🛑 مجموع ریسک تا حد ضررها: <b class="down">${money(totRisk)}</b>${usdtToman?' ('+fmt(totRisk*usdtToman,0)+' تومان)':''}${totVal?' · '+((totRisk/totVal)*100).toFixed(1)+'٪ از ارزش پورتفوی':''}</div>`;
 if(typeof renderPortfolioPro==='function')renderPortfolioPro(rows,totVal,totCost,totRisk)}
// ===== 🧮 ابزارها =====
function populateToolCoins(){const sel=$('cvCoin');if(!sel||!coins.length)return;const cur=sel.value;
 sel.innerHTML=coins.slice(0,100).map(c=>`<option value="${c.id}">${c.name} (${c.symbol.toUpperCase()})</option>`).join('');
 if(cur)sel.value=cur}
function num(id){return parseFloat($(id).value)}
function calcConvert(){const c=coins.find(x=>x.id===$('cvCoin').value),amt=num('cvAmount');
 if(!c||!(amt>=0))return toast('ارز و مقدار را وارد کن');
 const usd=amt*c.current_price;
 $('cvOut').innerHTML=`<div class="toolOut">${fmt(amt,6)} <b>${c.symbol.toUpperCase()}</b> = <b>${money(usd)}</b>${usdtToman?'<br>= <b>'+fmt(usd*usdtToman,0)+' تومان</b> (تتر '+fmt(usdtToman,0)+' تومان)':''}<br>قیمت هر واحد: <b>${money(c.current_price)}</b></div>`}
function calcPosition(){const cap=num('psCapital'),risk=num('psRisk'),entry=num('psEntry'),stop=num('psStop');
 if(!(cap>0)||!(risk>0)||!(entry>0)||!(stop>0)||entry===stop)return toast('همه عددها را درست وارد کن (ورود و حد ضرر نباید برابر باشند)');
 const riskUsd=cap*risk/100,dist=Math.abs(entry-stop),qty=riskUsd/dist,pos=qty*entry;
 $('psOut').innerHTML=`<div class="toolOut">مبلغ ریسک این معامله: <b>${money(riskUsd)}</b><br>حجم معامله: <b>${fmt(qty,6)} واحد</b> · ارزش پوزیشن: <b>${money(pos)}</b><br>فاصله ورود تا حد ضرر: <b>${(dist/entry*100).toFixed(2)}%</b>${pos>cap?'<br>⚠️ ارزش پوزیشن از سرمایه بیشتر است؛ در اسپات ممکن نیست و در فیوچرز یعنی اهرم لازم داری.':''}</div>`}
function liqApprox(entry,lev,dir){return dir==='long'?entry*(1-1/lev):entry*(1+1/lev)}
function calcPnl(){const dir=$('plDir').value,margin=num('plMargin'),lev=num('plLev'),entry=num('plEntry'),exit=num('plExit');
 if(!(margin>0)||!(lev>0)||!(entry>0)||!(exit>0))return toast('همه عددها را وارد کن');
 const pos=margin*lev,qty=pos/entry,move=(exit-entry)/entry*(dir==='long'?1:-1),pnl=pos*move,roe=pnl/margin*100;
 $('plOut').innerHTML=`<div class="toolOut">ارزش پوزیشن: <b>${money(pos)}</b> · مقدار: <b>${fmt(qty,6)} واحد</b><br>
 سود/ضرر: <b class="${cls(pnl)}">${(pnl>=0?'+':'')+money(pnl)} (${pct(roe)} روی مارجین)</b><br>
 قیمت لیکویید تقریبی: <b class="down">${money(liqApprox(entry,lev,dir))}</b> (بدون کارمزد و حاشیه نگهداری)</div>`}
function calcDca(){const amt=num('dcaAmt'),n=Math.round(num('dcaN')),price=num('dcaPrice'),g=num('dcaGrowth');
 if(!(amt>0)||!(n>0)||!(price>0)||isNaN(g))return toast('عددها را کامل وارد کن');
 let units=0;for(let i=0;i<n;i++){const p=price*(1+(g/100)*(n===1?0:i/(n-1)));units+=amt/p}
 const invested=amt*n,endPrice=price*(1+g/100),endVal=units*endPrice,avg=invested/units;
 $('dcaOut').innerHTML=`<div class="toolOut">سرمایه کل: <b>${money(invested)}</b> در ${n} پله<br>میانگین قیمت خرید: <b>${money(avg)}</b> · مقدار جمع‌شده: <b>${fmt(units,6)} واحد</b><br>ارزش در قیمت پایانی فرضی ${money(endPrice)}: <b>${money(endVal)}</b> · سود/ضرر فرضی: <b class="${cls(endVal-invested)}">${money(endVal-invested)}</b><br><span class="small">فرض رشد خطی قیمت است؛ نتیجه واقعی بازار متفاوت خواهد بود.</span></div>`}
// ===== 📰 اخبار =====
async function loadNews(){const el=$('newsList');el.innerHTML='<div class="loading">در حال دریافت اخبار…</div>';
 const feeds=[['CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'],['Cointelegraph','https://cointelegraph.com/rss']];
 for(const [name,url] of feeds){try{const d=await fj('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),15000);
   if(d.status==='ok'&&d.items&&d.items.length){
    el.innerHTML='<p class="small">منبع: '+name+' · '+new Date().toLocaleTimeString('fa-IR')+'</p>'+d.items.slice(0,15).map(it=>{
     const t=it.pubDate?new Date(it.pubDate.replace(' ','T')).toLocaleString('fa-IR'):'';
     return `<div class="newsItem" onclick="openExternal(decodeURIComponent('${enc(it.link||'')}'))"><div class="nt">${it.title||''}</div><div class="small">${name} · ${t}</div></div>`}).join('');
    return}}catch(e){}}
 el.innerHTML='<p class="small">دریافت اخبار ناموفق بود؛ اینترنت/VPN را بررسی و دوباره تلاش کن. خبر ساختگی نمایش داده نمی‌شود.</p>'}
// ===== 📊 فیوچرز پیشرفته (OKX عمومی) =====
async function loadFutAdv(){const el=$('futAdv');el.innerHTML='<div class="loading">در حال دریافت Open Interest و نسبت لانگ/شورت…</div>';
 const syms=['BTC','ETH','SOL','XRP','DOGE','ADA','LINK','AVAX'];
 const rows=await Promise.all(syms.map(async sym=>{const inst=sym+'-USDT-SWAP';let oi=null,ls=null,fh=null;
  try{const d=await fj('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId='+inst,9000);if(d.data&&d.data[0])oi=+d.data[0].oiUsd}catch(e){}
  try{const d=await fj('https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio?ccy='+sym+'&period=1H',9000);if(d.data&&d.data[0])ls=+d.data[0][1]}catch(e){}
  try{const d=await fj('https://www.okx.com/api/v5/public/funding-rate-history?instId='+inst+'&limit=3',9000);if(d.data)fh=d.data.map(x=>(+x.fundingRate*100).toFixed(4)+'%').join(' · ')}catch(e){}
  const f=futures[sym+'USDT'],price=f?f.price:(coins.find(c=>c.symbol.toUpperCase()===sym)||{}).current_price;
  return{sym,oi,ls,fh,price}}));
 const ok=rows.filter(r=>r.oi!=null||r.ls!=null);
 if(!ok.length){el.innerHTML='<p class="small">داده پیشرفته فیوچرز دریافت نشد؛ اینترنت/VPN را بررسی کن. عدد ساختگی نمایش داده نمی‌شود.</p>';return}
 el.innerHTML='<p class="small">منبع: OKX (داده عمومی) · '+new Date().toLocaleTimeString('fa-IR')+'</p>'+ok.map(r=>{
  const longPct=r.ls!=null?(r.ls/(1+r.ls)*100):null;
  return `<div class="pool"><div class="t">${r.sym}/USDT Perpetual</div><div class="small">
  Open Interest: <b>${r.oi!=null?money(r.oi):'—'}</b><br>
  نسبت لانگ/شورت حساب‌ها: <b>${r.ls!=null?r.ls.toFixed(2):'—'}</b>${longPct!=null?' (لانگ '+longPct.toFixed(0)+'٪ · شورت '+(100-longPct).toFixed(0)+'٪)':''}<br>
  فاندینگ‌های اخیر: <b style="direction:ltr">${r.fh||'—'}</b><br>
  ${r.price?'لیکویید تقریبی اهرم ۱۰× — لانگ: <b class="down">'+money(liqApprox(r.price,10,'long'))+'</b> · شورت: <b class="down">'+money(liqApprox(r.price,10,'short'))+'</b>':'پ'}
  </div></div>`}).join('')}
// ===== 🎯 حمایت/مقاومت + امتیاز چندتایم‌فریمی =====
async function getKlines(sym,interval,limit){ // خروجی: {opens,closes,highs,lows,vols,bvols,src}
 limit=limit||120;
 try{const k=await fj('https://api.binance.com/api/v3/klines?symbol='+sym+'USDT&interval='+interval+'&limit='+limit,9000);
  if(Array.isArray(k)&&k.length>30)return{opens:k.map(x=>+x[1]),closes:k.map(x=>+x[4]),highs:k.map(x=>+x[2]),lows:k.map(x=>+x[3]),vols:k.map(x=>+x[7]),bvols:k.map(x=>+x[5]),src:'Binance'}}catch(e){}
 const bar={'15m':'15m','1h':'1H','4h':'4H','1d':'1D','1w':'1W','1M':'1M'}[interval]||interval;
 const d=await fj('https://www.okx.com/api/v5/market/candles?instId='+sym+'-USDT&bar='+bar+'&limit='+Math.min(limit,300),9000);
 if(!d.data||d.data.length<30)throw new Error('no candles');
 const rows=[...d.data].reverse();
 return{opens:rows.map(x=>+x[1]),closes:rows.map(x=>+x[4]),highs:rows.map(x=>+x[2]),lows:rows.map(x=>+x[3]),vols:rows.map(x=>+x[7]),bvols:rows.map(x=>+x[5]),src:'OKX'}}
function tfScore(closes){let s=0;const e20=ema(closes,20).pop(),e50=ema(closes,50).pop(),r=rsi(closes),m=macd(closes),last=closes[closes.length-1];
 s+=e20>e50?35:-35;s+=last>e20?20:-20;s+=m.hist>0?20:-20;
 if(r!=null)s+=r>70?-15:r<30?15:(r-50)*0.5;
 return Math.max(-100,Math.min(100,Math.round(s)))}
async function loadDetailAdv(c){const sym=c.symbol.toUpperCase();
 try{const [h1,h4,d1]=await Promise.allSettled([getKlines(sym,'1h'),getKlines(sym,'4h'),getKlines(sym,'1d')]);
  const parts=[['۱ ساعته',h1],['۴ ساعته',h4],['روزانه',d1]].filter(([,r])=>r.status==='fulfilled');
  const mtf=$('mtfBox'),sr=$('srBox');if(!mtf||!sr)return;
  if(!parts.length){mtf.innerHTML='<h4 style="margin:2px 0 6px">🧭 امتیاز چندتایم‌فریمی</h4><div class="small">کندل بازار دریافت نشد؛ اینترنت/VPN را بررسی کن.</div>';
   sr.innerHTML='<h4 style="margin:2px 0 6px">🎯 حمایت و مقاومت</h4><div class="small">داده کندل در دسترس نیست.</div>';return}
  const scores=parts.map(([label,r])=>({label,s:tfScore(r.value.closes),src:r.value.src}));
  const avg=Math.round(scores.reduce((a,x)=>a+x.s,0)/scores.length);
  mtf.innerHTML='<h4 style="margin:2px 0 6px">🧭 امتیاز چندتایم‌فریمی</h4>'+
   scores.map(x=>`<div class="row"><span>تایم‌فریم ${x.label}</span><b class="${cls(x.s)}">${x.s>0?'+':''}${x.s} ${x.s>=25?'🟢 صعودی':x.s<=-25?'🔴 نزولی':'🟡 خنثی'}</b></div>`).join('')+
   `<div class="row"><span>امتیاز کلی چندتایم‌فریمی</span><b class="${cls(avg)}">${avg>0?'+':''}${avg}</b></div>
    <p class="small">از EMA20/50، RSI و MACD روی کندل‌های ${scores[0].src} محاسبه شده؛ تقریبی و غیرقطعی است.</p>`;
  const base=(h4.status==='fulfilled'?h4.value:parts[0].value);
  const highs=base.highs.slice(-60),lows=base.lows.slice(-60),price=c.current_price;
  const res=Math.max(...highs),sup=Math.min(...lows);
  const res2=Math.max(...base.highs.slice(-120,-60).concat([res])),sup2=Math.min(...base.lows.slice(-120,-60).concat([sup]));
  sr.innerHTML='<h4 style="margin:2px 0 6px">🎯 حمایت و مقاومت (تقریبی)</h4>'+
   `<div class="row"><span>مقاومت نزدیک</span><b class="down">${money(res)} (${pct((res-price)/price*100)})</b></div>
    <div class="row"><span>حمایت نزدیک</span><b class="up">${money(sup)} (${pct((sup-price)/price*100)})</b></div>
    <div class="row"><span>بیشترین سقف دوره بررسی</span><b>${money(res2)}</b></div>
    <div class="row"><span>کمترین کف دوره بررسی</span><b>${money(sup2)}</b></div>
    <p class="small">از سقف/کف کندل‌های ۴ ساعته (یا نزدیک‌ترین تایم‌فریم موجود) محاسبه شده؛ سطح قطعی نیست.</p>`;
 }catch(e){}}


// ===== 🚨 هشدار پامپ/دامپ + 🇺🇸 اقتصاد آمریکا + 💵 دامیننس تتر + 💰 وام و سود =====
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let fearVal=null;
function lsJSON(k,d){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}

// ----- 💵 دامیننس تتر و استیبل‌کوین‌ها -----
function usdtDomData(){
 if(!coins.length)return null;
 const usdt=coins.find(c=>c.id==='tether'),usdc=coins.find(c=>c.id==='usd-coin');
 const total=(globalData&&globalData.total_market_cap&&globalData.total_market_cap.usd)||coins.reduce((a,c)=>a+(c.market_cap||0),0);
 if(!usdt||!total)return null;
 const dom=usdt.market_cap/total*100;
 const stableDom=((usdt.market_cap||0)+((usdc&&usdc.market_cap)||0))/total*100;
 let hist=lsJSON('usdtDomHist',[]);
 const now=Date.now();
 if(!hist.length||now-hist[hist.length-1].t>300000){hist.push({t:now,d:dom,s:stableDom});hist=hist.slice(-400);lsSet('usdtDomHist',hist)}
 let chg24=null,chgSrc='';
 const old24=[...hist].reverse().find(h=>now-h.t>=20*3600000);
 if(old24){chg24=dom-old24.d;chgSrc='از تاریخچه ثبت‌شده در همین گوشی'}
 else if(usdt.market_cap_change_percentage_24h!=null&&globalData&&globalData.market_cap_change_percentage_24h_usd!=null){
  const dom24=dom*(1+globalData.market_cap_change_percentage_24h_usd/100)/(1+usdt.market_cap_change_percentage_24h/100);
  chg24=dom-dom24;chgSrc='تقریبی از تغییر ۲۴ساعته ارزش بازار تتر و کل بازار (CoinGecko)'}
 const old7=[...hist].reverse().find(h=>now-h.t>=6.5*86400000);
 const chg7=old7?dom-old7.d:null;
 const old1=[...hist].reverse().find(h=>now-h.t>=50*60000);
 const chg1h=old1?dom-old1.d:null;
 return{dom,stableDom,chg24,chg7,chg1h,chgSrc,hist,total}}
function renderUsdtDom(){
 const d=usdtDomData();if(!d)return;
 const el=$('usdtDom');if(el)el.textContent=d.dom.toFixed(2)+'%';
 const info=$('usdtDomInfo');
 if(info){const dir=d.chg24==null?'':d.chg24>0.03?'📈 در حال افزایش: پول به سمت امنیت می‌رود؛ فشار فروش و ریسک دامپ بالاتر.':d.chg24<-0.03?'📉 در حال کاهش: پول از تتر وارد ارزهای پرریسک می‌شود؛ پتانسیل پامپ بالاتر.':'➖ تقریباً ثابت: جریان پول خنثی است.';
  info.innerHTML=`دامیننس تتر (USDT): <b>${d.dom.toFixed(2)}٪</b> · دامیننس استیبل‌کوین‌ها (USDT+USDC): <b>${d.stableDom.toFixed(2)}٪</b><br>`+
  `تغییر ۲۴ساعته: <b class="${cls(-(d.chg24||0))}">${d.chg24==null?'—':(d.chg24>=0?'+':'')+d.chg24.toFixed(3)+' واحد درصد'}</b>`+
  (d.chg7!=null?` · تغییر ۷روزه: <b class="${cls(-d.chg7)}">${(d.chg7>=0?'+':'')+d.chg7.toFixed(3)} واحد درصد</b>`:' · تغییر ۷روزه پس از ثبت تاریخچه در گوشی نمایش داده می‌شود')+
  `<br>${dir}<br><span class="small">منبع: CoinGecko (ارزش بازار تتر ÷ ارزش کل بازار) · ${d.chgSrc} · ${new Date().toLocaleTimeString('fa-IR')}</span>`}
 const cv=$('usdtDomChart');if(cv&&d.hist.length>1){const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);
  const ds=d.hist.map(h=>h.d),mn=Math.min(...ds)-.05,mx=Math.max(...ds)+.05;
  x.strokeStyle='#26a17b';x.lineWidth=4;x.beginPath();
  ds.forEach((v,i)=>{const px=30+i*(cv.width-60)/Math.max(ds.length-1,1),py=cv.height-50-(v-mn)/(mx-mn)*(cv.height-100);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke();
  x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--txt');x.font='bold 28px Arial';x.textAlign='center';
  x.fillText('USDT.D '+d.dom.toFixed(2)+'%',cv.width/2,42)}
 checkUsdtDomAlarm(d)}
function checkUsdtDomAlarm(d){
 if(!pdSettings.usdt||locked)return;
 const sharp=(d.chg1h!=null&&Math.abs(d.chg1h)>=0.15)?d.chg1h:(d.chg24!=null&&Math.abs(d.chg24)>=0.4)?d.chg24:null;
 if(sharp==null)return;
 const st=lsJSON('usdtDomAlarmState',{}),now=Date.now(),key=sharp>0?'up':'down';
 if(st.key===key&&now-(st.t||0)<6*3600000)return;
 lsSet('usdtDomAlarmState',{key,t:now});
 const up=sharp>0;
 deliverAlarm({kind:up?'dump':'pump',symbol:'USDT.D',coinId:'tether',price:null,
  title:up?'💵🚨 جهش دامیننس تتر: فشار فروش بازار':'💵🚀 افت دامیننس تتر: ورود پول به بازار',
  body:'دامیننس تتر الان '+d.dom.toFixed(2)+'٪ است و '+(up?'بالا رفته':'پایین آمده')+' ('+(sharp>=0?'+':'')+sharp.toFixed(3)+' واحد درصد).\n'+
  (up?'یعنی پول به سمت امنیت می‌رود؛ ریسک دامپ ارزها بالاتر است، اهرم و حجم را کم کن.':'یعنی پول از تتر وارد ارزهای پرریسک می‌شود؛ پتانسیل پامپ بالاتر است، ولی قطعی نیست.')+
  '\nمنبع: CoinGecko · هشدار احتمالی است، نه پیش‌بینی قطعی.'})}

// ----- 🇺🇸 داده‌های اقتصادی آمریکا (FRED) -----
const ECON_SERIES=[
 {id:'CPIAUCSL',bls:'CUSR0000SA0',fa:'تورم CPI (سالانه)',en:'CPI',type:'yoy',unit:'٪',hot:'bad',impact:'تورم داغ = فدرال رزرو سخت‌گیرتر = ریسک‌گریزی و فشار روی کریپتو؛ تورم خنک = امید کاهش نرخ و پتانسیل رشد.'},
 {id:'CPILFESL',bls:'CUSR0000SA0L1E',fa:'تورم هسته CPI (سالانه)',en:'Core CPI',type:'yoy',unit:'٪',hot:'bad',impact:'تورم هسته مهم‌ترین معیار فدرال رزرو است؛ کاهش آن به نفع دارایی‌های پرریسک است.'},
 {id:'PPIACO',bls:'WPSFD4',fa:'تورم تولیدکننده PPI (سالانه)',en:'PPI',type:'yoy',unit:'٪',hot:'bad',impact:'PPI داغ معمولاً پیش‌درآمد CPI داغ است و ریسک دامپ را بالا می‌برد.'},
 {id:'PCEPI',fa:'تورم PCE (سالانه)',en:'PCE',type:'yoy',unit:'٪',hot:'bad',impact:'PCE معیار محبوب فدرال رزرو است؛ خنک شدن آن شانس کاهش نرخ را بالا می‌برد.'},
 {id:'PAYEMS',bls:'CES0000000001',fa:'اشتغال غیرکشاورزی NFP (تغییر ماهانه)',en:'NFP',type:'diff',unit:' هزار نفر',hot:'mixed',impact:'NFP خیلی قوی = نرخ بهره بالاتر برای مدت بیشتر (منفی برای کریپتو)؛ NFP ضعیف = امید کاهش نرخ، ولی اگر نشانه رکود باشد منفی است.'},
 {id:'UNRATE',bls:'LNS14000000',fa:'نرخ بیکاری',en:'Unemployment',type:'level',unit:'٪',hot:'mixed',impact:'بیکاری در حال افزایش یعنی اقتصاد ضعیف‌تر؛ اول امید کاهش نرخ، ولی در ادامه ریسک رکود و دامپ.'},
 {id:'ICSA',fa:'مدعیان اولیه بیکاری (هفتگی)',en:'Jobless Claims',type:'levelk',unit:' هزار نفر',hot:'mixed',impact:'جهش مدعیان بیکاری نشانه سرد شدن بازار کار و احتمال کاهش نرخ است.'},
 {id:'GDPC1',fa:'رشد GDP واقعی (فصلی سالانه‌شده)',en:'GDP',type:'qann',unit:'٪',hot:'good',impact:'رشد اقتصادی مثبت به نفع ریسک‌پذیری است؛ GDP منفی یعنی ریسک رکود و دامپ.'},
 {id:'RSAFS',fa:'خرده‌فروشی (ماهانه)',en:'Retail Sales',type:'mom',unit:'٪',hot:'mixed',impact:'خرده‌فروشی قوی = مصرف‌کننده قوی و تورم چسبنده‌تر؛ ضعیف = امید کاهش نرخ.'},
 {id:'FEDFUNDS',fa:'نرخ بهره فدرال رزرو',en:'Fed Funds Rate',type:'level',unit:'٪',hot:'bad',impact:'نرخ بهره بالا/در حال افزایش = پول گران و فشار روی کریپتو؛ کاهش نرخ = نقدینگی ارزان‌تر و پتانسیل پامپ.'},
 {id:'DGS10',fa:'بازده اوراق ۱۰ ساله آمریکا',en:'US 10Y Yield',type:'level',unit:'٪',hot:'bad',impact:'بازده اوراق بالا یعنی دلار و اوراق جذاب‌تر از کریپتو؛ افت بازده به نفع دارایی‌های پرریسک است.'},
 {id:'DTWEXBGS',fa:'شاخص دلار (گسترده، فدرال رزرو)',en:'US Dollar Index',type:'level',unit:'',hot:'bad',impact:'دلار قوی معمولاً برای بیت‌کوین و آلت‌کوین‌ها منفی است؛ دلار ضعیف به نفع پامپ است.'}
];
let econData=null,econLoading=false;
let econAlarmOn=true;try{econAlarmOn=localStorage.getItem('econAlarmOn')!=='0'}catch(e){}
function saveEconAlarm(){econAlarmOn=$('econAlarmOn').checked;try{localStorage.setItem('econAlarmOn',econAlarmOn?'1':'0')}catch(e){}
 toast(econAlarmOn?'🔔 آلارم قبل از داده‌های مهم آمریکا روشن شد':'آلارم داده‌های اقتصادی خاموش شد');
 if(window.Android&&Android.requestNotify)Android.requestNotify()}
function parseFredCsv(txt){
 return txt.trim().split(/\r?\n/).slice(1).map(l=>{const[d,v]=l.split(',');return{d,v:parseFloat(v)}}).filter(x=>x.d&&isFinite(x.v))}
function econCompute(def,rows){
 if(rows.length<3)return null;
 const last=rows[rows.length-1],prev=rows[rows.length-2];
 let val=null,pval=null;
 if(def.type==='yoy'){const y=rows[rows.length-13],yp=rows[rows.length-14];if(!y)return null;
  val=(last.v/y.v-1)*100;if(yp)pval=(prev.v/yp.v-1)*100}
 else if(def.type==='diff'){val=last.v-prev.v;const pp=rows[rows.length-3];if(pp)pval=prev.v-pp.v}
 else if(def.type==='mom'){val=(last.v/prev.v-1)*100;const pp=rows[rows.length-3];if(pp)pval=(prev.v/pp.v-1)*100}
 else if(def.type==='qann'){val=(Math.pow(last.v/prev.v,4)-1)*100;const pp=rows[rows.length-3];if(pp)pval=(Math.pow(prev.v/pp.v,4)-1)*100}
 else if(def.type==='levelk'){val=last.v/1000;pval=prev.v/1000}
 else{val=last.v;pval=prev.v}
 return{...def,val,pval,period:last.d,chg:(pval!=null?val-pval:null)}}
async function loadEcon(manual,btn){if(manual)setBtnLoading(btn,true);try{return await loadEconInner(manual)}finally{if(manual)setBtnLoading(btn,false)}}
async function loadEconInner(manual){
 if(econLoading)return;
 const cached=lsJSON('econCache',null);
 if(!manual&&cached&&Date.now()-cached.t<12*3600000){econData=cached;renderEcon();return}
 econLoading=true;
 if($('econStatus'))$('econStatus').textContent='در حال دریافت از BLS و فدرال رزرو نیویورک و FRED…';
 const rowsById={};
 // BLS رسمی (CPI/Core/PPI/NFP/بیکاری) — یک درخواست دسته‌ای
 try{const blsDefs=ECON_SERIES.filter(d=>d.bls);
  const nowY=new Date().getFullYear();
  const r=await fetch('https://api.bls.gov/publicAPI/v2/timeseries/data/',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({seriesid:blsDefs.map(d=>d.bls),startyear:String(nowY-3),endyear:String(nowY)})});
  const d=await r.json();
  (d.Results&&d.Results.series||[]).forEach(sr=>{
   const def=blsDefs.find(x=>x.bls===sr.seriesID);if(!def)return;
   const rows=(sr.data||[]).filter(x=>/^M(0[1-9]|1[0-2])$/.test(x.period))
    .map(x=>({d:x.year+'-'+x.period.slice(1),v:parseFloat(x.value)})).filter(x=>isFinite(x.v)).reverse();
   const computed=econCompute(def,rows);
   if(computed)rowsById[def.id]={...computed,src:'BLS (اداره آمار کار آمریکا)'}});
 }catch(e){}
 // نرخ بهره مؤثر فدرال رزرو نیویورک
 try{const d=await fj('https://markets.newyorkfed.org/api/rates/unsecured/effr/last/10.json',10000);
  const rr=(d.refRates||[]).filter(x=>x.percentRate!=null);
  if(rr.length){const def=ECON_SERIES.find(x=>x.id==='FEDFUNDS');
   rowsById.FEDFUNDS={...def,val:rr[0].percentRate,pval:rr[1]?rr[1].percentRate:null,
    chg:rr[1]?rr[0].percentRate-rr[1].percentRate:null,period:rr[0].effectiveDate,
    src:'Federal Reserve Bank of New York (EFFR · بازه هدف '+(rr[0].targetRateFrom??'—')+' تا '+(rr[0].targetRateTo??'—')+'٪)'}}
 }catch(e){}
 // بقیه از FRED (CSV عمومی) با مهلت کوتاه؛ اگر پاسخ نداد، ناموجود نشان داده می‌شود
 const since=new Date(Date.now()-900*86400000).toISOString().slice(0,10);
 await Promise.allSettled(ECON_SERIES.filter(d=>!rowsById[d.id]).map(async def=>{
  const ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),14000);
  try{const r=await fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id='+def.id+'&cosd='+since,{signal:ctrl.signal});
   if(!r.ok)throw new Error(r.status);
   const computed=econCompute(def,parseFredCsv(await r.text()));
   if(computed)rowsById[def.id]={...computed,src:'FRED (بانک مرکزی آمریکا)'};
  }finally{clearTimeout(t)}}));
 const rows=ECON_SERIES.map(d=>rowsById[d.id]).filter(Boolean);
 econLoading=false;
 if(rows.length){econData={t:Date.now(),rows};lsSet('econCache',econData)}
 else if(cached){econData=cached}
 renderEcon();
 if(manual)toast(rows.length?'🇺🇸 داده‌های اقتصادی آمریکا بروزرسانی شد':'دریافت داده اقتصادی ناموفق بود؛ اینترنت/VPN را بررسی کن');
 if(coins.length)renderPumpDump()}
function macroScore(){
 if(!econData||!econData.rows||!econData.rows.length)return null;
 const get=id=>econData.rows.find(r=>r.id===id);
 let pts=0,w=0;const parts=[];
 const add=(label,dir,weight)=>{if(dir==null||!isFinite(dir))return;pts+=clamp(dir,-1,1)*weight;w+=weight;parts.push(label)};
 const cpi=get('CPIAUCSL'),core=get('CPILFESL'),pce=get('PCEPI'),ppi=get('PPIACO');
 [cpi,core,pce,ppi].forEach(r=>{if(r)add(r.en+' '+r.val.toFixed(1)+'٪',clamp(-(r.chg||0)*2.2,-1,1)+clamp((2.5-r.val)*.35,-.7,.7),3)});
 const fed=get('FEDFUNDS');if(fed)add('نرخ بهره '+fed.val.toFixed(2)+'٪',clamp(-(fed.chg||0)*4,-1,1)+clamp((3-fed.val)*.25,-.6,.6),3);
 const y10=get('DGS10');if(y10)add('بازده ۱۰ساله '+y10.val.toFixed(2)+'٪',clamp(-(y10.chg||0)*3,-1,1)+clamp((3.8-y10.val)*.4,-.7,.7),3);
 const dxy=get('DTWEXBGS');if(dxy)add('شاخص دلار '+dxy.val.toFixed(1),clamp(-(dxy.chg||0)*.8,-1,1),2.5);
 const nfp=get('PAYEMS');if(nfp)add('NFP '+(nfp.val>=0?'+':'')+Math.round(nfp.val)+'k',nfp.val<0?-.6:nfp.val>300?-.4:.35,2);
 const un=get('UNRATE');if(un)add('بیکاری '+un.val.toFixed(1)+'٪',clamp(-(un.chg||0)*3,-1,1),1.5);
 const gdp=get('GDPC1');if(gdp)add('GDP '+gdp.val.toFixed(1)+'٪',clamp(gdp.val*.35,-1,1),2);
 const rs=get('RSAFS');if(rs)add('خرده‌فروشی '+rs.val.toFixed(1)+'٪',clamp(rs.val*.5,-.7,.7),1);
 if(!w)return null;
 return{score:Math.round(clamp(pts/w,-1,1)*100),parts,t:econData.t}}
function etDate(y,m,d,hourET,minET){
 const dstStart=new Date(Date.UTC(y,2,8));dstStart.setUTCDate(8+((7-dstStart.getUTCDay())%7));
 const dstEnd=new Date(Date.UTC(y,10,1));dstEnd.setUTCDate(1+((7-dstEnd.getUTCDay())%7));
 const probe=new Date(Date.UTC(y,m-1,d,12));
 const offset=(probe>=dstStart&&probe<dstEnd)?4:5;
 return new Date(Date.UTC(y,m-1,d,hourET+offset,minET||0))}
function econEvents(){
 const now=new Date(),events=[];
 const add=(name,en,date,hot)=>{if(date>now&&date-now<50*86400000)events.push({name,en,date,hot:!!hot})};
 for(let k=0;k<3;k++){
  const base=new Date(now.getFullYear(),now.getMonth()+k,1),y=base.getFullYear(),m=base.getMonth()+1;
  const first=new Date(y,m-1,1);const firstFri=1+((5-first.getDay()+7)%7);
  add('اشتغال غیرکشاورزی آمریکا','NFP',etDate(y,m,firstFri,8,30),true);
  const cpiDay=(()=>{let d=12;const wd=new Date(y,m-1,d).getDay();if(wd===0)d++;if(wd===6)d+=2;return d})();
  add('تورم CPI آمریکا','CPI',etDate(y,m,cpiDay,8,30),true);
  add('تورم تولیدکننده PPI آمریکا','PPI',etDate(y,m,cpiDay+1,8,30),false);
  add('خرده‌فروشی آمریکا','Retail Sales',etDate(y,m,16,8,30),false);
  add('تورم PCE آمریکا','PCE',etDate(y,m,28,8,30),false);
  if([1,4,7,10].includes(m))add('رشد GDP آمریکا','GDP',etDate(y,m,28,8,30),false);
 }
 for(let i=0;i<45;i++){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i);
  if(d.getDay()===4)add('مدعیان اولیه بیکاری','Jobless Claims',etDate(d.getFullYear(),d.getMonth()+1,d.getDate(),8,30),false)}
 const fomc=[[2026,12,10],[2027,1,27],[2027,3,17],[2027,4,28],[2027,6,16],[2027,7,28],[2027,9,22],[2027,10,27],[2027,12,15],[2028,1,26],[2028,3,15]];
 fomc.forEach(([y,m,d])=>add('جلسه فدرال رزرو و نرخ بهره','FOMC',etDate(y,m,d,14,0),true));
 return events.sort((a,b)=>a.date-b.date).slice(0,14)}
function tehranTime(d){try{return d.toLocaleString('fa-IR',{timeZone:'Asia/Tehran',weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}catch(e){return d.toLocaleString('fa-IR')}}
function countdownTxt(d){let s=Math.max(0,Math.floor((d-Date.now())/1000));
 const days=Math.floor(s/86400),h=Math.floor(s%86400/3600),mi=Math.floor(s%3600/60);
 return(days?days+'d ':'')+h+'h '+mi+'m'}
function renderEcon(){
 const chk=$('econAlarmOn');if(chk)chk.checked=econAlarmOn;
 const ms=macroScore();
 const reg=$('macroRegime');
 if(reg){reg.innerHTML=ms?('🇺🇸 وضعیت کلان آمریکا برای کریپتو: <b class="'+cls(ms.score)+'">'+(ms.score>=20?'🟢 ریسک‌پذیر (Risk-On)':ms.score<=-20?'🔴 ریسک‌گریز (Risk-Off)':'🟡 خنثی')+' · امتیاز '+ms.score+'</b><br>'+
  '<span class="small">عوامل: '+ms.parts.join(' · ')+'<br>این امتیاز داخل هشدار پامپ/دامپ هم حساب می‌شود: تورم داغ، دلار قوی و بازده بالا = ریسک دامپ بیشتر؛ تورم خنک و امید کاهش نرخ = پتانسیل پامپ بیشتر.</span>')
  :'داده اقتصادی هنوز دریافت نشده است؛ دکمه بروزرسانی را بزن.'}
 if($('econStatus'))$('econStatus').textContent=econData?('منابع: BLS، فدرال رزرو نیویورک و FRED · آخرین دریافت: '+new Date(econData.t).toLocaleString('fa-IR')+' · پیش‌بینی در منبع عمومی رایگان موجود نیست.'):'';
 const el=$('econList');
 if(el){el.innerHTML=(econData&&econData.rows&&econData.rows.length)?econData.rows.map(r=>{
   const good=r.hot==='good'?r.chg>0:r.hot==='bad'?r.chg<0:null;
   return `<div class="econRow"><div class="et">${r.fa} <span class="small" style="direction:ltr">${r.en}</span></div>
   <div class="econVals"><span>آخرین: <b>${r.val.toFixed(2)}${r.unit}</b></span>
   <span>قبلی: <b>${r.pval!=null?r.pval.toFixed(2)+r.unit:'—'}</b></span>
   <span>تغییر: <b class="${good==null?'':cls(good?1:-1)}">${r.chg!=null?(r.chg>=0?'+':'')+r.chg.toFixed(2):'—'}</b></span>
   <span>پیش‌بینی: <b>در منبع عمومی موجود نیست</b></span>
   <span>دوره داده: <b>${r.period}</b></span><span>منبع: <b style="direction:rtl">${r.src||'FRED'}</b></span></div>
   <div class="small">${r.impact}</div></div>`}).join('')
  :'<p class="small">داده‌ای دریافت نشد؛ اینترنت/VPN را بررسی کن. عدد ساختگی نمایش داده نمی‌شود.</p>';
  if(econData&&econData.rows){const missing=ECON_SERIES.filter(d=>!econData.rows.find(r=>r.id===d.id));
   if(missing.length)el.innerHTML+='<p class="small">⚪ فعلاً در دسترس نیست: '+missing.map(d=>d.fa).join(' · ')+' (منبع عمومی پاسخ نداد؛ عدد ساختگی نمایش داده نمی‌شود.)</p>'}}
 const ev=$('econEvents');
 if(ev){ev.innerHTML=econEvents().map(e=>`<div class="econRow"><div class="et">${e.hot?'🔥':'🗓️'} ${e.name} <span class="small" style="direction:ltr">${e.en}</span></div>
  <div class="econVals"><span>انتشار (تقریبی، وقت تهران): <b style="direction:rtl">${tehranTime(e.date)}</b></span>
  <span>مانده: <span class="countdown">${countdownTxt(e.date)}</span></span>
  ${e.hot?'<span>🔔 آلارم ۱ ساعت و ۱۵ دقیقه قبل</span>':''}</div></div>`).join('')}}
function checkEconAlarms(){
 if(!econAlarmOn||locked)return;
 const fired=lsJSON('econAlarmFired',{});let changed=false;
 econEvents().filter(e=>e.hot).forEach(e=>{
  [60,15].forEach(mins=>{const key=e.en+'|'+e.date.toISOString().slice(0,10)+'|'+mins;
   const diff=e.date-Date.now();
   if(diff>0&&diff<=mins*60000&&!fired[key]){fired[key]=Date.now();changed=true;
    deliverAlarm({kind:'econ',symbol:e.en,coinId:null,price:null,
     title:'🇺🇸⏰ '+(mins===60?'۱ ساعت':'۱۵ دقیقه')+' تا انتشار '+e.en+' آمریکا',
     body:e.name+' ساعت '+tehranTime(e.date)+' (وقت تهران) منتشر می‌شود.\nنوسان کریپتو حول این داده معمولاً بالاست؛ اهرم و حجم را کم کن و حد ضرر داشته باش.\nزمان انتشار تقریبی است و جهت بازار از قبل معلوم نیست.'})}})});
 if(changed){const cut=Date.now()-30*86400000;Object.keys(fired).forEach(k=>{if(fired[k]<cut)delete fired[k]});lsSet('econAlarmFired',fired)}}
setInterval(()=>{checkEconAlarms();if($('tab-econ')&&$('tab-econ').classList.contains('on'))renderEcon()},60000);


// ----- 🚨 موتور هشدار پامپ و دامپ -----
let pdSettings={pump:true,dump:true,usdt:true,sens:'balanced',scope:'all'};
try{Object.assign(pdSettings,JSON.parse(localStorage.getItem('pdSettings')||'{}'))}catch(e){}
let pdState=lsJSON('pdState',{});
const PD_SENS={conservative:{watch:65,strong:80,label:'محافظه‌کار: «زیر نظر» از امتیاز ۶۵ و «هشدار قوی» از ۸۰؛ آلارم کمتر، اطمینان بیشتر.'},
 balanced:{watch:55,strong:72,label:'متعادل: «زیر نظر» از امتیاز ۵۵ و «هشدار قوی» از ۷۲.'},
 sensitive:{watch:48,strong:65,label:'حساس: «زیر نظر» از امتیاز ۴۸ و «هشدار قوی» از ۶۵؛ آلارم زودتر، خطای بیشتر.'}};
const pdCache={klines:{},whale:{},futAdv:{},dex:{},arb:{},social:lsJSON('pdSocialCache',{}),news:null,newsT:0,lastEnrich:0,enriching:false};
let pdRows=[];
function savePdSettings(){
 pdSettings.pump=$('pdPumpOn').checked;pdSettings.dump=$('pdDumpOn').checked;pdSettings.usdt=$('pdUsdtOn').checked;
 lsSet('pdSettings',pdSettings);refreshPdUI();toast('تنظیمات هشدار پامپ و دامپ ذخیره شد 🚨');
 if(window.Android&&Android.requestNotify)Android.requestNotify()}
function setPdSens(m){pdSettings.sens=m;lsSet('pdSettings',pdSettings);refreshPdUI();renderPumpDump();
 toast('حساسیت هشدار پامپ/دامپ: '+({conservative:'🛡️ محافظه‌کار',balanced:'⚖️ متعادل',sensitive:'⚡ حساس'}[m]))}
function setPdScope(m){pdSettings.scope=m;lsSet('pdSettings',pdSettings);refreshPdUI();renderPumpDump();
 toast(m==='fav'?'⭐ هشدار فقط برای علاقه‌مندی‌ها':'🌐 هشدار برای ارزهای برتر')}
function refreshPdUI(){
 const set=(id,v)=>{const e=$(id);if(e)e.checked=!!v};
 set('pdPumpOn',pdSettings.pump);set('pdDumpOn',pdSettings.dump);set('pdUsdtOn',pdSettings.usdt);
 document.querySelectorAll('#pdSensSeg button').forEach(b=>b.classList.toggle('on',b.dataset.pdsens===pdSettings.sens));
 document.querySelectorAll('#pdScopeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.pdscope===pdSettings.scope));
 if($('pdSensHint'))$('pdSensHint').textContent=PD_SENS[pdSettings.sens].label}
function pdLevel(score){const th=PD_SENS[pdSettings.sens];return score>=th.strong?2:score>=th.watch?1:0}
function pdLevelTxt(l,type){return l>=2?'🚨 هشدار قوی '+(type==='pump'?'پامپ':'دامپ'):l===1?'👀 زیر نظر':'—'}
function pdFactors(c){
 const sym=c.symbol.toUpperCase(),F=[];
 const h1=c.price_change_percentage_1h_in_currency||0,h24=c.price_change_percentage_24h_in_currency||0,d7=c.price_change_percentage_7d_in_currency||0;
 const vr=c.market_cap?c.total_volume/c.market_cap:0;
 const kl=pdCache.klines[sym];
 // ۱) حجم غیرعادی
 let volDir=null,volDetail='';
 const volSpike=kl&&kl.volSpike!=null?kl.volSpike:null;
 if(volSpike!=null||vr>0){
  const intensity=clamp(Math.max(volSpike!=null?(volSpike-1)/2:0,(vr-.05)*4),0,1);
  volDir=intensity*(h1>=0?1:-1);
  volDetail='حجم/ارزش بازار '+(vr*100).toFixed(1)+'٪'+(volSpike!=null?' · حجم کندل اخیر '+volSpike.toFixed(1)+'× میانگین':'')+(intensity>.5?' · حجم غیرعادی ⚡':'')}
 F.push({name:'حجم غیرعادی',w:16,dir:volDir,detail:volDetail,src:'CoinGecko'+(kl?' + کندل '+kl.src:'')});
 // ۲) سرعت حرکت قیمت چندتایم‌فریمی
 const accel=h1-h24/24;
 const momDir=clamp(h1*.16+h24*.045+d7*.012+accel*.10,-1,1);
 F.push({name:'سرعت حرکت قیمت (۱س/۲۴س/۷ر)',w:16,dir:momDir,
  detail:'۱ساعته '+pct(h1)+' · ۲۴ساعته '+pct(h24)+' · ۷روزه '+pct(d7)+(Math.abs(accel)>1.5?' · شتاب '+(accel>0?'صعودی':'نزولی')+' ⚡':''),src:'CoinGecko'});
 // ۳) اندیکاتورها
 if(kl&&kl.rsi!=null){
  let d=0;d+=kl.emaTrend*.45;d+=kl.macdDir*.3;
  d+=kl.rsi>75?-.45:kl.rsi>65?.15:kl.rsi<25?.45:kl.rsi<35?-.15:(kl.rsi-50)*.008;
  F.push({name:'اندیکاتورها RSI/MACD/EMA',w:14,dir:clamp(d,-1,1),
   detail:'RSI '+kl.rsi.toFixed(0)+(kl.rsi>75?' (اشباع خرید 🔴)':kl.rsi<25?' (اشباع فروش 🟢)':'')+' · MACD '+(kl.macdDir>0?'صعودی':'نزولی')+' · EMA '+(kl.emaTrend>0?'روند صعودی':'روند نزولی'),src:'کندل ۱س/۴س '+kl.src});
 }else F.push({name:'اندیکاتورها RSI/MACD/EMA',w:14,dir:null,detail:'با «بروزرسانی عمیق» محاسبه می‌شود',src:'—'});
 // ۴) شکست حمایت/مقاومت
 if(kl&&kl.resDist!=null){
  let d=0;
  if(kl.resDist<1.5&&h1>0)d=.85;else if(kl.resDist<4)d=.35;
  if(kl.supDist<1.5&&h1<0)d=-.85;else if(kl.supDist<4)d=-.35;
  F.push({name:'نزدیکی/شکست حمایت و مقاومت',w:10,dir:d,
   detail:'تا مقاومت '+kl.resDist.toFixed(1)+'٪ · تا حمایت '+kl.supDist.toFixed(1)+'٪'+(Math.abs(d)>=.8?' · در آستانه شکست ⚡':''),src:'کندل ۴ساعته '+kl.src});
 }else F.push({name:'نزدیکی/شکست حمایت و مقاومت',w:10,dir:null,detail:'با «بروزرسانی عمیق» محاسبه می‌شود',src:'—'});
 // ۵) نهنگ‌ها
 const wh=pdCache.whale[sym];
 if(wh)F.push({name:'معاملات بزرگ نهنگی',w:12,dir:clamp(wh.netRatio*1.6,-1,1),
  detail:'خرید بزرگ '+money(wh.buyVal)+' · فروش بزرگ '+money(wh.sellVal)+' · خالص '+(wh.net>=0?'+':'')+money(wh.net),src:wh.src});
 else F.push({name:'معاملات بزرگ نهنگی',w:12,dir:null,detail:'با «بروزرسانی عمیق» دریافت می‌شود',src:'—'});
 // ۶) فیوچرز: فاندینگ + OI + لانگ/شورت
 const f=futures[sym+'USDT'],fa=pdCache.futAdv[sym];
 if(f||fa){let d=0,n=0;const det=[];
  if(f&&f.funding!=null){d+=clamp(-f.funding*9000,-1,1);n++;det.push('فاندینگ '+(f.funding*100).toFixed(4)+'٪'+(f.funding>.0005?' (لانگ‌ها شلوغ 🔴)':f.funding<-.0005?' (شورت‌ها شلوغ، اسکوییز؟ 🟢)':''))}
  if(fa&&fa.ls!=null){d+=clamp(-(fa.ls-1)*1.1,-1,1);n++;det.push('نسبت لانگ/شورت '+fa.ls.toFixed(2))}
  if(fa&&fa.oi!=null){det.push('Open Interest '+money(fa.oi));
   if(fa.oiChg!=null){d+=clamp(fa.oiChg*.12,-1,1)*(h24>=0?1:-1);n++;det.push('تغییر OI '+(fa.oiChg>=0?'+':'')+fa.oiChg.toFixed(1)+'٪')}}
  F.push({name:'فیوچرز (فاندینگ/OI/لانگ‌وشورت)',w:12,dir:n?clamp(d/n,-1,1):null,detail:det.join(' · '),src:(fa?'OKX':'')+(f?' + '+futSource:'')});
 }else F.push({name:'فیوچرز (فاندینگ/OI/لانگ‌وشورت)',w:12,dir:null,detail:'داده فیوچرز این ارز در دسترس نیست',src:'—'});
 // ۷) استخرهای DEX
 const dx=pdCache.dex[sym];
 if(dx)F.push({name:'استخرهای نقدینگی DEX',w:8,dir:clamp(dx.txnRatio*.9+clamp(dx.volChg,-1,1)*.4,-1,1),
  detail:'نقدینگی '+money(dx.liq)+' · حجم ۱ساعته '+money(dx.vol1h)+' · خرید/فروش ۱ساعته '+dx.buys+'/'+dx.sells+(dx.newPool?' · استخر تازه 🆕':''),src:'DexScreener'});
 else F.push({name:'استخرهای نقدینگی DEX',w:8,dir:null,detail:'با «بروزرسانی عمیق» دریافت می‌شود',src:'—'});
 // ۸) آربیتراژ
 const arb=pdCache.arb[sym];
 if(arb!=null)F.push({name:'اختلاف قیمت بین صرافی‌ها',w:4,dir:clamp(arb*1.2,0,1)*(h1>=0?1:-1),
  detail:'بیشترین اختلاف '+arb.toFixed(3)+'٪'+(arb>.3?' · اختلاف غیرعادی، نوسان نزدیک؟ ⚡':''),src:'Binance/Bybit/OKX/KuCoin/Gate'});
 else F.push({name:'اختلاف قیمت بین صرافی‌ها',w:4,dir:null,detail:'با «بروزرسانی عمیق» محاسبه می‌شود',src:'—'});
 // ۹) اجتماعی و تیم پروژه
 const so=pdCache.social[c.id];
 if(so&&so.t&&Date.now()-so.t<24*3600000){
  let d=0;const det=[];
  if(so.socialScore!=null){d+=so.socialScore/100*.8;det.push('امتیاز احساسات اجتماعی '+so.socialScore+' ('+(so.socialLabel||'')+')')}
  else if(so.sentiment!=null){d+=(so.sentiment-50)/50*.55;det.push('رأی مثبت جامعه '+so.sentiment.toFixed(0)+'٪')}
  if(so.watchlist){d+=clamp(Math.log10(so.watchlist)-4.5,-.5,1)*.25;det.push('دیده‌بان CoinGecko '+fmt(so.watchlist,0)+' نفر')}
  d+=(so.teamScore-.5)*.5;det.push('پشتیبانی تیم: '+(so.teamScore>=.7?'قوی ✅':so.teamScore>=.4?'متوسط':'ضعیف ⚠️')+' ('+so.teamParts+')');
  F.push({name:'احساسات اجتماعی و تیم پروژه',w:8,dir:clamp(d,-1,1),detail:det.join(' · '),src:'CoinGecko + اخبار + DexScreener'});
 }else F.push({name:'احساسات اجتماعی و تیم پروژه',w:8,dir:null,detail:'با «بروزرسانی عمیق» دریافت می‌شود',src:'—'});
 // ۱۰) اخبار
 const nw=pdCache.news&&pdCache.news[sym];
 if(nw)F.push({name:'اخبار و شبکه‌های اجتماعی',w:8,dir:clamp(nw.score,-1,1),
  detail:nw.count?nw.count+' خبر مرتبط · لحن '+(nw.score>.15?'مثبت 🟢':nw.score<-.15?'منفی 🔴':'خنثی'):'خبر مرتبط تازه‌ای در تیترها نیست',src:'CoinDesk/Cointelegraph RSS'});
 else F.push({name:'اخبار و شبکه‌های اجتماعی',w:8,dir:null,detail:'با «بروزرسانی عمیق» دریافت می‌شود',src:'—'});
 // ۱۱) دامیننس تتر
 const ud=usdtDomData();
 if(ud&&ud.chg24!=null)F.push({name:'دامیننس تتر (USDT.D)',w:8,dir:clamp(-ud.chg24*2.2,-1,1),
  detail:'دامیننس تتر '+ud.dom.toFixed(2)+'٪ · تغییر ۲۴ساعته '+(ud.chg24>=0?'+':'')+ud.chg24.toFixed(3)+' واحد درصد '+(ud.chg24>.03?'(پول به سمت امنیت 🔴)':ud.chg24<-.03?'(ورود پول به بازار 🟢)':'(خنثی)'),src:'CoinGecko'});
 else F.push({name:'دامیننس تتر (USDT.D)',w:8,dir:null,detail:'داده کافی نیست',src:'—'});
 // ۱۲) اقتصاد آمریکا + وضعیت بازار
 const ms=macroScore();
 if(ms)F.push({name:'اقتصاد آمریکا (تورم/نرخ بهره/دلار)',w:8,dir:clamp(ms.score/100,-1,1),
  detail:'امتیاز کلان '+ms.score+' · '+ms.parts.slice(0,4).join(' · '),src:'FRED'});
 else F.push({name:'اقتصاد آمریکا (تورم/نرخ بهره/دلار)',w:8,dir:null,detail:'با «بروزرسانی عمیق» یا تب اقتصاد آمریکا دریافت می‌شود',src:'—'});
 const dom=globalData&&globalData.market_cap_percentage?globalData.market_cap_percentage.btc:null;
 const mcapChg=globalData?globalData.market_cap_change_percentage_24h_usd:null;
 if(dom!=null||fearVal!=null||mcapChg!=null){
  let d=0,n=0;const det=[];
  if(mcapChg!=null){d+=clamp(mcapChg*.22,-1,1);n++;det.push('ارزش کل بازار ۲۴ساعته '+pct(mcapChg))}
  if(fearVal!=null){d+=clamp((fearVal-50)/50,-1,1)*.7;n++;det.push('ترس و طمع '+fearVal+'/100')}
  if(dom!=null)det.push('دامیننس بیت‌کوین '+dom.toFixed(1)+'٪');
  F.push({name:'وضعیت کلی بازار (TOTAL/دامیننس/ترس‌وطمع)',w:6,dir:n?clamp(d/n,-1,1):0,detail:det.join(' · '),src:'CoinGecko + alternative.me'});
 }else F.push({name:'وضعیت کلی بازار (TOTAL/دامیننس/ترس‌وطمع)',w:6,dir:null,detail:'داده بازار کامل نیست',src:'—'});
 return F}
function pdScoreCoin(c){
 const factors=pdFactors(c);
 const avail=factors.filter(f=>f.dir!=null&&isFinite(f.dir));
 const wSum=avail.reduce((a,f)=>a+f.w,0)||1;
 const pumpRaw=avail.reduce((a,f)=>a+f.w*Math.max(f.dir,0),0)/wSum;
 const dumpRaw=avail.reduce((a,f)=>a+f.w*Math.max(-f.dir,0),0)/wSum;
 const pump=Math.round(clamp(pumpRaw*135,0,100)),dump=Math.round(clamp(dumpRaw*135,0,100));
 const reasons=type=>avail.filter(f=>type==='pump'?f.dir>.12:f.dir<-.12)
  .sort((a,b)=>Math.abs(b.dir*b.w)-Math.abs(a.dir*a.w)).slice(0,4)
  .map(f=>f.name+': '+f.detail);
 return{c,pump,dump,factors,availCount:avail.length,totalCount:factors.length,
  pumpReasons:reasons('pump'),dumpReasons:reasons('dump')}}
function pdPool(){
 const base=pdSettings.scope==='fav'?coins.filter(c=>isFav(c.id)):coins;
 return base.filter(c=>!STABLES.has(c.symbol.toUpperCase())&&(c.market_cap||0)>1e7)}
function computePdRows(){pdRows=pdPool().map(pdScoreCoin);return pdRows}
function pdCard(r,type){
 const c=r.c,score=type==='pump'?r.pump:r.dump,level=pdLevel(score);
 const price=c.current_price;
 const sample=type==='pump'
  ?'ورود نمونه: '+money(price)+' · حد ضرر: '+money(price*.97)+' (-۳٪) · هدف: '+money(price*1.06)+' (+۶٪)'
  :'احتیاط: کم کردن/فروش پله‌ای یا حد ضرر '+money(price*1.03)+' (+۳٪) · هدف نزولی نمونه: '+money(price*.94)+' (-۶٪)';
 return `<div class="pdCard ${type}"><div class="pdHead" onclick="openCoin('${c.id}')">
  <img src="${c.image}"><div class="nm" style="flex:1;min-width:0"><b style="direction:ltr;display:block;text-align:right">${c.name}</b>
  <span class="small">${c.symbol.toUpperCase()} · <b data-live="${c.symbol.toUpperCase()}">${money(price)}</b>${liveMark(c.symbol)}${usdtToman?' · <span data-livetoman="'+c.symbol.toUpperCase()+'">'+fmt(price*usdtToman,0)+' تومان</span>':''} · 1h ${pct(c.price_change_percentage_1h_in_currency)}</span><br>
  <span class="badge ${level>=2?(type==='pump'?'buy':'sell'):level===1?'hold':'hold'}">${pdLevelTxt(level,type)} · امتیاز ${score}</span>${copyBtns(c.name+' ('+c.symbol.toUpperCase()+')')}</div>
  ${starBtn(c)}<div class="pdScore ${type==='pump'?'up':'down'}">${score}</div></div>
  <div class="meter"><i class="${type==='pump'?'mp':'md'}" style="width:${score}%"></i></div>
  <div class="small">${(type==='pump'?r.pumpReasons:r.dumpReasons).slice(0,3).map(x=>'• '+x).join('<br>')||'عامل قوی هم‌جهتی فعلاً دیده نمی‌شود.'}<br>${sample}<br>
  عوامل دارای داده: ${r.availCount} از ${r.totalCount} · هشدار احتمالی است، نه پیش‌بینی قطعی.</div>
  <details class="pdDet"><summary>جزئیات همه عوامل و منابع</summary>
  ${r.factors.map(f=>`<div class="factor"><span>${f.dir==null?'⚪':f.dir>.12?'🟢':f.dir<-.12?'🔴':'🟡'} <b style="direction:rtl">${f.name}</b> (وزن ${f.w})<br><span class="small">${f.dir==null?'داده ناموجود — در امتیاز حساب نشده':f.detail+' · منبع: '+f.src}</span></span><b class="${f.dir==null?'':cls(f.dir)}">${f.dir==null?'ناموجود':(f.dir>0?'+':'')+Math.round(f.dir*100)}</b></div>`).join('')}
  </details></div>`}
function renderPumpDump(){
 if(!coins.length)return;
 refreshPdUI();
 const rows=computePdRows();
 const ud=usdtDomData(),ms=macroScore();
 const reg=$('pdRegime');
 if(reg){const topPump=[...rows].sort((a,b)=>b.pump-a.pump)[0],topDump=[...rows].sort((a,b)=>b.dump-a.dump)[0];
  reg.innerHTML='🧭 وضعیت بازار: '+
  (ud?'دامیننس تتر <b>'+ud.dom.toFixed(2)+'٪</b>'+(ud.chg24!=null?' ('+(ud.chg24>=0?'+':'')+ud.chg24.toFixed(3)+' واحد درصد در ۲۴ساعت)':'')+' · ':'')+
  (ms?'امتیاز کلان آمریکا <b class="'+cls(ms.score)+'">'+ms.score+'</b> · ':'اقتصاد آمریکا هنوز دریافت نشده · ')+
  (fearVal!=null?'ترس و طمع <b>'+fearVal+'/100</b> · ':'')+
  (topPump?'بالاترین ریسک پامپ: <b>'+topPump.c.symbol.toUpperCase()+' ('+topPump.pump+')</b> · ':'')+
  (topDump?'بالاترین ریسک دامپ: <b>'+topDump.c.symbol.toUpperCase()+' ('+topDump.dump+')</b>':'')+
  '<br><span class="small">دامیننس تتر بالا/در حال افزایش = پول به سمت امنیت و ریسک دامپ بیشتر؛ دامیننس تتر پایین/در حال کاهش = ورود پول به ارزها و پتانسیل پامپ بیشتر.</span>'}
 if($('pdStatus'))$('pdStatus').textContent='آخرین محاسبه: '+new Date().toLocaleTimeString('fa-IR')+
  (pdCache.lastEnrich?' · آخرین بروزرسانی عمیق عوامل: '+new Date(pdCache.lastEnrich).toLocaleTimeString('fa-IR'):' · برای عوامل نهنگ/DEX/اجتماعی/اخبار دکمه بروزرسانی عمیق را بزن')+
  ' · دامنه: '+(pdSettings.scope==='fav'?'فقط علاقه‌مندی‌ها':'۶۰ ارز برتر');
 const pumpList=[...rows].sort((a,b)=>b.pump-a.pump).slice(0,15);
 const dumpList=[...rows].sort((a,b)=>b.dump-a.dump).slice(0,15);
 if($('pdPumpList'))$('pdPumpList').innerHTML=pumpList.length?pumpList.map(r=>pdCard(r,'pump')).join(''):'<p class="small">ارزی در دامنه انتخابی نیست؛ چند ارز را ستاره‌دار کن یا دامنه را روی «ارزهای برتر» بگذار.</p>';
 if($('pdDumpList'))$('pdDumpList').innerHTML=dumpList.length?dumpList.map(r=>pdCard(r,'dump')).join(''):'<p class="small">ارزی در دامنه انتخابی نیست.</p>';
 checkPumpDumpAlarms(rows)}
function checkPumpDumpAlarms(rows){
 if(locked||!coins.length)return;
 rows=rows||pdRows;if(!rows.length)return;
 const now=Date.now(),cool=(sigAlarm.cooldown||30)*60000,cands=[];
 rows.forEach(r=>{['pump','dump'].forEach(type=>{
  if(type==='pump'&&!pdSettings.pump)return;
  if(type==='dump'&&!pdSettings.dump)return;
  const score=type==='pump'?r.pump:r.dump,level=pdLevel(score);
  const key=type+':'+r.c.symbol.toUpperCase(),prev=pdState[key]||{level:0,last:0};
  if(level>prev.level&&level>=1){
   if(now-(prev.last||0)>=cool)cands.push({r,type,score,level,key});
   pdState[key]={level,last:prev.last||0};
  }else if(level<prev.level){pdState[key]={level,last:prev.last||0}}
  else if(!pdState[key])pdState[key]={level,last:0};
 })});
 lsSet('pdState',pdState);
 if(!cands.length)return;
 // هر ارز فقط یک جهت: پامپ و دامپ هم‌زمان نمی‌رود؛ قوی‌تر می‌ماند و
 // اگر امتیازها نزدیک و متناقض باشند هیچ‌کدام نمی‌رود (صبر کن).
 const _byCoin={};
 cands.forEach(x=>{const k=x.r.c.symbol.toUpperCase();
  (_byCoin[k]=_byCoin[k]||[]).push(x)});
 const _pdUniq=[];
 Object.values(_byCoin).forEach(list=>{
  list.sort((a,b)=>b.level-a.level||b.score-a.score);
  if(list.length>1&&list[0].type!==list[1].type&&list[0].score-list[1].score<=8)return;
  _pdUniq.push(list[0])});
 _pdUniq.sort((a,b)=>b.level-a.level||b.score-a.score);
 _pdUniq.slice(0,3).forEach(x=>{
  const c=x.r.c,sym=c.symbol.toUpperCase(),price=c.current_price;
  const toman=usdtToman?' ('+fmt(price*usdtToman,0)+' تومان)':'';
  const reasons=(x.type==='pump'?x.r.pumpReasons:x.r.dumpReasons).slice(0,4).map(s=>'• '+s).join('\n');
  const title=(x.level>=2?'🚨 هشدار قوی ':'👀 زیر نظر: ')+(x.type==='pump'?'پامپ احتمالی ':'دامپ احتمالی ')+c.name+' ('+sym+')';
  const body='امتیاز '+(x.type==='pump'?'پامپ':'دامپ')+': '+x.score+' از ۱۰۰ · قیمت: '+money(price)+toman+'\n'+reasons+'\n'+
   (x.type==='pump'
    ?'🎯 ورود: '+money(price)+'\n🛑 حد ضرر (SL): '+money(price*.97)+' (-۳٫۰٪)\n✅ TP1 '+money(price*1.06)+' (+۶٫۰٪) | TP2 '+money(price*1.09)+' (+۹٫۰٪) | TP3 '+money(price*1.12)+' (+۱۲٫۰٪)\nتعقیب قیمت نکن؛ ورود پله‌ای.'
    :'🎯 ورود: '+money(price)+'\n🛑 حد ضرر (SL): '+money(price*1.03)+' (+۳٫۰٪)\n✅ TP1 '+money(price*.94)+' (-۶٫۰٪) | TP2 '+money(price*.91)+' (-۹٫۰٪) | TP3 '+money(price*.88)+' (-۱۲٫۰٪)\nاهرم را کم کن.')+
   '\nهشدار زودهنگام احتمالی است؛ هیچ سیستمی پامپ/دامپ را قطعی پیش‌بینی نمی‌کند. مشاوره مالی نیست.';
  pdState[x.key]={level:x.level,last:now};
  deliverAlarm({kind:x.type,title,body,coinId:c.id,symbol:sym,price});
 });
 lsSet('pdState',pdState)}
// ----- بروزرسانی عمیق عوامل -----
async function enrichPumpDump(manual,btn){if(manual)setBtnLoading(btn,true);try{return await enrichPumpDumpInner(manual)}finally{if(manual)setBtnLoading(btn,false)}}
async function enrichPumpDumpInner(manual){
 if(pdCache.enriching||!coins.length)return;
 if(!manual&&Date.now()-pdCache.lastEnrich<10*60000)return;
 pdCache.enriching=true;
 if($('pdStatus'))$('pdStatus').textContent='در حال بروزرسانی عمیق عوامل: کندل و اندیکاتور، نهنگ، فیوچرز، DEX، آربیتراژ، اجتماعی/تیم، اخبار و اقتصاد آمریکا…';
 try{
  const base=computePdRows();
  const cand=[...base].sort((a,b)=>Math.max(b.pump,b.dump)-Math.max(a.pump,a.dump)).slice(0,10).map(r=>r.c);
  coins.filter(c=>isFav(c.id)).forEach(c=>{if(!cand.includes(c)&&cand.length<14)cand.push(c)});
  await Promise.allSettled([loadEcon(false),enrichKlines(cand),enrichWhales(cand),enrichFutAdv(cand),enrichDex(cand),enrichArb(),enrichSocial(cand),enrichNews()]);
  pdCache.lastEnrich=Date.now();
  renderPumpDump();
  if(manual)toast('🚨 عوامل هشدار پامپ و دامپ بروزرسانی شد');
 }catch(e){if(manual)toast('بروزرسانی عمیق ناموفق بود؛ اینترنت/VPN را بررسی کن')}
 pdCache.enriching=false}
async function enrichKlines(cand){
 await Promise.allSettled(cand.map(async c=>{const sym=c.symbol.toUpperCase();
  const [h1,h4]=await Promise.allSettled([getKlines(sym,'1h'),getKlines(sym,'4h')]);
  const k1=h1.status==='fulfilled'?h1.value:null,k4=h4.status==='fulfilled'?h4.value:null;
  const k=k1||k4;if(!k)return;
  const closes=k.closes,r=rsi(closes),m=macd(closes);
  const e20=ema(closes,20).pop(),e50=ema(closes,50).pop();
  let volSpike=null;
  if(k.vols&&k.vols.length>25){const recent=k.vols.slice(-3).reduce((a,b)=>a+b,0)/3;
   const avg=k.vols.slice(-27,-3).reduce((a,b)=>a+b,0)/24;
   if(avg>0)volSpike=recent/avg}
  const base=k4||k1,highs=base.highs.slice(-60),lows=base.lows.slice(-60),price=c.current_price;
  pdCache.klines[sym]={rsi:r,macdDir:m.hist>0?1:-1,emaTrend:e20>e50?1:-1,volSpike,
   resDist:(Math.max(...highs)-price)/price*100,supDist:(price-Math.min(...lows))/price*100,src:k.src,t:Date.now()}}))}
async function enrichWhales(cand){
 await Promise.allSettled(cand.slice(0,10).map(async c=>{const sym=c.symbol.toUpperCase();let trades=[],src='Binance';
  try{const d=await fj('https://api.binance.com/api/v3/aggTrades?symbol='+sym+'USDT&limit=500',9000);
   trades=d.map(t=>({val:+t.p*+t.q,buy:!t.m}))}catch(e){}
  if(!trades.length){try{const d=await fj('https://www.okx.com/api/v5/market/trades?instId='+sym+'-USDT&limit=100',9000);
   trades=(d.data||[]).map(t=>({val:+t.px*+t.sz,buy:t.side==='buy'}));src='OKX'}catch(e){}}
  if(!trades.length)return;
  trades.sort((a,b)=>b.val-a.val);
  const big=trades.slice(0,Math.max(10,Math.floor(trades.length*.1)));
  const buyVal=big.filter(t=>t.buy).reduce((a,t)=>a+t.val,0);
  const sellVal=big.filter(t=>!t.buy).reduce((a,t)=>a+t.val,0);
  pdCache.whale[sym]={buyVal,sellVal,net:buyVal-sellVal,netRatio:(buyVal+sellVal)?(buyVal-sellVal)/(buyVal+sellVal):0,src,t:Date.now()}}))}
async function enrichFutAdv(cand){
 await Promise.allSettled(cand.slice(0,10).map(async c=>{const sym=c.symbol.toUpperCase(),inst=sym+'-USDT-SWAP';
  let oi=null,oiChg=null,ls=null;
  try{const d=await fj('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId='+inst,9000);
   if(d.data&&d.data[0])oi=+d.data[0].oiUsd}catch(e){}
  try{const d=await fj('https://www.okx.com/api/v5/rubik/stat/contracts/open-interest-history?ccy='+sym+'&period=1H',9000);
   if(d.data&&d.data.length>2){const a=+d.data[0][1],b=+d.data[Math.min(6,d.data.length-1)][1];if(b>0)oiChg=(a/b-1)*100}}catch(e){}
  try{const d=await fj('https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio?ccy='+sym+'&period=1H',9000);
   if(d.data&&d.data[0])ls=+d.data[0][1]}catch(e){}
  if(oi!=null||ls!=null)pdCache.futAdv[sym]={oi,oiChg,ls,t:Date.now()}}))}
async function enrichDex(cand){
 await Promise.allSettled(cand.slice(0,10).map(async c=>{const sym=c.symbol.toUpperCase();
  try{const d=await fj('https://api.dexscreener.com/latest/dex/search?q='+encodeURIComponent(sym),9000);
   const pairs=(d.pairs||[]).filter(p=>p.baseToken&&p.baseToken.symbol&&p.baseToken.symbol.toUpperCase()===sym&&p.liquidity&&p.liquidity.usd>10000);
   if(!pairs.length)return;
   const liq=pairs.reduce((a,p)=>a+(p.liquidity.usd||0),0);
   const vol1h=pairs.reduce((a,p)=>a+((p.volume&&p.volume.h1)||0),0);
   const vol6h=pairs.reduce((a,p)=>a+((p.volume&&p.volume.h6)||0),0);
   const buys=pairs.reduce((a,p)=>a+((p.txns&&p.txns.h1&&p.txns.h1.buys)||0),0);
   const sells=pairs.reduce((a,p)=>a+((p.txns&&p.txns.h1&&p.txns.h1.sells)||0),0);
   const newPool=pairs.some(p=>p.pairCreatedAt&&Date.now()-p.pairCreatedAt<7*86400000&&(p.liquidity.usd||0)>50000);
   pdCache.dex[sym]={liq,vol1h,buys,sells,txnRatio:(buys+sells)?(buys-sells)/(buys+sells):0,
    volChg:vol6h>0?clamp(vol1h/(vol6h/6)-1,-1,2):0,newPool,t:Date.now()}}catch(e){}}))}
async function enrichArb(){
 const syms=['BTC','ETH','SOL','XRP','DOGE','ADA','LINK','AVAX','DOT','LTC','NEAR','UNI','ATOM','FIL','ARB','OP','INJ','SUI','PEPE','WIF'];
 const prices={};syms.forEach(s=>prices[s]={});
 const jobs=[
  async()=>{const d=await fj('https://api.binance.com/api/v3/ticker/price',9000);d.forEach(t=>{const s=t.symbol.replace(/USDT$/,'');if(prices[s]&&t.symbol.endsWith('USDT'))prices[s].Binance=+t.price})},
  async()=>{const d=await fj('https://api.bybit.com/v5/market/tickers?category=spot',9000);d.result.list.forEach(t=>{const s=t.symbol.replace(/USDT$/,'');if(prices[s]&&t.symbol.endsWith('USDT'))prices[s].Bybit=+t.lastPrice})},
  async()=>{const d=await fj('https://www.okx.com/api/v5/market/tickers?instType=SPOT',9000);d.data.forEach(t=>{const s=t.instId.replace('-USDT','');if(prices[s]&&t.instId.endsWith('-USDT'))prices[s].OKX=+t.last})},
  async()=>{const d=await fj('https://api.kucoin.com/api/v1/market/allTickers',9000);d.data.ticker.forEach(t=>{const s=t.symbol.replace('-USDT','');if(prices[s]&&t.symbol.endsWith('-USDT'))prices[s].KuCoin=+t.last})},
  async()=>{const d=await fj('https://api.gateio.ws/api/v4/spot/tickers',9000);d.forEach(t=>{const s=t.currency_pair.replace('_USDT','');if(prices[s]&&t.currency_pair.endsWith('_USDT'))prices[s].Gate=+t.last})}
 ];
 await Promise.allSettled(jobs.map(j=>j()));
 syms.forEach(s=>{const e=Object.values(prices[s]).filter(v=>v>0);
  if(e.length>=2)pdCache.arb[s]=(Math.max(...e)-Math.min(...e))/Math.min(...e)*100})}
async function enrichSocial(cand){
 for(const c of cand.slice(0,10)){
  const cached=pdCache.social[c.id];
  if(cached&&Date.now()-cached.t<6*3600000)continue;
  try{const d=await fj('https://api.coingecko.com/api/v3/coins/'+c.id+'?localization=false&tickers=false&market_data=false&community_data=true&developer_data=true',10000);
   const links=d.links||{};
   const parts=[];
   if(links.homepage&&links.homepage[0])parts.push('سایت رسمی');
   if(links.whitepaper)parts.push('وایت‌پیپر');
   if(links.repos_url&&links.repos_url.github&&links.repos_url.github[0])parts.push('گیت‌هاب');
   if(links.twitter_screen_name)parts.push('توییتر/X');
   if(links.telegram_channel_identifier)parts.push('تلگرام');
   if(links.subreddit_url)parts.push('ردیت');
   if(links.chat_url&&links.chat_url[0])parts.push('چت/دیسکورد');
   const _sc=(typeof socialScoreCalc==='function')?socialScoreCalc({sentiment:d.sentiment_votes_up_percentage,communityScore:d.community_score,developerScore:d.developer_score,watchlist:d.watchlist_portfolio_users}):{score:null,label:''};
   pdCache.social[c.id]={sentiment:d.sentiment_votes_up_percentage,watchlist:d.watchlist_portfolio_users,communityScore:d.community_score,developerScore:d.developer_score,socialScore:_sc.score,socialLabel:_sc.label,
    teamScore:parts.length/7,teamParts:parts.join('، ')||'لینک عمومی ثبت نشده',t:Date.now()};
   lsSet('pdSocialCache',pdCache.social);
  }catch(e){}
  await new Promise(r=>setTimeout(r,450));
 }}
async function enrichNews(){
 if(pdCache.news&&Date.now()-pdCache.newsT<30*60000)return;
 const feeds=['https://www.coindesk.com/arc/outboundfeeds/rss/','https://cointelegraph.com/rss'];
 let items=[];
 for(const url of feeds){try{const d=await fj('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),12000);
   if(d.status==='ok'&&d.items)items=items.concat(d.items)}catch(e){}}
 if(!items.length)return;
 const posWords=['surge','rally','soar','jump','gain','bullish','record high','all-time high','approval','approved','launch','partnership','upgrade','inflow','buy','adoption','breakout'];
 const negWords=['crash','plunge','drop','fall','bearish','hack','exploit','lawsuit','ban','selloff','sell-off','liquidation','outflow','fraud','collapse','warning','dump'];
 const out={};
 coins.slice(0,80).forEach(c=>{const sym=c.symbol.toUpperCase(),name=c.name.toLowerCase();
  let count=0,score=0;
  items.forEach(it=>{const t=((it.title||'')+' '+(it.description||'')).toLowerCase();
   const mentioned=t.includes(name)||new RegExp('\\b'+sym.toLowerCase()+'\\b').test(t);
   if(!mentioned)return;count++;
   posWords.forEach(w=>{if(t.includes(w))score+=.35});
   negWords.forEach(w=>{if(t.includes(w))score-=.35})});
  out[sym]={count,score:clamp(score,-1,1)}});
 pdCache.news=out;pdCache.newsT=Date.now()}


// ----- 💰 وام و سود (DefiLlama) -----
let yieldPools=null,yieldLend=null,yieldT=0,yieldLoading=false;
async function loadYield(manual,btn){if(manual)setBtnLoading(btn,true);try{return await loadYieldInner(manual)}finally{if(manual)setBtnLoading(btn,false)}}
async function loadYieldInner(manual){
 if(yieldLoading)return;
 if(!manual&&yieldPools&&Date.now()-yieldT<30*60000){renderYield();return}
 yieldLoading=true;
 if($('yieldStatus'))$('yieldStatus').textContent='در حال دریافت از DefiLlama…';
 try{
  const [poolsRes,lbRes]=await Promise.allSettled([
   fj('https://yields.llama.fi/pools',30000),
   fj('https://yields.llama.fi/lendBorrow',20000)]);
  if(poolsRes.status!=='fulfilled')throw new Error('pools failed');
  const pools=(poolsRes.value.data||[]).filter(p=>p&&p.pool);
  const lb={};
  if(lbRes.status==='fulfilled'&&Array.isArray(lbRes.value))lbRes.value.forEach(r=>{lb[r.pool]=r});
  yieldPools=pools;
  yieldLend=pools.filter(p=>lb[p.pool]&&lb[p.pool].borrowable).map(p=>({...p,borrow:lb[p.pool]}));
  yieldT=Date.now();
  if($('yieldStatus'))$('yieldStatus').textContent='منبع: DefiLlama Yields · آخرین دریافت: '+new Date(yieldT).toLocaleString('fa-IR')+' · '+fmt(pools.length,0)+' استخر بررسی شد. APY متغیر و غیرتضمینی است.';
  renderYield();
  if(manual)toast('💰 نرخ‌های وام و سود بروزرسانی شد');
 }catch(e){
  if($('yieldStatus'))$('yieldStatus').textContent='دریافت DefiLlama ناموفق بود؛ اینترنت/VPN را بررسی کن. عدد ساختگی نمایش داده نمی‌شود.';
  if(manual)toast('دریافت وام و سود ناموفق بود');
 }
 yieldLoading=false}
function yieldRisk(p){
 const apy=p.apy||0,tvl=p.tvlUsd||0;
 if(p.outlier||apy>80||tvl<1e6)return['🔴 ریسک بالا','sell'];
 if(tvl>=1e8&&apy<=20&&p.ilRisk!=='yes')return['🟢 ریسک کمتر','buy'];
 if(apy>35||tvl<1e7||p.ilRisk==='yes')return['🟠 ریسک متوسط رو به بالا','hold'];
 return['🟡 ریسک متوسط','hold']}
function yieldMatch(p){
 const q=($('yieldSearch')?$('yieldSearch').value:'').trim().toLowerCase();
 const asset=$('yieldAsset')?$('yieldAsset').value:'';
 const sym=(p.symbol||'').toUpperCase();
 if(asset==='stable'&&!p.stablecoin)return false;
 if(asset&&asset!=='stable'&&!sym.split(/[-/]/).includes(asset)&&!sym.includes(asset))return false;
 if($('yieldStableOnly')&&$('yieldStableOnly').checked&&!p.stablecoin)return false;
 if(q&&!((p.project||'')+' '+(p.chain||'')+' '+(p.symbol||'')).toLowerCase().includes(q))return false;
 return true}
function renderYield(){
 if(!yieldPools)return;
 const showAll=$('yieldShowAll')&&$('yieldShowAll').checked;
 const sort=$('yieldSort')?$('yieldSort').value:'apy';
 const poolBase=yieldPools.filter(p=>yieldMatch(p)&&(showAll||((p.tvlUsd||0)>=1e7&&!p.outlier&&(p.apy||0)<=150)));
 const sortFn=sort==='tvl'?(a,b)=>(b.tvlUsd||0)-(a.tvlUsd||0)
  :sort==='vol'?(a,b)=>(b.volumeUsd1d||0)-(a.volumeUsd1d||0)
  :(a,b)=>(b.apy||0)-(a.apy||0);
 const pools=[...poolBase].sort(sortFn).slice(0,50);
 const el=$('yieldPoolList');
 if(el)el.innerHTML=(pools.length?pools.map(p=>{const[risk,rc]=yieldRisk(p);
   const contracts=(p.underlyingTokens||[]).filter(Boolean);
   return `<div class="pool"><div class="t">${p.symbol} <span class="badge ${rc}">${risk}</span></div>
   <div class="small">پروتکل: <b style="direction:ltr">${p.project}</b> · شبکه: <b>${p.chain}</b>${p.poolMeta?' · '+p.poolMeta:''}<br>
   APY کل: <b class="up">${(p.apy||0).toFixed(2)}٪</b> (پایه ${(p.apyBase||0).toFixed(2)}٪ + پاداش ${(p.apyReward||0).toFixed(2)}٪) · میانگین ۳۰روزه: ${p.apyMean30d!=null?p.apyMean30d.toFixed(2)+'٪':'—'}<br>
   TVL: <b>${money(p.tvlUsd)}</b> · حجم ۲۴ساعته: <b>${money(p.volumeUsd1d)}</b> · ${p.stablecoin?'استیبل‌کوین 🪙':'غیراستیبل'} · ضرر ناپایدار: ${p.ilRisk==='yes'?'دارد ⚠️':'ندارد/کم'}
   ${contracts.length?'<br>کانترکت توکن‌ها: <span style="direction:ltr;display:inline-block">'+contracts.join(' · ')+'</span>':''}
   ${copyBtns(p.project+' · '+p.chain+' · '+p.symbol+' · APY '+(p.apy||0).toFixed(2)+'% · TVL '+money(p.tvlUsd)+(contracts.length?'\n'+contracts.join('\n'):''))}
   <br>${tradeBtn('https://defillama.com/yields/pool/'+p.pool,'🦙 این استخر در DefiLlama')}
   </div></div>`}).join('')
  :'<p class="small">با این فیلترها استخر معتبری پیدا نشد؛ جست‌وجو را عوض کن یا «نمایش همه» را روشن کن (ریسک بالاتر).</p>')+
  '<p class="small">نمایش '+pools.length+' استخر از '+fmt(poolBase.length,0)+' مورد منطبق با فیلترها. قبل از واریز، پروتکل و کانترکت را از سایت رسمی بررسی کن.</p>';
 const lendBase=(yieldLend||[]).filter(p=>yieldMatch(p)&&(showAll||(p.tvlUsd||0)>=5e6));
 const byAsset={};
 lendBase.forEach(p=>{const sym=(p.symbol||'').toUpperCase().split(/[-/]/)[0];
  if(!byAsset[sym])byAsset[sym]=[];byAsset[sym].push(p)});
 const lendRows=[];
 Object.entries(byAsset).forEach(([sym,arr])=>{
  const bestSupply=[...arr].sort((a,b)=>(b.apyBase||0)-(a.apyBase||0))[0];
  const bestBorrow=[...arr].filter(p=>p.borrow.apyBaseBorrow!=null).sort((a,b)=>a.borrow.apyBaseBorrow-b.borrow.apyBaseBorrow)[0];
  lendRows.push({sym,bestSupply,bestBorrow,tvl:Math.max(...arr.map(p=>p.tvlUsd||0))})});
 lendRows.sort((a,b)=>b.tvl-a.tvl);
 const lendEl=$('lendList');
 if(lendEl)lendEl.innerHTML=lendRows.length?lendRows.slice(0,30).map(({sym,bestSupply,bestBorrow})=>{
   const fmtSide=(p,isBorrow)=>{if(!p)return'—';
    const util=p.borrow.totalSupplyUsd?p.borrow.totalBorrowUsd/p.borrow.totalSupplyUsd*100:null;
    return `<b style="direction:ltr">${p.project}</b> (${p.chain}) · ${isBorrow?'نرخ وام':'سود سپرده'}: <b class="${isBorrow?'down':'up'}">${(isBorrow?p.borrow.apyBaseBorrow:(p.apyBase||0)).toFixed(2)}٪</b> · TVL ${money(p.tvlUsd)}${util!=null?' · نسبت استفاده '+util.toFixed(0)+'٪':''}${p.borrow.ltv?' · LTV '+(p.borrow.ltv*100).toFixed(0)+'٪':''}`};
   const contracts=[...new Set([...(bestSupply?bestSupply.underlyingTokens||[]:[]),...(bestBorrow?bestBorrow.underlyingTokens||[]:[])])].filter(Boolean);
   return `<div class="pool"><div class="t">${sym}</div><div class="small">
   🏦 بهترین سود سپرده: ${fmtSide(bestSupply,false)}<br>
   💸 ارزان‌ترین وام: ${fmtSide(bestBorrow,true)}
   ${contracts.length?'<br>کانترکت: <span style="direction:ltr;display:inline-block">'+contracts.join(' · ')+'</span>':''}
   ${copyBtns(sym+' · بهترین سود سپرده: '+(bestSupply?bestSupply.project+' '+bestSupply.chain+' '+(bestSupply.apyBase||0).toFixed(2)+'%':'—')+' · ارزان‌ترین وام: '+(bestBorrow?bestBorrow.project+' '+bestBorrow.chain+' '+bestBorrow.borrow.apyBaseBorrow.toFixed(2)+'%':'—')+(contracts.length?'\n'+contracts.join('\n'):''))}
   </div></div>`}).join('')
  :'<p class="small">با این فیلترها نرخ وام معتبری پیدا نشد.</p>'}
// ----- 💼 حد ضرر / حد سود پورتفوی -----
let editingHolding=-1;
function editHolding(i){const h=holdings[i];if(!h)return;editingHolding=i;
 $('pfSymbol').value=h.sym;$('pfAmount').value=h.amt;$('pfBuy').value=h.buy;
 if($('pfStop'))$('pfStop').value=h.sl||'';
 if($('pfTarget'))$('pfTarget').value=h.tp||'';
 if($('pfTrail'))$('pfTrail').value=h.trail||'';
 toast('✏️ در حال ویرایش '+h.sym+'؛ بعد از تغییر دکمه افزودن/ذخیره را بزن');
 window.scrollTo(0,0)}
function effectiveStop(h,price){
 let sl=h.sl||null;
 if(h.trail&&h.peak){const trailStop=h.peak*(1-h.trail/100);sl=sl?Math.max(sl,trailStop):trailStop}
 return sl}
function checkPortfolioStops(){
 if(locked||!holdings.length||!coins.length)return;
 let changed=false;
 holdings.forEach(h=>{const c=coins.find(x=>x.symbol.toUpperCase()===h.sym);if(!c)return;
  const price=c.current_price;
  if(!h.peak||price>h.peak){h.peak=price;changed=true}
  const sl=effectiveStop(h,price),tp=h.tp||null;
  const toman=usdtToman?' ('+fmt(price*usdtToman,0)+' تومان)':'';
  if(sl&&price<=sl&&!h.firedSL){h.firedSL=true;changed=true;
   deliverAlarm({kind:'sell',symbol:h.sym,coinId:c.id,price,
    title:'🛑 حد ضرر خورد: '+c.name+' ('+h.sym+')',
    body:'قیمت به '+money(price)+toman+' رسید و حد ضرر تو '+money(sl)+' بود.\nمقدار: '+fmt(h.amt,6)+' · قیمت خرید: '+money(h.buy)+' · سود/ضرر فعلی: '+money((price-h.buy)*h.amt)+'\nطبق برنامه‌ات عمل کن؛ حد ضرر برای همین لحظه گذاشته شده بود.'})}
  if(sl&&price>sl*1.03&&h.firedSL){h.firedSL=false;changed=true}
  if(sl&&price>sl&&price<=sl*1.02&&!h.warnedSL){h.warnedSL=true;changed=true;
   deliverAlarm({kind:'dump',symbol:h.sym,coinId:c.id,price,
    title:'⚠️ نزدیک حد ضرر: '+c.name+' ('+h.sym+')',
    body:'قیمت '+money(price)+toman+' فقط '+((price/sl-1)*100).toFixed(1)+'٪ بالاتر از حد ضرر '+money(sl)+' است.\nآماده باش؛ اگر حد ضرر خورد طبق برنامه عمل کن.'})}
  if(sl&&price>sl*1.04&&h.warnedSL){h.warnedSL=false;changed=true}
  if(tp&&price>=tp&&!h.firedTP){h.firedTP=true;changed=true;
   deliverAlarm({kind:'buy',symbol:h.sym,coinId:c.id,price,
    title:'🎯 حد سود خورد: '+c.name+' ('+h.sym+')',
    body:'قیمت به '+money(price)+toman+' رسید و حد سود تو '+money(tp)+' بود.\nمقدار: '+fmt(h.amt,6)+' · سود فعلی: '+money((price-h.buy)*h.amt)+'\nطبق برنامه‌ات سود را بردار یا حد ضرر را جابه‌جا کن.'})}
  if(tp&&price<tp*.97&&h.firedTP){h.firedTP=false;changed=true}
 });
 if(changed){saveHoldings();renderPortfolio()}}


// ----- 🗂️ ناوبری مرتب و دسته‌بندی‌شده -----
function gotoTab(name){
 setNavActive(name);
 document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.id==='tab-'+name));
 window.scrollTo(0,0);
 if(name==='pools'&&!$('poolList').innerHTML)loadPools('SOL');
 if(name==='arb'&&!$('arbList').innerHTML)loadArb();
 if(name==='favs')renderFavs();
 if(name==='hot')renderHot();
 if(name==='portfolio')renderPortfolio();
 if(name==='tools')populateToolCoins();
 if(name==='news'&&!$('newsList').innerHTML)loadNews();
 if(name==='pumpdump'){renderPumpDump();enrichPumpDump(false)}
 if(name==='econ'){renderEcon();loadEcon(false)}
 if(name==='yield')loadYield(false);
 if(name==='charts')renderUsdtDom();
 if(name==='heatmap')renderHeatmap();
 if(name==='gas')loadGas(false);
 if(name==='events'){renderEvents();loadEventNews(null)}
 if(name==='backtest')populateV21();
 if(name==='journal')renderJournal();
 if(name==='paper')renderPaper();
 if(name==='futures')renderFutPaper();
 if(name==='daily'){refreshDailyUI();renderDaily()}
 if(name==='orderbook')coinOptions('obCoin',60);
 if(name==='screener'){renderScrPresets();if(coins.length&&!$('scrOut').dataset.done){$('scrOut').dataset.done=1;runScreener(false,null)}}
 if(name==='wallets'){renderWallets();if(wallets.length)refreshWallets(false,null)}
 if(name==='global'){renderGlobalMarkets();loadGlobalMarkets(false,null)}
 if(name==='liqmap')populateLiqCoins();
 if(name==='calendar')loadHalving(null);
 if(name==='checklist')renderChecklist();
 if(name==='settings'){refreshVoiceUI();applyDisplaySettings();applyPersonalization();refreshAssistantUI()}
 if(name==='learn')renderLearn();
 if(name==='assistant')refreshAssistantUI();
 if(name==='tether'){renderTetherRates();loadTetherRates(false,null)}
 if(name==='dca'){populateDcaCoins();renderDcaPlans();checkDcaAlarms(false)}
 if(name==='goals')renderGoals();
 if(name==='onchain')loadOnchain(false,null);
 if(name==='qr')refreshChartWidgetUI();
}
// ----- 🪙 جزئیات کامل هر ارز -----
function coinQuickPortfolio(sym,price){
 gotoTab('portfolio');
 $('pfSymbol').value=sym;$('pfBuy').value=price||'';
 if($('pfStop'))$('pfStop').value=price?(price*.97).toPrecision(6):'';
 if($('pfTarget'))$('pfTarget').value=price?(price*1.06).toPrecision(6):'';
 closeModal();toast('💼 مقدار را وارد کن؛ حد ضرر و حد سود نمونه پر شده‌اند')}
function coinQuickAlarm(sym){
 gotoTab('alerts');$('alSymbol').value=sym;closeModal();
 toast('🔔 نوع آلارم '+sym+' را انتخاب و ثبت کن')}
function loadDetailExtra(c){
 const sym=c.symbol.toUpperCase();
 const pdBox=$('pdBox');
 if(pdBox){const r=pdScoreCoin(c);
  pdBox.innerHTML='<h4 style="margin:2px 0 6px">🚨 هشدار پامپ و دامپ این ارز</h4>'+
  '<div class="row"><span>🚀 امتیاز پامپ</span><b class="up">'+r.pump+' · '+pdLevelTxt(pdLevel(r.pump),'pump')+'</b></div>'+
  '<div class="meter"><i class="mp" style="width:'+r.pump+'%"></i></div>'+
  '<div class="row"><span>📉 امتیاز دامپ</span><b class="down">'+r.dump+' · '+pdLevelTxt(pdLevel(r.dump),'dump')+'</b></div>'+
  '<div class="meter"><i class="md" style="width:'+r.dump+'%"></i></div>'+
  '<div class="small">'+[...r.pumpReasons.slice(0,2).map(x=>'🟢 '+x),...r.dumpReasons.slice(0,2).map(x=>'🔴 '+x)].join('<br>')+
  '<br>عوامل دارای داده: '+r.availCount+' از '+r.totalCount+' · جزئیات کامل عوامل در تب «🚨 پامپ/دامپ» است. هشدار احتمالی است، نه پیش‌بینی قطعی.</div>'+
  '<button class="btn" onclick="closeModal();gotoTab(\'pumpdump\')">🚨 دیدن رتبه‌بندی و عوامل کامل</button>'}
 const f=futures[sym+'USDT'],futBox=$('futBox');
 if(futBox){if(f&&f.price){const s=futScore(f);
   futBox.innerHTML='<h4 style="margin:2px 0 6px">🎯 فیوچرز این ارز (لانگ/شورت)</h4>'+
   '<div class="row"><span>جهت سیگنال فیوچرز</span><b class="'+cls(s)+'">'+(s>=15?'🟢 لانگ (خرید)':s<=-15?'🔴 شورت (فروش)':'🟡 خنثی')+' · امتیاز '+s+'</b></div>'+
   '<div class="row"><span>قیمت فیوچرز / فاندینگ</span><b>'+money(f.price)+' / '+(f.funding!=null?(f.funding*100).toFixed(4)+'%':'—')+'</b></div>'+
   '<div class="row"><span>تغییر ۲۴ساعته / حجم فیوچرز</span><b>'+pct(f.chg24)+' / '+money(f.vol)+'</b></div>'+
   '<p class="small">منبع: '+futSource+' · اهرم بالا ریسک لیکویید دارد؛ حد ضرر لازم است.</p>'}
  else futBox.innerHTML='<h4 style="margin:2px 0 6px">🎯 فیوچرز این ارز</h4><div class="small">داده فیوچرز این ارز در دسترس نیست.</div>'}
 const yBox=$('yieldBox');
 if(yBox){
  if(yieldPools){const arr=yieldPools.filter(p=>(p.symbol||'').toUpperCase().split(/[-/]/).includes(sym)&&(p.tvlUsd||0)>=1e6&&!p.outlier)
     .sort((a,b)=>(b.apy||0)-(a.apy||0)).slice(0,4);
   const lend=(yieldLend||[]).filter(p=>(p.symbol||'').toUpperCase().split(/[-/]/)[0]===sym&&(p.tvlUsd||0)>=5e6);
   const bestSupply=[...lend].sort((a,b)=>(b.apyBase||0)-(a.apyBase||0))[0];
   const bestBorrow=[...lend].filter(p=>p.borrow.apyBaseBorrow!=null).sort((a,b)=>a.borrow.apyBaseBorrow-b.borrow.apyBaseBorrow)[0];
   yBox.innerHTML='<h4 style="margin:2px 0 6px">💰 وام و سود این ارز</h4>'+
   (bestSupply?'<div class="row"><span>بهترین سود سپرده</span><b class="up">'+bestSupply.project+' ('+bestSupply.chain+') · '+(bestSupply.apyBase||0).toFixed(2)+'٪</b></div>':'')+
   (bestBorrow?'<div class="row"><span>ارزان‌ترین وام</span><b class="down">'+bestBorrow.project+' ('+bestBorrow.chain+') · '+bestBorrow.borrow.apyBaseBorrow.toFixed(2)+'٪</b></div>':'')+
   (arr.length?arr.map(p=>'<div class="row"><span>'+p.project+' · '+p.chain+' · '+p.symbol+'</span><b class="up">APY '+(p.apy||0).toFixed(2)+'٪ · TVL '+money(p.tvlUsd)+'</b></div>').join('')
     :'<div class="small">استخر معتبر با TVL بالای ۱ میلیون دلار برای این ارز پیدا نشد.</div>')+
   '<p class="small">منبع: DefiLlama · APY متغیر و غیرتضمینی است؛ ریسک قرارداد هوشمند و ضرر ناپایدار وجود دارد.</p>'}
  else yBox.innerHTML='<h4 style="margin:2px 0 6px">💰 وام و سود این ارز</h4><button class="btn" onclick="loadYield(false).then(()=>loadDetailExtra(coins.find(x=>x.id===\''+c.id+'\')))">دریافت نرخ‌های وام و سود</button>'}
 const arbBox=$('arbBox');
 if(arbBox){const spread=pdCache.arb[sym];
  arbBox.innerHTML='<h4 style="margin:2px 0 6px">🔀 آربیتراژ و استخرهای این ارز</h4>'+
  '<div class="row"><span>اختلاف قیمت بین صرافی‌ها</span><b>'+(spread!=null?spread.toFixed(3)+'٪':'با بروزرسانی عمیق پامپ/دامپ محاسبه می‌شود')+'</b></div>'+
  '<button class="btn" onclick="closeModal();gotoTab(\'pools\');document.getElementById(\'poolQuery\').value=\''+sym+'\';loadPools(\''+sym+'\')">💧 استخرهای نقدینگی '+sym+'</button>'+
  '<button class="btn" onclick="closeModal();gotoTab(\'arb\')">🔀 فرصت‌های آربیتراژ</button>'}
 if(typeof renderCoinLlama==='function')renderCoinLlama(c);
}


// ----- 🥇 طلا و نقره -----
let metals=null,metalsLoading=false;
async function loadMetals(manual,btn){if(manual){setBtnLoading(btn,true);toast('🔄 در حال بروزرسانی طلا و نقره…')}try{return await loadMetalsInner(manual)}finally{if(manual)setBtnLoading(btn,false)}}
async function loadMetalsInner(manual){
 if(metalsLoading)return;
 const cached=lsJSON('metalsCache',null);
 if(!manual&&cached&&Date.now()-cached.t<5*60000){metals=cached;renderMetals();return}
 metalsLoading=true;
 try{
  const [g,s]=await Promise.allSettled([fj('https://api.gold-api.com/price/XAU',10000),fj('https://api.gold-api.com/price/XAG',10000)]);
  if(g.status!=='fulfilled'||!g.value.price)throw new Error('gold failed');
  let hist=lsJSON('metalsHist',[]);
  const now=Date.now();
  if(!hist.length||now-hist[hist.length-1].t>300000){
   hist.push({t:now,gold:g.value.price,silver:s.status==='fulfilled'?s.value.price:null});
   hist=hist.slice(-400);lsSet('metalsHist',hist)}
  metals={t:now,gold:g.value.price,silver:s.status==='fulfilled'?s.value.price:null,
   goldAt:g.value.updatedAt,silverAt:s.status==='fulfilled'?s.value.updatedAt:null,hist};
  lsSet('metalsCache',metals);
 }catch(e){if(cached)metals=cached;else if(manual)toast('دریافت قیمت طلا و نقره ناموفق بود')}
 metalsLoading=false;renderMetals();checkMetalsAlarm()}
function metalChange(key){
 if(!metals||!metals.hist||metals.hist.length<2)return null;
 const now=Date.now(),cur=metals[key];
 const old=[...metals.hist].reverse().find(h=>now-h.t>=20*3600000&&h[key]);
 if(old)return(cur/old[key]-1)*100;
 const first=metals.hist[0];
 if(first[key]&&now-first.t>3600000)return(cur/first[key]-1)*100;
 return null}
function renderMetals(){
 const el=$('metalsBox');if(!el)return;
 if(!metals){el.innerHTML='<div class="loading">در حال دریافت قیمت جهانی طلا و نقره…</div>';return}
 const OZ=31.1034768,rate=usdtToman||0;
 const gChg=metalChange('gold'),sChg=metalChange('silver');
 const goldGram18=rate?metals.gold/OZ*0.75*rate:0;
 const goldGram24=rate?metals.gold/OZ*rate:0;
 const mesghal=goldGram18?goldGram18*4.6083:0;
 const silverGram=rate&&metals.silver?metals.silver/OZ*rate:0;
 const silver925=silverGram?silverGram*0.925:0;
 const row=(label,usd,toman)=>'<div class="row"><span>'+label+'</span><b>'+(usd?money(usd):'')+(usd&&toman?' · ':'')+(toman?fmt(toman,0)+' تومان':'')+'</b></div>';
 el.innerHTML=
  '<div class="row"><span>🥇 طلای جهانی (انس)</span><b>'+money(metals.gold)+(gChg!=null?' <span class="'+cls(gChg)+'">'+pct(gChg)+'</span>':'')+'</b></div>'+
  row('گرم طلای ۱۸ عیار (محاسباتی)',metals.gold/OZ*0.75,goldGram18)+
  row('گرم طلای ۲۴ عیار (محاسباتی)',metals.gold/OZ,goldGram24)+
  '<div class="row"><span>مثقال طلا (تقریبی محاسباتی)</span><b>'+(mesghal?fmt(mesghal,0)+' تومان':'—')+'</b></div>'+
  '<div class="row"><span>🥈 نقره جهانی (انس)</span><b>'+(metals.silver?money(metals.silver):'—')+(sChg!=null?' <span class="'+cls(sChg)+'">'+pct(sChg)+'</span>':'')+'</b></div>'+
  (metals.silver?row('گرم نقره خالص ۹۹۹ (محاسباتی)',metals.silver/OZ,silverGram):'')+
  (metals.silver?'<div class="row"><span>گرم نقره ۹۲۵ (محاسباتی)</span><b>'+(silver925?fmt(silver925,0)+' تومان':'—')+'</b></div>':'')+
  '<p class="small">قیمت جهانی: Gold-API (انس تروا) · نرخ تبدیل تومان: تتر '+(rate?fmt(rate,0)+' تومان':'ناموجود')+
  ' · قیمت‌های تومانی <b>برآورد محاسباتی</b> از قیمت جهانی‌اند، نه قیمت رسمی بازار ایران؛ قیمت واقعی بازار داخلی به‌خاطر حباب و اجرت می‌تواند متفاوت باشد.'+
  (gChg==null?' تغییر ۲۴ساعته پس از ثبت تاریخچه در گوشی نمایش داده می‌شود.':' تغییر از تاریخچه ثبت‌شده در همین گوشی است.')+
  '<br>آخرین دریافت: '+new Date(metals.t).toLocaleString('fa-IR')+'</p>';
 const cv=$('metalsChart');
 if(cv&&metals.hist&&metals.hist.length>1){const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);
  const ds=metals.hist.map(h=>h.gold),mn=Math.min(...ds)*.999,mx=Math.max(...ds)*1.001;
  x.strokeStyle='#f5b50a';x.lineWidth=4;x.beginPath();
  ds.forEach((v,i)=>{const px=30+i*(cv.width-60)/Math.max(ds.length-1,1),py=cv.height-50-(v-mn)/(mx-mn)*(cv.height-100);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke();
  x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--txt');x.font='bold 26px Arial';x.textAlign='center';
  x.fillText('Gold '+money(metals.gold),cv.width/2,40)}}
function checkMetalsAlarm(){
 if(!metals||locked||!metals.hist||metals.hist.length<2)return;
 const now=Date.now();
 [['gold','🥇 طلا',1.5],['silver','🥈 نقره',2.5]].forEach(([key,label,th])=>{
  const old=[...metals.hist].reverse().find(h=>now-h.t>=50*60000&&h[key]);
  if(!old||!metals[key])return;
  const chg=(metals[key]/old[key]-1)*100;
  if(Math.abs(chg)<th)return;
  const st=lsJSON('metalsAlarmState',{}),k=key+(chg>0?'Up':'Down');
  if(st[k]&&now-st[k]<6*3600000)return;
  st[k]=now;lsSet('metalsAlarmState',st);
  deliverAlarm({kind:chg>0?'pump':'dump',symbol:key.toUpperCase(),coinId:null,price:metals[key],
   title:label+(chg>0?' جهش کرد':' افت کرد')+' ('+pct(chg)+' در حدود یک ساعت)',
   body:'قیمت جهانی '+label+': '+money(metals[key])+' به ازای هر انس.\nحرکت شدید طلا/نقره معمولاً نشانه تغییر ریسک‌پذیری بازار است و روی کریپتو هم اثر می‌گذارد.\nمنبع: Gold-API · هشدار احتمالی است.'})})}
setInterval(()=>loadMetals(false),300000);

// ===== 📈 اندیکاتورهای اصلی هر ارز =====
// IND-MATH-START (pure functions, unit-tested with Node)
function indSMA(a,p){const o=new Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=p)s-=a[i-p];if(i>=p-1)o[i]=s/p}return o}
function indEMA(a,p){const o=new Array(a.length).fill(null);if(a.length<p)return o;const k=2/(p+1);let e=0;for(let i=0;i<p;i++)e+=a[i];e/=p;o[p-1]=e;for(let i=p;i<a.length;i++){e=a[i]*k+e*(1-k);o[i]=e}return o}
function indRSI(a,p){p=p||14;const o=new Array(a.length).fill(null);if(a.length<=p)return o;let g=0,l=0;
 for(let i=1;i<=p;i++){const d=a[i]-a[i-1];if(d>0)g+=d;else l-=d}g/=p;l/=p;o[p]=l===0?100:100-100/(1+g/l);
 for(let i=p+1;i<a.length;i++){const d=a[i]-a[i-1];g=(g*(p-1)+(d>0?d:0))/p;l=(l*(p-1)+(d<0?-d:0))/p;o[i]=l===0?100:100-100/(1+g/l)}return o}
function indMACD(a){const e12=indEMA(a,12),e26=indEMA(a,26);const line=a.map((_,i)=>(e12[i]!=null&&e26[i]!=null)?e12[i]-e26[i]:null);
 const vals=line.filter(v=>v!=null);const sigVals=indEMA(vals,9);const signal=new Array(a.length).fill(null),hist=new Array(a.length).fill(null);
 let j=0;for(let i=0;i<a.length;i++){if(line[i]!=null){if(sigVals[j]!=null){signal[i]=sigVals[j];hist[i]=line[i]-sigVals[j]}j++}}
 return{line,signal,hist}}
function indBB(a,p,mult){p=p||20;mult=mult||2;const mid=indSMA(a,p),up=new Array(a.length).fill(null),lo=new Array(a.length).fill(null);
 for(let i=p-1;i<a.length;i++){let s=0;for(let j=i-p+1;j<=i;j++)s+=(a[j]-mid[i])*(a[j]-mid[i]);const sd=Math.sqrt(s/p);up[i]=mid[i]+mult*sd;lo[i]=mid[i]-mult*sd}
 return{mid,up,lo}}
function indStoch(h,l,c,p,ks,ds){p=p||14;ks=ks||3;ds=ds||3;const raw=new Array(c.length).fill(null);
 for(let i=p-1;i<c.length;i++){const hh=Math.max.apply(null,h.slice(i-p+1,i+1)),ll=Math.min.apply(null,l.slice(i-p+1,i+1));
  raw[i]=hh===ll?50:(c[i]-ll)/(hh-ll)*100}
 const smooth=a=>{const o=new Array(a.length).fill(null);for(let i=0;i<a.length;i++){const w=a.slice(Math.max(0,i-ks+1),i+1).filter(v=>v!=null);
  if(w.length===ks)o[i]=w.reduce((x,y)=>x+y,0)/ks}return o};
 const k=smooth(raw);const dRaw=k.map(v=>v);const d=new Array(c.length).fill(null);
 for(let i=0;i<c.length;i++){const w=dRaw.slice(Math.max(0,i-ds+1),i+1).filter(v=>v!=null);if(w.length===ds)d[i]=w.reduce((x,y)=>x+y,0)/ds}
 return{k,d}}
function indTR(h,l,c){const o=new Array(c.length).fill(null);for(let i=1;i<c.length;i++)o[i]=Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]));return o}
function indATR(h,l,c,p){p=p||14;const tr=indTR(h,l,c),o=new Array(c.length).fill(null);if(c.length<=p)return o;
 let s=0;for(let i=1;i<=p;i++)s+=tr[i];let atr=s/p;o[p]=atr;
 for(let i=p+1;i<c.length;i++){atr=(atr*(p-1)+tr[i])/p;o[i]=atr}return o}
function indADX(h,l,c,p){p=p||14;const n=c.length,adx=new Array(n).fill(null),pdi=new Array(n).fill(null),mdi=new Array(n).fill(null);
 if(n<2*p+1)return{adx,pdi,mdi};
 const tr=indTR(h,l,c);let sTR=0,sP=0,sM=0;
 const pdm=i=>{const up=h[i]-h[i-1],dn=l[i-1]-l[i];return(up>dn&&up>0)?up:0};
 const mdm=i=>{const up=h[i]-h[i-1],dn=l[i-1]-l[i];return(dn>up&&dn>0)?dn:0};
 for(let i=1;i<=p;i++){sTR+=tr[i];sP+=pdm(i);sM+=mdm(i)}
 const dxArr=[];
 for(let i=p;i<n;i++){if(i>p){sTR=sTR-sTR/p+tr[i];sP=sP-sP/p+pdm(i);sM=sM-sM/p+mdm(i)}
  const pp=sTR?pdi[i]=100*sP/sTR:0,mm=sTR?mdi[i]=100*sM/sTR:0;
  dxArr.push({i,dx:(pp+mm)?100*Math.abs(pp-mm)/(pp+mm):0})}
 if(dxArr.length>=p){let s=0;for(let j=0;j<p;j++)s+=dxArr[j].dx;let cur=s/p;adx[dxArr[p-1].i]=cur;
  for(let j=p;j<dxArr.length;j++){cur=(cur*(p-1)+dxArr[j].dx)/p;adx[dxArr[j].i]=cur}}
 return{adx,pdi,mdi}}
function indOBV(c,v){const o=[0];for(let i=1;i<c.length;i++)o.push(o[i-1]+(c[i]>c[i-1]?v[i]:c[i]<c[i-1]?-v[i]:0));return o}
function indVWAP(h,l,c,v,p){p=p||20;const o=new Array(c.length).fill(null);
 for(let i=p-1;i<c.length;i++){let pv=0,vv=0;for(let j=i-p+1;j<=i;j++){const tp=(h[j]+l[j]+c[j])/3;pv+=tp*v[j];vv+=v[j]}o[i]=vv?pv/vv:null}return o}
function indSupertrend(h,l,c,period,mult){period=period||10;mult=mult||3;const atr=indATR(h,l,c,period);
 const line=new Array(c.length).fill(null),dir=new Array(c.length).fill(null);
 let upBand=null,loBand=null,trend=1;
 for(let i=0;i<c.length;i++){if(atr[i]==null)continue;const mid=(h[i]+l[i])/2;
  let bu=mid+mult*atr[i],bl=mid-mult*atr[i];
  if(upBand!=null){bu=(bu<upBand||c[i-1]>upBand)?bu:upBand;bl=(bl>loBand||c[i-1]<loBand)?bl:loBand}
  if(line[i-1]!=null){if(c[i]>upBand)trend=1;else if(c[i]<loBand)trend=-1}
  upBand=bu;loBand=bl;dir[i]=trend;line[i]=trend===1?bl:bu}
 return{line,dir}}
function indIchimoku(h,l,c){const n=c.length;
 const mid=(p,i)=>i>=p-1?(Math.max.apply(null,h.slice(i-p+1,i+1))+Math.min.apply(null,l.slice(i-p+1,i+1)))/2:null;
 const tenkan=c.map((_,i)=>mid(9,i)),kijun=c.map((_,i)=>mid(26,i));
 const senA=new Array(n).fill(null),senB=new Array(n).fill(null);
 for(let i=0;i<n;i++){if(i>=26&&tenkan[i-26]!=null&&kijun[i-26]!=null)senA[i]=(tenkan[i-26]+kijun[i-26])/2;
  const b=mid(52,i-26);if(i>=26&&b!=null)senB[i]=b}
 return{tenkan,kijun,senA,senB}}
function indFib(h,l,look){look=look||120;const hh=Math.max.apply(null,h.slice(-look)),ll=Math.min.apply(null,l.slice(-look));
 const d=hh-ll;return{high:hh,low:ll,levels:[0,0.236,0.382,0.5,0.618,0.786,1].map(r=>({r,price:hh-d*r}))}}
function indLast(a){for(let i=a.length-1;i>=0;i--)if(a[i]!=null&&isFinite(a[i]))return a[i];return null}
// IND-MATH-END

const IND_TFS=[['15m','۱۵ دقیقه'],['1h','۱ ساعته'],['4h','۴ ساعته'],['1d','روزانه'],['1w','هفتگی'],['1M','ماهانه']];
let indTf='4h';try{indTf=localStorage.getItem('indTf')||'4h'}catch(e){}
let indToggles={ema:true,bb:true,vwap:false,supertrend:false,fib:false,rsi:true,macd:true,stoch:false,obv:false};
try{indToggles=Object.assign(indToggles,JSON.parse(localStorage.getItem('indToggles')||'{}'))}catch(e){}
let indState={coin:null,sym:null,data:null,src:null,summary:null};
const indCache={};
function indBtn(c){return `<button class="indIconBtn" title="اندیکاتورها" onclick="event.stopPropagation();openCoin('${c.id}',true)">📈</button>`}
function indSectionHTML(c){return `<div id="indSection" class="athBox indBox">
 <h4 style="margin:2px 0 8px">📈 اندیکاتورها <span class="small">(اصلی و کاربردی)</span></h4>
 <div class="seg indTfSeg">${IND_TFS.map(([v,l])=>`<button data-indtf="${v}" class="${indTf===v?'on':''}" onclick="setIndTf('${v}')">${l}</button>`).join('')}</div>
 <div id="indSummary" class="small">در حال دریافت کندل و محاسبه اندیکاتورها…</div>
 <div class="copyRow"><span class="small">✏️ ابزار رسم روی نمودار:</span><button class="miniBtn" data-drawmode="trend" onclick="setDrawMode('trend')">📐 خط روند</button><button class="miniBtn" data-drawmode="hline" onclick="setDrawMode('hline')">➖ حمایت/مقاومت</button><button class="miniBtn" data-drawmode="none" onclick="setDrawMode('none')">🖐️ خاموش</button><button class="miniBtn" onclick="undoDrawing()">↩️ برگردان</button><button class="miniBtn" onclick="clearDrawings()">🧹 پاک کردن رسم‌ها</button></div><canvas id="priceChart" width="680" height="440"></canvas><div id="mtfMini"></div>
 <div id="indLegend" class="small" style="margin:4px 0"></div>
 <div class="indToggles">
  ${[['ema','EMA'],['bb','بولینگر'],['vwap','VWAP'],['supertrend','سوپرترند'],['fib','فیبوناچی'],['rsi','RSI'],['macd','MACD'],['stoch','استوکاستیک'],['obv','OBV']].map(([k,l])=>`<button class="miniBtn indTgl ${indToggles[k]?'on':''}" data-indtgl="${k}" onclick="toggleInd('${k}')">${indToggles[k]?'✅':'⬜'} ${l}</button>`).join('')}
 </div>
 <canvas id="indSubChart" width="680" height="440" style="margin-top:8px"></canvas>
 <div id="indList"></div>
 <div id="indMtf" class="small" style="margin-top:8px"></div>
 <p class="small">اندیکاتورها از کندل‌های Binance و در صورت عدم دسترسی OKX محاسبه می‌شوند. هیچ اندیکاتوری به‌تنهایی قطعی نیست؛ جمع‌بندی چند اندیکاتور و چند تایم‌فریم را کنار هم ببین. اگر برای اندیکاتوری سابقه کافی نباشد «داده کافی نیست» نوشته می‌شود.</p>
</div>`}
function setIndTf(tf){indTf=tf;try{localStorage.setItem('indTf',tf)}catch(e){}
 document.querySelectorAll('[data-indtf]').forEach(b=>b.classList.toggle('on',b.dataset.indtf===tf));
 if(indState.coin)loadIndicators(indState.coin)}
function toggleInd(k){indToggles[k]=!indToggles[k];try{localStorage.setItem('indToggles',JSON.stringify(indToggles))}catch(e){}
 document.querySelectorAll('[data-indtgl]').forEach(b=>{const on=indToggles[b.dataset.indtgl];b.classList.toggle('on',!!on);
  b.textContent=(on?'✅ ':'⬜ ')+b.textContent.replace(/^(✅|⬜)\s*/, '')});
 if(indState.data)drawIndCharts()}
async function fetchIndKlines(sym,tf){
 const key=sym+':'+tf,hit=indCache[key];
 if(hit&&Date.now()-hit.t<5*60000)return hit;
 const d=await getKlines(sym,tf,500);const out=Object.assign({t:Date.now()},d);indCache[key]=out;return out}
function indSignalBadge(sig){return sig==='buy'?'<span class="badge buy">🟢 خرید</span>':sig==='sell'?'<span class="badge sell">🔴 فروش</span>':'<span class="badge hold">🟡 خنثی</span>'}
function computeIndicators(k){
 const c=k.closes,h=k.highs,l=k.lows,v=k.bvols&&k.bvols.length?k.bvols:k.vols,n=c.length,price=c[n-1];
 const ema20=indEMA(c,20),ema50=indEMA(c,50),ema200=indEMA(c,200),sma20=indSMA(c,20),sma50=indSMA(c,50);
 const rsiS=indRSI(c,14),macdS=indMACD(c),bb=indBB(c,20,2),stoch=indStoch(h,l,c),atrS=indATR(h,l,c,14);
 const adxS=indADX(h,l,c,14),obvS=indOBV(c,v),vwapS=indVWAP(h,l,c,v,20),st=indSupertrend(h,l,c,10,3);
 const ichi=indIchimoku(h,l,c),fib=indFib(h,l,120),volMA=indSMA(v,20);
 const L=indLast;
 const items=[];
 const add=(key,name,value,sig,explain,ok)=>items.push({key,name,value,sig:ok===false?'neutral':sig,explain,ok:ok!==false});
 const rsi=L(rsiS);
 add('rsi','RSI (14)',rsi!=null?rsi.toFixed(1):null,rsi==null?'neutral':rsi<30?'buy':rsi>70?'sell':rsi>55?'buy':rsi<45?'sell':'neutral',
  'قدرت حرکت را نشان می‌دهد؛ زیر ۳۰ اشباع فروش و بالای ۷۰ اشباع خرید است.',rsi!=null);
 const mh=L(macdS.hist),ml=L(macdS.line),ms=L(macdS.signal);
 add('macd','MACD (12,26,9)',mh!=null?'هیستوگرام '+mh.toPrecision(4):null,mh==null?'neutral':mh>0?'buy':'sell',
  'وقتی خط MACD بالای خط سیگنال باشد مومنتوم صعودی و برعکس آن نزولی است.',mh!=null);
 const e20=L(ema20),e50=L(ema50),e200=L(ema200);
 add('ema','EMA 20 / 50 / 200',e20!=null?money(e20)+' / '+(e50!=null?money(e50):'داده کافی نیست')+' / '+(e200!=null?money(e200):'داده کافی نیست'):null,
  e20==null?'neutral':(e50!=null?(e20>e50&&price>e20)?'buy':(e20<e50&&price<e20)?'sell':'neutral':price>e20?'buy':'sell'),
  'میانگین‌های متحرک نمایی روند را نشان می‌دهند؛ قیمت بالای EMA200 یعنی روند بلندمدت صعودی. برای EMA200 دست‌کم ۲۰۰ کندل لازم است.',e20!=null);
 const s20=L(sma20),s50=L(sma50);
 add('sma','SMA 20 / 50',s20!=null?money(s20)+' / '+(s50!=null?money(s50):'داده کافی نیست'):null,
  s20==null?'neutral':s50!=null?(s20>s50?'buy':'sell'):(price>s20?'buy':'sell'),
  'میانگین ساده؛ کراس طلایی (SMA20 بالای SMA50) صعودی و کراس مرگ نزولی است.',s20!=null);
 const bbU=L(bb.up),bbL=L(bb.lo),bbM=L(bb.mid);
 const bbPos=(bbU!=null&&bbL!=null&&bbU>bbL)?(price-bbL)/(bbU-bbL)*100:null;
 add('bb','باند بولینگر (20,2)',bbPos!=null?'موقعیت قیمت در باند: '+bbPos.toFixed(0)+'٪ · بالا '+money(bbU)+' · پایین '+money(bbL):null,
  bbPos==null?'neutral':bbPos<10?'buy':bbPos>90?'sell':bbPos>55?'buy':bbPos<45?'sell':'neutral',
  'نوسان را نشان می‌دهد؛ نزدیک باند پایین ارزان‌تر و نزدیک باند بالا گران‌تر است، فشردگی باند یعنی حرکت بزرگ نزدیک است.',bbPos!=null);
 const sk=L(stoch.k),sd=L(stoch.d);
 add('stoch','استوکاستیک (14,3,3)',sk!=null?'%K '+sk.toFixed(1)+' · %D '+(sd!=null?sd.toFixed(1):'—'):null,
  sk==null?'neutral':sk<20?'buy':sk>80?'sell':(sd!=null&&sk>sd)?'buy':(sd!=null&&sk<sd)?'sell':'neutral',
  'موقعیت قیمت در بازه اخیر؛ زیر ۲۰ اشباع فروش و بالای ۸۰ اشباع خرید.',sk!=null);
 const atr=L(atrS);
 add('atr','ATR (14) — نوسان',atr!=null?money(atr)+' ('+(atr/price*100).toFixed(2)+'٪ قیمت)':null,'neutral',
  'میانگین دامنه حرکت هر کندل؛ برای تعیین حد ضرر کاربرد دارد، مثلاً حد ضرر = قیمت منهای ۱٫۵ تا ۲ برابر ATR.',atr!=null);
 const adx=L(adxS.adx),pdi=L(adxS.pdi),mdi=L(adxS.mdi);
 add('adx','ADX (14) — قدرت روند',adx!=null?adx.toFixed(1)+' · +DI '+(pdi!=null?pdi.toFixed(1):'—')+' · -DI '+(mdi!=null?mdi.toFixed(1):'—'):null,
  (adx==null||pdi==null||mdi==null)?'neutral':adx<20?'neutral':pdi>mdi?'buy':'sell',
  'بالای ۲۵ یعنی روند قوی است و جهت را +DI و -DI مشخص می‌کنند؛ زیر ۲۰ بازار رنج است.',adx!=null);
 const obvNow=obvS[n-1],obvPrev=obvS[Math.max(0,n-21)],obvDir=obvNow>obvPrev?1:obvNow<obvPrev?-1:0;
 const priceDir=price>c[Math.max(0,n-21)]?1:-1;
 add('obv','OBV — حجم تعادلی',fmt(obvNow,0)+' · روند ۲۰ کندل: '+(obvDir>0?'صعودی':obvDir<0?'نزولی':'ثابت'),
  obvDir===0?'neutral':obvDir>0?'buy':'sell',
  'جریان حجم خرید و فروش را جمع می‌کند؛ هم‌جهت بودن OBV با قیمت یعنی حرکت معتبرتر است.'+(obvDir!==0&&obvDir!==priceDir?' ⚠️ واگرایی با قیمت دیده می‌شود.':''),n>=21);
 const vwap=L(vwapS);
 add('vwap','VWAP (20 کندل)',vwap!=null?money(vwap):null,vwap==null?'neutral':price>vwap?'buy':'sell',
  'میانگین قیمت وزن‌دار با حجم؛ قیمت بالای VWAP یعنی خریداران دست بالا را دارند.',vwap!=null);
 const stLine=L(st.line),stDir=L(st.dir);
 add('supertrend','سوپرترند (10,3)',stLine!=null?money(stLine)+' · '+(stDir===1?'روند صعودی':'روند نزولی'):null,
  stDir==null?'neutral':stDir===1?'buy':'sell',
  'خط روند و حد ضرر متحرک؛ قیمت بالای خط صعودی و زیر آن نزولی است.',stLine!=null);
 const ten=L(ichi.tenkan),kij=L(ichi.kijun),sa=L(ichi.senA),sb=L(ichi.senB);
 const cloudOk=sa!=null&&sb!=null;
 const cloudPos=cloudOk?(price>Math.max(sa,sb)?'بالای ابر ☁️':price<Math.min(sa,sb)?'زیر ابر ☁️':'داخل ابر ☁️'):null;
 add('ichimoku','ایچیموکو',cloudOk?cloudPos+' · تنکان '+money(ten)+' · کیجون '+money(kij):null,
  !cloudOk?'neutral':price>Math.max(sa,sb)?'buy':price<Math.min(sa,sb)?'sell':'neutral',
  'بالای ابر روند صعودی، زیر ابر نزولی و داخل ابر یعنی بازار بی‌تصمیم است.',cloudOk);
 const nearFib=fib.levels.reduce((a,b)=>Math.abs(b.price-price)<Math.abs(a.price-price)?b:a,fib.levels[0]);
 add('fib','فیبوناچی اصلاحی','نزدیک‌ترین سطح: '+(nearFib.r*100).toFixed(1)+'٪ = '+money(nearFib.price)+' · سقف '+money(fib.high)+' · کف '+money(fib.low),
  price>fib.levels[3].price?'buy':'sell',
  'سطوح ۳۸٫۲٪ و ۶۱٫۸٪ حمایت و مقاومت مهم‌اند؛ قیمت بالای سطح ۵۰٪ یعنی خریداران قوی‌ترند.',n>=30);
 const vm=L(volMA),volRatio=(vm&&v[n-1]!=null)?v[n-1]/vm:null;
 add('volma','حجم و میانگین حجم (20)',volRatio!=null?'حجم کندل آخر '+volRatio.toFixed(2)+' برابر میانگین':'—',
  volRatio==null?'neutral':volRatio>1.5?(price>=k.opens[n-1]?'buy':'sell'):'neutral',
  'حجم بالای میانگین یعنی حرکت قیمت پشتوانه دارد؛ جهش حجم قبل از پامپ و دامپ دیده می‌شود.',volRatio!=null);
 const okItems=items.filter(i=>i.ok);
 const buy=okItems.filter(i=>i.sig==='buy').length,sell=okItems.filter(i=>i.sig==='sell').length,neu=okItems.length-buy-sell;
 const scoreInd=okItems.length?Math.round((buy-sell)/okItems.length*100):0;
 return{items,buy,sell,neu,score:scoreInd,price,
  series:{ema20,ema50,ema200,bb,vwap:vwapS,supertrend:st,fib,rsi:rsiS,macd:macdS,stoch,obv:obvS}}}
function drawIndCharts(){
 const k=indState.data,res=indState.summary;if(!k||!res)return;
 const cv=$('priceChart');if(!cv)return;const x=cv.getContext('2d');
 const N=Math.min(120,k.closes.length),off=k.closes.length-N;
 const c=k.closes.slice(off),h=k.highs.slice(off),l=k.lows.slice(off),o=k.opens.slice(off);
 let mn=Math.min.apply(null,l),mx=Math.max.apply(null,h);
 const S=res.series;
 const extend=arr=>{if(!arr)return;arr.slice(off).forEach(v=>{if(v!=null&&isFinite(v)){mn=Math.min(mn,v);mx=Math.max(mx,v)}})};
 if(indToggles.ema){extend(S.ema20);extend(S.ema50)}
 if(indToggles.bb){extend(S.bb.up);extend(S.bb.lo)}
 if(indToggles.vwap)extend(S.vwap);
 if(indToggles.supertrend)extend(S.supertrend.line);
 if(indToggles.fib)S.fib.levels.forEach(f=>{mn=Math.min(mn,f.price);mx=Math.max(mx,f.price)});
 const pad=(mx-mn)*0.06||1;mn-=pad;mx+=pad;
 const W=cv.width,H=cv.height,px=i=>34+i*(W-58)/Math.max(N-1,1),py=v=>H-42-(v-mn)/(mx-mn)*(H-84);
 x.clearRect(0,0,W,H);
 x.strokeStyle='rgba(127,140,170,.18)';x.lineWidth=1;x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--mut');x.font='19px Arial';x.textAlign='left';
 for(let g=0;g<=4;g++){const v=mn+(mx-mn)*g/4,y=py(v);x.beginPath();x.moveTo(30,y);x.lineTo(W-20,y);x.stroke();x.fillText(money(v),34,y-5)}
 const bw=Math.max(2,(W-58)/N*0.62);
 for(let i=0;i<N;i++){const up=c[i]>=o[i];x.strokeStyle=up?'#16c784':'#ea3943';x.fillStyle=up?'#16c784':'#ea3943';x.lineWidth=1.6;
  x.beginPath();x.moveTo(px(i),py(h[i]));x.lineTo(px(i),py(l[i]));x.stroke();
  const y1=py(Math.max(o[i],c[i])),y2=py(Math.min(o[i],c[i]));x.fillRect(px(i)-bw/2,y1,bw,Math.max(2,y2-y1))}
 const line=(arr,color,width,dash)=>{if(!arr)return;x.strokeStyle=color;x.lineWidth=width||2.4;x.setLineDash(dash||[]);x.beginPath();let started=false;
  arr.slice(off).forEach((v,i)=>{if(v==null||!isFinite(v))return;const X=px(i),Y=py(v);started?x.lineTo(X,Y):x.moveTo(X,Y);started=true});x.stroke();x.setLineDash([])};
 const legend=[];
 if(indToggles.ema){line(S.ema20,'#4f8cff');line(S.ema50,'#f5b50a');legend.push('<span style="color:#4f8cff">— EMA20</span> <span style="color:#f5b50a">— EMA50</span>')}
 if(indToggles.bb){line(S.bb.up,'#b388ff',2,[7,6]);line(S.bb.mid,'#b388ff',1.6);line(S.bb.lo,'#b388ff',2,[7,6]);legend.push('<span style="color:#b388ff">— بولینگر</span>')}
 if(indToggles.vwap){line(S.vwap,'#26c6da',2.6);legend.push('<span style="color:#26c6da">— VWAP</span>')}
 if(indToggles.supertrend){line(S.supertrend.line,'#ff7043',2.8);legend.push('<span style="color:#ff7043">— سوپرترند</span>')}
 if(indToggles.fib){x.font='18px Arial';S.fib.levels.forEach(f=>{const y=py(f.price);x.strokeStyle='rgba(245,181,10,.55)';x.lineWidth=1.4;x.setLineDash([5,6]);
   x.beginPath();x.moveTo(30,y);x.lineTo(W-20,y);x.stroke();x.setLineDash([]);x.fillStyle='#f5b50a';x.textAlign='right';
   x.fillText((f.r*100).toFixed(1)+'%',W-24,y-5)});legend.push('<span style="color:#f5b50a">— فیبوناچی</span>')}
 const lg=$('indLegend');if(lg)lg.innerHTML=legend.join(' · ');
 chartGeom={mn,mx,N,off};if(typeof paintDrawings==='function')paintDrawings(x,W,H);
 // زیرنمودارها
 const sub=$('indSubChart');if(!sub)return;const sx=sub.getContext('2d');sx.clearRect(0,0,sub.width,sub.height);
 const panels=[];
 if(indToggles.rsi)panels.push({label:'RSI (14)',series:[{a:S.rsi,color:'#4f8cff'}],min:0,max:100,guides:[30,70]});
 if(indToggles.macd)panels.push({label:'MACD',series:[{a:S.macd.line,color:'#4f8cff'},{a:S.macd.signal,color:'#ea3943'}],hist:S.macd.hist});
 if(indToggles.stoch)panels.push({label:'Stochastic',series:[{a:S.stoch.k,color:'#4f8cff'},{a:S.stoch.d,color:'#ea3943'}],min:0,max:100,guides:[20,80]});
 if(indToggles.obv)panels.push({label:'OBV',series:[{a:S.obv,color:'#16c784'}]});
 if(!panels.length){sx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--mut');sx.font='22px Tahoma';sx.textAlign='center';
  sx.fillText('یک زیرنمودار را از دکمه‌های بالا روشن کن',sub.width/2,sub.height/2);return}
 const ph=sub.height/panels.length;
 panels.forEach((p,pi)=>{const top=pi*ph;
  let pmn=p.min,pmx=p.max;
  if(pmn==null){const vals=[];p.series.forEach(s=>s.a.slice(off).forEach(v=>{if(v!=null&&isFinite(v))vals.push(v)}));
   if(p.hist)p.hist.slice(off).forEach(v=>{if(v!=null)vals.push(v)});
   pmn=Math.min.apply(null,vals);pmx=Math.max.apply(null,vals);const pp=(pmx-pmn)*0.12||1;pmn-=pp;pmx+=pp}
  const Y=v=>top+ph-26-(v-pmn)/(pmx-pmn)*(ph-58);
  sx.strokeStyle='rgba(127,140,170,.25)';sx.lineWidth=1;sx.strokeRect(30,top+8,sub.width-50,ph-34);
  sx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--txt');sx.font='bold 20px Arial';sx.textAlign='left';
  sx.fillText(p.label,38,top+32);
  (p.guides||[]).forEach(g=>{sx.strokeStyle='rgba(245,181,10,.6)';sx.setLineDash([6,6]);sx.beginPath();sx.moveTo(30,Y(g));sx.lineTo(sub.width-20,Y(g));sx.stroke();sx.setLineDash([])});
  if(p.hist){const zero=Y(0);p.hist.slice(off).forEach((v,i)=>{if(v==null)return;sx.fillStyle=v>=0?'rgba(22,199,132,.75)':'rgba(234,57,67,.75)';
   sx.fillRect(px(i)-bw/2,Math.min(zero,Y(v)),bw,Math.max(1,Math.abs(Y(v)-zero)))})}
  p.series.forEach(s=>{sx.strokeStyle=s.color;sx.lineWidth=2.4;sx.beginPath();let started=false;
   s.a.slice(off).forEach((v,i)=>{if(v==null||!isFinite(v))return;const X=px(i),Yv=Y(v);started?sx.lineTo(X,Yv):sx.moveTo(X,Yv);started=true});sx.stroke()})})}
function indTrendLabel(k){const c=k.closes;if(c.length<30)return null;
 const e20=indLast(indEMA(c,20)),e50=c.length>=50?indLast(indEMA(c,50)):null,r=indLast(indRSI(c,14)),m=indLast(indMACD(c).hist);
 let s=0;if(e50!=null)s+=e20>e50?35:-35;if(e20!=null)s+=c[c.length-1]>e20?25:-25;
 if(m!=null)s+=m>0?20:-20;if(r!=null)s+=r>70?-10:r<30?10:(r-50)*0.4;
 return Math.max(-100,Math.min(100,Math.round(s)))}
async function loadIndMtf(c){
 const el=$('indMtf');if(!el)return;const sym=c.symbol.toUpperCase();
 try{const parts=await Promise.allSettled([fetchIndKlines(sym,'1d'),fetchIndKlines(sym,'1w'),fetchIndKlines(sym,'1M')]);
  const labels=['روزانه','هفتگی','ماهانه'];
  const rows=parts.map((r,i)=>{if(r.status!=='fulfilled')return `<div class="row"><span>روند ${labels[i]}</span><b>داده دریافت نشد</b></div>`;
   const s=indTrendLabel(r.value);
   return `<div class="row"><span>روند ${labels[i]} (${r.value.closes.length} کندل · ${r.value.src})</span><b class="${s==null?'':cls(s)}">${s==null?'داده کافی نیست':(s>0?'+':'')+s+' '+(s>=25?'🟢 صعودی':s<=-25?'🔴 نزولی':'🟡 خنثی')}</b></div>`});
  el.innerHTML='<h4 style="margin:6px 0">🧭 روند چندتایم‌فریمی (روزانه · هفتگی · ماهانه)</h4>'+rows.join('')+
   '<p class="small">روند هفتگی و ماهانه جهت کلی بازار را نشان می‌دهد؛ برای ورود، هم‌جهت بودن تایم‌فریم‌های کوچک با هفتگی و ماهانه مطمئن‌تر است.</p>';
 }catch(e){el.innerHTML='<div class="small">روند چندتایم‌فریمی دریافت نشد.</div>'}}
async function loadIndicators(c){
 indState.coin=c;indState.sym=c.symbol.toUpperCase();
 const sum=$('indSummary'),list=$('indList');if(!sum||!list)return;
 const tfLabel=(IND_TFS.find(t=>t[0]===indTf)||[])[1]||indTf;
 sum.innerHTML='در حال دریافت کندل '+tfLabel+' و محاسبه اندیکاتورها…';list.innerHTML='';
 try{
  const k=await fetchIndKlines(indState.sym,indTf);
  if(indState.coin!==c)return;
  indState.data=k;indState.src=k.src;
  const res=computeIndicators(k);indState.summary=res;
  const verdict=res.score>=30?'🟢 جمع‌بندی: خرید':res.score<=-30?'🔴 جمع‌بندی: فروش':'🟡 جمع‌بندی: خنثی';
  const gaugePct=(res.score+100)/2;
  sum.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
    <b style="font-size:15px;color:var(--txt)">${verdict}</b>
    <span>🟢 خرید ${res.buy} · 🔴 فروش ${res.sell} · 🟡 خنثی ${res.neu}</span></div>
   <div class="meter" style="direction:ltr"><i style="width:${gaugePct}%;background:linear-gradient(90deg,#ea3943,#f5b50a,#16c784)"></i></div>
   <div class="small">امتیاز اندیکاتورها: <b style="direction:ltr">${res.score>0?'+':''}${res.score}</b> از ۱۰۰- تا ۱۰۰+ · تایم‌فریم ${tfLabel} · ${k.closes.length} کندل از ${k.src} · قیمت ${money(res.price)}${usdtToman?' · '+fmt(res.price*usdtToman,0)+' تومان':''}</div>`;
  list.innerHTML=res.items.map(i=>`<div class="indItem">
    <div class="indHead"><b>📈 ${i.name}</b>${i.ok?indSignalBadge(i.sig):'<span class="badge hold">داده کافی نیست</span>'}</div>
    <div class="indVal">${i.ok?i.value:'برای این اندیکاتور در تایم‌فریم '+tfLabel+' سابقه کندل کافی نیست.'}</div>
    <div class="small">${i.explain}</div></div>`).join('');
  drawIndCharts();attachDrawing();loadMtfMini(c);loadIndMtf(c);
  try{if(typeof pdCache!=='undefined'&&pdCache.klines){const prev=pdCache.klines[indState.sym]||{};
   pdCache.klines[indState.sym]=Object.assign(prev,{indScore:res.score,indTf:indTf,t:Date.now()})}
   localStorage.setItem('indSummary:'+indState.sym,JSON.stringify({score:res.score,tf:indTf,t:Date.now()}))}catch(e){}
 }catch(e){
  if(indState.coin!==c)return;
  sum.innerHTML='⚠️ کندل بازار برای اندیکاتورها دریافت نشد؛ اینترنت/VPN را بررسی کن و دوباره روی ارز بزن. عدد ساختگی نمایش داده نمی‌شود.';
  list.innerHTML='';const mtf=$('indMtf');if(mtf)mtf.innerHTML=''}}


// ===== نسخه ۲٫۱: نقشه حرارتی، کارمزد شبکه، رویدادها، بک‌تست، ژورنال، پشتیبان =====
let heatMode='24h';
function setHeatMode(m){heatMode=m;document.querySelectorAll('#heatSeg button').forEach(b=>b.classList.toggle('on',b.dataset.heat===m));renderHeatmap()}
function heatColor(ch){const t=Math.max(-1,Math.min(1,(ch||0)/10));
 if(t>=0)return 'rgb('+Math.round(18+30*(1-t))+','+Math.round(90+110*t)+','+Math.round(70+40*(1-t))+')';
 return 'rgb('+Math.round(110+120*(-t))+','+Math.round(45+25*(1+t))+','+Math.round(55+20*(1+t))+')'}
function renderHeatmap(){const el=$('heatMap');if(!el)return;
 if(!coins.length){el.innerHTML='<div class="loading">در حال دریافت داده بازار…</div>';return}
 const key=heatMode==='1h'?'price_change_percentage_1h_in_currency':heatMode==='7d'?'price_change_percentage_7d_in_currency':'price_change_percentage_24h_in_currency';
 const top=[...coins].filter(c=>c.market_cap>0).sort((a,b)=>b.market_cap-a.market_cap).slice(0,60);
 const total=top.reduce((a,c)=>a+Math.sqrt(c.market_cap),0);
 el.innerHTML=top.map(c=>{const ch=c[key];const w=Math.max(21,Math.min(96,Math.sqrt(c.market_cap)/total*300));
  return `<button class="heatTile" style="flex:1 1 ${w}%;background:${heatColor(ch)}" onclick="openCoin('${c.id}')" title="${escHtml(c.name)}"><b>${c.symbol.toUpperCase()}</b><span>${pct(ch)}</span><span>${money(c.current_price)}</span></button>`}).join('');
 const ht=$('heatTime');if(ht)ht.textContent='منبع: CoinGecko · اندازه خانه = ارزش بازار · رنگ = تغییر '+(heatMode==='1h'?'۱ ساعته':heatMode==='7d'?'۷ روزه':'۲۴ ساعته')+' · '+new Date().toLocaleTimeString('fa-IR')}

// ----- ⛽ کارمزد شبکه‌ها -----
async function fjPost(url,body,ms){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms||10000);
 try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:c.signal,cache:'no-store'});
  if(!r.ok)throw new Error(r.status);return await r.json()}finally{clearTimeout(t)}}
function gasLabel(v,cheap,mid){return v<=cheap?'<span class="badge buy">🟢 ارزان</span>':v<=mid?'<span class="badge hold">🟡 متوسط</span>':'<span class="badge sell">🔴 گران</span>'}
function nativePrice(sym){const c=coins.find(x=>x.symbol.toUpperCase()===sym);return c?c.current_price:null}
function costTxt(usd){if(usd==null||!isFinite(usd))return'—';return money(usd)+(usdtToman?' · '+fmt(usd*usdtToman,0)+' تومان':'')}
let gasBusy=false;
async function loadGas(manual,btn){if(gasBusy)return;gasBusy=true;if(manual)setBtnLoading(btn,true);
 const el=$('gasList'),st=$('gasStatus');
 try{
  const rpc=async url=>{const d=await fjPost(url,{jsonrpc:'2.0',id:1,method:'eth_gasPrice',params:[]},10000);
   if(!d||!d.result)throw new Error('rpc');return parseInt(d.result,16)/1e9};
  const [eth,bnb,pol,btc,tron,sol]=await Promise.allSettled([
   rpc('https://ethereum-rpc.publicnode.com'),
   rpc('https://bsc-rpc.publicnode.com'),
   rpc('https://polygon-bor-rpc.publicnode.com'),
   fj('https://mempool.space/api/v1/fees/recommended',10000),
   fj('https://api.trongrid.io/wallet/getchainparameters',10000),
   fjPost('https://solana-rpc.publicnode.com',{jsonrpc:'2.0',id:1,method:'getRecentPrioritizationFees',params:[[]]},10000)]);
  const rows=[];
  const evm=(name,sym,gwei,cheap,mid,src)=>{const px=nativePrice(sym);
   const transferUsd=px!=null?gwei*1e-9*21000*px:null,swapUsd=px!=null?gwei*1e-9*150000*px:null;
   rows.push(`<div class="gasRow"><div class="row"><span><b>${name}</b> ${gasLabel(gwei,cheap,mid)}</span><b>${fmt(gwei,gwei<1?3:2)} Gwei</b></div>
   <div class="small">هزینه تقریبی انتقال ساده: <b>${costTxt(transferUsd)}</b> · سواپ DEX تقریبی: <b>${costTxt(swapUsd)}</b><br>منبع: ${src}</div></div>`)};
  if(eth.status==='fulfilled')evm('اتریوم (Ethereum)','ETH',eth.value,5,20,'RPC عمومی اتریوم');
  if(bnb.status==='fulfilled')evm('BNB Chain','BNB',bnb.value,1,3,'RPC عمومی BNB Chain');
  if(pol.status==='fulfilled')evm('پالیگان (Polygon)','POL',pol.value,50,200,'RPC عمومی Polygon');
  if(btc.status==='fulfilled'&&btc.value){const f=btc.value,px=nativePrice('BTC');
   const usd=px!=null?(f.halfHourFee||f.fastestFee)*250*1e-8*px:null;
   rows.push(`<div class="gasRow"><div class="row"><span><b>بیت‌کوین (Bitcoin)</b> ${gasLabel(f.halfHourFee||f.fastestFee,5,20)}</span><b>${f.fastestFee} sat/vB</b></div>
   <div class="small">سریع: <b>${f.fastestFee}</b> · نیم‌ساعته: <b>${f.halfHourFee}</b> · یک‌ساعته: <b>${f.hourFee}</b> · اقتصادی: <b>${f.economyFee}</b> sat/vB<br>
   هزینه تقریبی انتقال معمولی (۲۵۰ vB با نرخ نیم‌ساعته): <b>${costTxt(usd)}</b><br>منبع: mempool.space</div></div>`)}
  if(tron.status==='fulfilled'&&tron.value.chainParameter){const cp={};tron.value.chainParameter.forEach(x=>cp[x.key]=x.value);
   const energyFee=(cp.getEnergyFee||100)/1e6,px=nativePrice('TRX');
   const usdtUsd=px!=null?65000*energyFee*px:null;
   rows.push(`<div class="gasRow"><div class="row"><span><b>ترون (Tron)</b> ${gasLabel(energyFee,0.0001,0.0003)}</span><b>${energyFee} TRX/Energy</b></div>
   <div class="small">هزینه انرژی: <b>${energyFee} TRX</b> برای هر واحد انرژی · پهنای باند رایگان روزانه محدود است.<br>
   هزینه تقریبی انتقال USDT (TRC20) بدون انرژی فریز‌شده: <b>${costTxt(usdtUsd)}</b> (تقریبی؛ با فریز کردن TRX کمتر می‌شود)<br>منبع: TronGrid</div></div>`)}
  if(sol.status==='fulfilled'&&sol.value.result&&sol.value.result.length){
   const fees=sol.value.result.map(x=>x.prioritizationFee||0).sort((a,b)=>a-b);
   const med=fees[Math.floor(fees.length/2)],px=nativePrice('SOL');
   const usd=px!=null?5000*1e-9*px:null;
   rows.push(`<div class="gasRow"><div class="row"><span><b>سولانا (Solana)</b> ${gasLabel(med,1000,50000)}</span><b>${fmt(med,0)} µLamport/CU</b></div>
   <div class="small">کارمزد پایه هر تراکنش: <b>۰٫۰۰۰۰۰۵ SOL</b> (${costTxt(usd)}) · کارمزد اولویت میانه اخیر: <b>${fmt(med,0)}</b> میکرولمپورت برای هر واحد محاسبه<br>منبع: RPC عمومی سولانا</div></div>`)}
  el.innerHTML=rows.length?rows.join(''):'<p class="small">کارمزد شبکه‌ها دریافت نشد؛ اینترنت/VPN را بررسی کن. عدد ساختگی نمایش داده نمی‌شود.</p>';
  if(st)st.textContent=rows.length?('آخرین دریافت: '+new Date().toLocaleTimeString('fa-IR')+' · هزینه‌ها تقریبی‌اند و عدد نهایی را کیف پول نشان می‌دهد.'):'';
  if(manual)toast(rows.length?'✅ کارمزد شبکه‌ها بروزرسانی شد':'⚠️ دریافت کارمزد ناموفق بود');
 }catch(e){if(manual)toast('⚠️ دریافت کارمزد ناموفق بود')}
 finally{gasBusy=false;if(manual)setBtnLoading(btn,false)}}

// ----- 🔓 رویدادها -----
function renderEvents(){const el=$('evEcon');if(!el)return;
 try{el.innerHTML=econEvents().map(e=>`<div class="econRow"><div class="et">${e.hot?'🔥':'🗓️'} ${e.name} <span class="small" style="direction:ltr">${e.en}</span></div>
  <div class="econVals"><span>انتشار تقریبی (وقت تهران): <b style="direction:rtl">${tehranTime(e.date)}</b></span>
  <span>مانده: <span class="countdown">${countdownTxt(e.date)}</span></span></div></div>`).join('')||'<p class="small">رویداد مهمی در تقویم نیست.</p>'}
 catch(e){el.innerHTML='<p class="small">تقویم رویدادها در دسترس نیست.</p>'}}
async function loadEventNews(btn){const el=$('evNews');if(!el)return;if(btn)setBtnLoading(btn,true);
 const feeds=[['CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'],['Cointelegraph','https://cointelegraph.com/rss']];
 try{for(const [name,url] of feeds){try{const d=await fj('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),15000);
   if(d.status==='ok'&&d.items&&d.items.length){
    el.innerHTML='<p class="small">منبع: '+name+' · '+new Date().toLocaleTimeString('fa-IR')+'</p>'+d.items.slice(0,12).map(it=>{
     const t=it.pubDate?new Date(it.pubDate.replace(' ','T')).toLocaleString('fa-IR'):'';
     return `<div class="newsItem" onclick="openExternal(decodeURIComponent('${enc(it.link||'')}'))"><div class="nt">${escHtml(it.title||'')}</div><div class="small">${name} · ${t}</div></div>`}).join('');
    return}}catch(e){}}
  el.innerHTML='<p class="small">دریافت تیترها ناموفق بود؛ اینترنت/VPN را بررسی کن. خبر ساختگی نمایش داده نمی‌شود.</p>'}
 finally{if(btn)setBtnLoading(btn,false)}}

// ----- 📈 بک‌تست -----
function backtestSim(closes,strategy,fee){fee=fee==null?0.001:fee;
 const n=closes.length;let cash=1,units=0,inPos=false,entry=0,trades=[],equity=[];
 const rsiS=indRSI(closes,14),ema20=indEMA(closes,20),ema50=indEMA(closes,50),mac=indMACD(closes);
 const start=strategy==='ema'?50:strategy==='macd'?35:15;
 for(let i=0;i<n;i++){const p=closes[i];
  if(i>=start&&i<n-1){
   let buy=false,sell=false;
   if(strategy==='rsi'){if(rsiS[i]!=null&&rsiS[i-1]!=null){buy=rsiS[i-1]>=30&&rsiS[i]<30;sell=rsiS[i-1]<=70&&rsiS[i]>70}}
   else if(strategy==='ema'){if(ema20[i]!=null&&ema50[i]!=null&&ema20[i-1]!=null&&ema50[i-1]!=null){
    buy=ema20[i-1]<=ema50[i-1]&&ema20[i]>ema50[i];sell=ema20[i-1]>=ema50[i-1]&&ema20[i]<ema50[i]}}
   else{if(mac.line[i]!=null&&mac.signal[i]!=null&&mac.line[i-1]!=null&&mac.signal[i-1]!=null){
    buy=mac.line[i-1]<=mac.signal[i-1]&&mac.line[i]>mac.signal[i];sell=mac.line[i-1]>=mac.signal[i-1]&&mac.line[i]<mac.signal[i]}}
   if(buy&&!inPos){units=cash*(1-fee)/p;cash=0;inPos=true;entry=p}
   else if(sell&&inPos){cash=units*p*(1-fee);trades.push({entry,exit:p,ret:(p*(1-fee))/(entry/(1-fee))-1});units=0;inPos=false}
  }
  equity.push(cash+units*p)}
 if(inPos){const p=closes[n-1];cash=units*p*(1-fee);trades.push({entry,exit:p,ret:(p*(1-fee))/(entry/(1-fee))-1,open:true});units=0;equity[n-1]=cash}
 let peak=1,maxDD=0;equity.forEach(v=>{peak=Math.max(peak,v);maxDD=Math.max(maxDD,(peak-v)/peak)});
 const wins=trades.filter(t=>t.ret>0).length;
 return{trades:trades.length,wins,winRate:trades.length?wins/trades.length*100:0,
  totalReturn:(cash-1)*100,maxDD:maxDD*100,buyHold:(closes[n-1]/closes[start]-1)*100,
  finalValue:cash*1000,list:trades}}
function populateV21(){const sel=$('btCoin');if(sel&&coins.length){const cur=sel.value;
  sel.innerHTML=coins.slice(0,120).map(c=>`<option value="${c.symbol.toUpperCase()}">${c.name} (${c.symbol.toUpperCase()})</option>`).join('');
  if(cur)sel.value=cur}}
async function runBacktest(btn){const sym=($('btCoin').value||'BTC'),tf=$('btTf').value,strategy=$('btStrategy').value;
 const out=$('btOut');setBtnLoading(btn,true);out.innerHTML='<div class="loading">در حال دریافت کندل و اجرای بک‌تست…</div>';
 try{const k=await getKlines(sym,tf,500);const r=backtestSim(k.closes,strategy,0.001);
  const stratName={rsi:'RSI (خرید زیر ۳۰، فروش بالای ۷۰)',ema:'تقاطع EMA20/EMA50',macd:'تقاطع MACD'}[strategy];
  out.innerHTML=`<div class="toolOut">📈 <b>${sym}</b> · تایم‌فریم ${tf} · ${stratName}<br>
  منبع کندل: ${k.src} · ${k.closes.length} کندل · کارمزد هر معامله ۰٫۱٪<br>
  تعداد معامله: <b>${r.trades}</b> · برد: <b>${r.wins}</b> · نرخ برد: <b>${r.winRate.toFixed(1)}٪</b><br>
  بازده کل استراتژی: <b class="${cls(r.totalReturn)}">${pct(r.totalReturn)}</b> (۱۰۰۰ دلار می‌شد <b>${money(r.finalValue)}</b>)<br>
  خرید و نگهداری در همان دوره: <b class="${cls(r.buyHold)}">${pct(r.buyHold)}</b><br>
  بیشترین افت سرمایه (Max Drawdown): <b class="down">-${r.maxDD.toFixed(1)}٪</b><br>
  ${r.list.length?r.list.slice(-8).map((t,i)=>'معامله '+(r.list.length-Math.min(8,r.list.length)+i+1)+': ورود '+money(t.entry)+' ← خروج '+money(t.exit)+' · <b class="'+cls(t.ret*100)+'">'+pct(t.ret*100)+'</b>'+(t.open?' (بسته‌شده در پایان دوره)':'')).join('<br>'):'در این دوره هیچ معامله‌ای با این استراتژی انجام نشد.'}
  <br>⚠️ گذشته آینده را تضمین نمی‌کند؛ اسلیپیج و نقدشوندگی در این شبیه‌سازی ساده نیست.</div>`;
 }catch(e){out.innerHTML='<p class="small">کندل بازار دریافت نشد؛ اینترنت/VPN را بررسی کن و دوباره تلاش کن. عدد ساختگی نمایش داده نمی‌شود.</p>'}
 finally{setBtnLoading(btn,false)}}

// ----- 📓 ژورنال معاملات -----
let journal=lsJSON('journal',[]);
function saveJournal(){lsSet('journal',journal)}
function journalStats(entries,priceMap){const lots={},realized={};let totalRealized=0,closedTrades=0,wins=0;
 const sorted=[...entries].sort((a,b)=>(a.date||'').localeCompare(b.date||'')||a.t-b.t);
 sorted.forEach(e=>{const sym=e.symbol;lots[sym]=lots[sym]||[];realized[sym]=realized[sym]||0;
  if(e.side==='buy'){lots[sym].push({amt:e.amount,price:e.price})}
  else{let remain=e.amount;
   while(remain>1e-12&&lots[sym].length){const lot=lots[sym][0];const take=Math.min(remain,lot.amt);
    const pl=take*(e.price-lot.price);realized[sym]+=pl;totalRealized+=pl;closedTrades++;if(pl>0)wins++;
    lot.amt-=take;remain-=take;if(lot.amt<=1e-12)lots[sym].shift()}
   if(remain>1e-12){const pl=remain*e.price;realized[sym]+=pl;totalRealized+=pl}}});
 let openValue=0,openCost=0;const open={};
 Object.entries(lots).forEach(([sym,ls])=>{const amt=ls.reduce((a,l)=>a+l.amt,0);
  if(amt>1e-12){const cost=ls.reduce((a,l)=>a+l.amt*l.price,0);const px=priceMap[sym];
   open[sym]={amt,avgCost:cost/amt,cost,value:px!=null?amt*px:null,pl:px!=null?amt*px-cost:null};
   openCost+=cost;if(px!=null)openValue+=amt*px}});
 return{realized,totalRealized,closedTrades,wins,winRate:closedTrades?wins/closedTrades*100:0,open,openValue,openCost,openPl:openValue-openCost}}
function addJournal(){const symbol=$('jrSymbol').value.trim().toUpperCase(),side=$('jrSide').value,
 amount=parseFloat($('jrAmount').value),price=parseFloat($('jrPrice').value),
 date=$('jrDate').value||new Date().toISOString().slice(0,10),note=$('jrNote').value.trim();
 if(!symbol||!(amount>0)||!(price>0))return toast('نماد، مقدار و قیمت معامله را درست وارد کن');
 journal.push({symbol,side,amount,price,date,note,t:Date.now()});saveJournal();renderJournal();
 toast('📓 معامله در ژورنال ثبت شد')}
function delJournal(i){journal.splice(i,1);saveJournal();renderJournal();toast('معامله از ژورنال حذف شد')}
function renderJournal(){const el=$('jrList'),sum=$('jrSummary');if(!el||!sum)return;
 const dEl=$('jrDate');if(dEl&&!dEl.value)dEl.value=new Date().toISOString().slice(0,10);
 if(!journal.length){sum.innerHTML='';el.innerHTML='<div class="favEmpty">📓 هنوز معامله‌ای در ژورنال ثبت نکرده‌ای.<br>اولین معامله‌ات را بالا ثبت کن.</div>';return}
 const priceMap={};coins.forEach(c=>priceMap[c.symbol.toUpperCase()]=c.current_price);
 const st=journalStats(journal,priceMap);
 sum.innerHTML=`<div class="toolOut">💰 سود/ضرر تحقق‌یافته: <b class="${cls(st.totalRealized)}">${money(st.totalRealized)}</b>${usdtToman?' · '+fmt(st.totalRealized*usdtToman,0)+' تومان':''}<br>
 معامله بسته‌شده: <b>${st.closedTrades}</b> · نرخ برد: <b>${st.winRate.toFixed(1)}٪</b><br>
 موقعیت باز: ارزش <b>${money(st.openValue)}</b> · سود/ضرر باز: <b class="${cls(st.openPl)}">${money(st.openPl)}</b>
 ${Object.entries(st.open).map(([sym,o])=>`<br>• ${sym}: مقدار <b>${fmt(o.amt,6)}</b> · میانگین خرید <b>${money(o.avgCost)}</b>${o.pl!=null?' · سود/ضرر باز <b class="'+cls(o.pl)+'">'+money(o.pl)+'</b>':' · قیمت فعلی ناموجود'}`).join('')}</div>`;
 el.innerHTML=[...journal].map((e,i)=>({e,i})).reverse().map(({e,i})=>
  `<div class="jItem"><div class="row"><span>${e.side==='buy'?'🟢 خرید':'🔴 فروش'} <b style="direction:ltr">${e.symbol}</b><br><small class="small">${e.date}${e.note?' · '+escHtml(e.note):''}</small></span>
   <b>${fmt(e.amount,6)} @ ${money(e.price)}<br><small>${money(e.amount*e.price)}${usdtToman?' · '+fmt(e.amount*e.price*usdtToman,0)+' تومان':''}</small></b></div>
   <button class="miniBtn" onclick="delJournal(${i})">🗑️ حذف</button></div>`).join('')}
function journalCsv(entries){const head='date,symbol,side,amount,price_usd,total_usd,note';
 const rows=entries.map(e=>[e.date,e.symbol,e.side,e.amount,e.price,(e.amount*e.price).toFixed(2),
  '"'+String(e.note||'').replace(/"/g,'""')+'"'].join(','));
 return head+'\n'+rows.join('\n')}
function exportJournalCsv(){if(!journal.length)return toast('ژورنال خالی است؛ اول معامله ثبت کن');
 shareText('📓 ژورنال معاملات کریپتوپالس (CSV)\n'+journalCsv(journal))}

// ----- 💾 پشتیبان‌گیری و بازیابی -----
const BACKUP_KEYS=['favs','watchlist','holdings','alerts','sigAlarm','pdSettings','alarmHistory','journal',
 'paper','futPaper','dailySummary','themeMode','tapVibration','alarmVibration','alarmSound','liveEnabled','liveScope','indTf','indToggles','econAlarmOn','wallets','scrPresets','chkManual','voiceAlerts','recentSearches','drawings','learnDone','quizAns','dataSaver','fontScale','fontFamily','fontPct','contrastOn','pfEquityHist','accentTheme','customAccent','bgBrightness','density','homeTab','showRail','showStats','assistantOn','portfoliosV3','activePf','goalsV3','dcaPlans','chartWidgetCoin','rebalanceTargets','crisisChecks','easyTouch','icons3d','pinnedFeats','recentFeats','adSaved','riskProfile','ttsParams','bgMode','uiAnim','fabAssistant'];
function makeBackup(){const data={};
 BACKUP_KEYS.forEach(k=>{try{const v=localStorage.getItem(k);if(v!=null)data[k]=v}catch(e){}});
 return{app:'signal',kind:'backup',version:1,appVersion:'5.7',createdAt:new Date().toISOString(),data}}
function validateBackup(obj){if(!obj||typeof obj!=='object')return'متن پشتیبان معتبر نیست';
 if(obj.app!=='signal'||obj.kind!=='backup'||!obj.data||typeof obj.data!=='object')return'این متن، پشتیبان برنامه «کریپتوپالس» نیست';
 const keys=Object.keys(obj.data).filter(k=>BACKUP_KEYS.includes(k));
 if(!keys.length)return'داده قابل بازیابی در پشتیبان پیدا نشد';
 for(const k of keys){if(typeof obj.data[k]!=='string')return'داده پشتیبان خراب است ('+k+')'}
 return null}
function exportBackup(){shareText(JSON.stringify(makeBackup()));toast('💾 پشتیبان ساخته شد؛ آن را در جای امن نگه دار')}
async function copyBackup(){await copyText(JSON.stringify(makeBackup()))}
function importBackup(){const txt=($('backupIn').value||'').trim();
 if(!txt)return toast('اول متن پشتیبان را بچسبان');
 let obj;try{obj=JSON.parse(txt)}catch(e){return toast('⚠️ متن پشتیبان معتبر نیست (JSON خراب است)')}
 const err=validateBackup(obj);if(err)return toast('⚠️ '+err);
 let n=0;BACKUP_KEYS.forEach(k=>{if(obj.data[k]!=null){try{localStorage.setItem(k,obj.data[k]);n++}catch(e){}}});
 toast('♻️ بازیابی انجام شد ('+n+' بخش)؛ برنامه دوباره بارگذاری می‌شود…');
 setTimeout(()=>location.reload(),1200)}


// ===== نسخه ۲٫۲: معامله آزمایشی + امنیت توکن + اسکنر DEX + خلاصه روزانه + دفتر سفارش + همبستگی + فیوچرز تستی =====
function priceOfSym(sym){const c=coins.find(x=>x.symbol.toUpperCase()===sym);return c?c.current_price:null}
function coinOptions(sel,limit){const el=$(sel);if(!el||!coins.length)return;const cur=el.value;
 el.innerHTML=coins.slice(0,limit||120).map(c=>'<option value="'+c.symbol.toUpperCase()+'">'+c.name+' ('+c.symbol.toUpperCase()+')</option>').join('');
 if(cur)el.value=cur}
// ----- 🧪 معامله آزمایشی اسپات -----
let paper=lsJSON('paper',null)||{cash:10000,positions:{},history:[],realized:0};
function savePaper(){lsSet('paper',paper)}
function paperApply(st,side,sym,usd,price){
 if(!price||price<=0)return{ok:false,msg:'قیمت این ارز در دسترس نیست'};
 if(!usd||usd<=0)return{ok:false,msg:'مبلغ معامله را وارد کن'};
 const feeRate=0.001;
 if(side==='buy'){
  if(usd>st.cash)return{ok:false,msg:'موجودی مجازی کافی نیست (موجودی: '+money(st.cash)+')'};
  const fee=usd*feeRate,qty=(usd-fee)/price;
  const p=st.positions[sym]||{qty:0,avg:0};
  p.avg=(p.avg*p.qty+usd)/(p.qty+qty);p.qty+=qty;st.positions[sym]=p;st.cash-=usd;
  st.history.unshift({t:Date.now(),side,sym,usd,qty,price,fee,pl:null});
  return{ok:true,msg:'🟢 خرید آزمایشی '+sym+': '+fmt(qty,6)+' عدد با '+money(usd)+' انجام شد'};
 }
 const p=st.positions[sym];
 if(!p||p.qty<=0)return{ok:false,msg:'از '+sym+' در حساب آزمایشی نداری که بفروشی'};
 const qtySell=Math.min(p.qty,usd/price),gross=qtySell*price,fee=gross*feeRate,proceeds=gross-fee;
 const pl=proceeds-qtySell*p.avg;
 st.cash+=proceeds;st.realized=(st.realized||0)+pl;p.qty-=qtySell;
 if(p.qty<1e-12)delete st.positions[sym];
 st.history.unshift({t:Date.now(),side,sym,usd:proceeds,qty:qtySell,price,fee,pl});
 return{ok:true,msg:'🔴 فروش آزمایشی '+sym+': '+fmt(qtySell,6)+' عدد · سود/ضرر: '+money(pl)};
}
function paperTradeUI(side){
 const sym=$('ppCoin').value,usd=parseFloat($('ppUsd').value),price=priceOfSym(sym);
 const r=paperApply(paper,side,sym,usd,price);
 if(r.ok){paper.history=paper.history.slice(0,100);savePaper();renderPaper()}
 toast(r.msg);
}
function paperQuick(sym,side){gotoTab('paper');coinOptions('ppCoin');$('ppCoin').value=sym;
 toast(side==='buy'?'🧪 مبلغ خرید آزمایشی '+sym+' را وارد و دکمه خرید را بزن':'🧪 مبلغ فروش آزمایشی '+sym+' را وارد و دکمه فروش را بزن')}
function resetPaper(){
 if(!resetPaper.armed){resetPaper.armed=true;toast('⚠️ برای ریست حساب آزمایشی، دوباره دکمه ریست را بزن');
  setTimeout(()=>resetPaper.armed=false,4000);return}
 resetPaper.armed=false;paper={cash:10000,positions:{},history:[],realized:0};savePaper();renderPaper();
 toast('♻️ حساب آزمایشی ریست شد: ۱۰٬۰۰۰ تتر مجازی')}
function renderPaper(){
 const sum=$('paperSummary');if(!sum)return;coinOptions('ppCoin');
 let posVal=0,openPl=0;
 const rows=Object.entries(paper.positions).map(([sym,p])=>{
  const px=priceOfSym(sym),val=px?p.qty*px:null,pl=px?val-p.qty*p.avg:null;
  if(val!=null){posVal+=val;openPl+=pl}
  return '<div class="row"><span><b style="direction:ltr">'+sym+'</b> · مقدار '+fmt(p.qty,6)+'<br><small class="small">میانگین خرید '+money(p.avg)+(px?' · قیمت فعلی '+money(px):' · قیمت ناموجود')+'</small></span>'+
  '<b>'+(val!=null?money(val)+(usdtToman?'<br><small>'+fmt(val*usdtToman,0)+' تومان</small>':''):'—')+
  (pl!=null?'<br><small class="'+cls(pl)+'">سود/ضرر باز '+money(pl)+'</small>':'')+'</b></div>'}).join('');
 const total=paper.cash+posVal,totalPl=total-10000;
 sum.innerHTML='<div class="toolOut">💵 موجودی نقد مجازی: <b>'+money(paper.cash)+'</b>'+(usdtToman?' · '+fmt(paper.cash*usdtToman,0)+' تومان':'')+
 '<br>📦 ارزش موقعیت‌ها: <b>'+money(posVal)+'</b> · سود/ضرر باز: <b class="'+cls(openPl)+'">'+money(openPl)+'</b>'+
 '<br>🏦 ارزش کل حساب آزمایشی: <b>'+money(total)+'</b> · سود/ضرر کل از شروع: <b class="'+cls(totalPl)+'">'+money(totalPl)+' ('+pct(totalPl/100)+')</b>'+
 '<br>✅ سود/ضرر تحقق‌یافته فروش‌ها: <b class="'+cls(paper.realized||0)+'">'+money(paper.realized||0)+'</b></div>';
 $('paperPositions').innerHTML='<h4>📦 موقعیت‌های باز آزمایشی</h4>'+(rows||'<p class="small">هنوز خرید آزمایشی نکرده‌ای.</p>');
 $('paperHistory').innerHTML='<h4>🧾 تاریخچه معاملات آزمایشی</h4>'+(paper.history.length?paper.history.slice(0,20).map(h=>
  '<div class="row"><span>'+(h.side==='buy'?'🟢 خرید':'🔴 فروش')+' <b style="direction:ltr">'+h.sym+'</b><br><small class="small">'+new Date(h.t).toLocaleString('fa-IR')+'</small></span>'+
  '<b>'+fmt(h.qty,6)+' @ '+money(h.price)+'<br><small>'+money(h.usd)+(h.pl!=null?' · سود/ضرر <span class="'+cls(h.pl)+'">'+money(h.pl)+'</span>':'')+'</small></b></div>').join('')
  :'<p class="small">معامله‌ای ثبت نشده است.</p>');
}
// ----- 🎯 فیوچرز تستی (لانگ/شورت آموزشی) -----
let futPaper=lsJSON('futPaper',null)||{cash:10000,positions:[],history:[],realized:0,wins:0,losses:0};
function saveFutPaper(){lsSet('futPaper',futPaper)}
function futLiqPrice(entry,lev,side){ // تقریبی، حاشیه نگهداری ۰٫۵٪
 return side==='long'?entry*(1-1/lev+0.005):entry*(1+1/lev-0.005)}
function futOpen(st,side,sym,margin,lev,price,stop,target,mode){
 if(!price||price<=0)return{ok:false,msg:'قیمت فیوچرز این ارز در دسترس نیست'};
 if(!margin||margin<=0)return{ok:false,msg:'مبلغ مارجین را وارد کن'};
 if(margin>st.cash)return{ok:false,msg:'موجودی مجازی فیوچرز کافی نیست (موجودی: '+money(st.cash)+')'};
 lev=Math.max(1,Math.min(20,lev||1));
 const notional=margin*lev,qty=notional/price,fee=notional*0.0005;
 const pos={id:Date.now()+Math.random(),side,sym,margin,lev,qty,entry:price,stop:stop||null,target:target||null,
  mode:mode||'isolated',liq:futLiqPrice(price,lev,side),fee,t:Date.now(),fundingPaid:0};
 st.cash-=margin+fee;st.positions.unshift(pos);
 return{ok:true,pos,msg:(side==='long'?'🟢 لانگ':'🔴 شورت')+' تستی '+sym+' با اهرم '+lev+'× باز شد · قیمت لیکویید تقریبی: '+money(pos.liq)};
}
function futPnl(pos,price){
 const dir=pos.side==='long'?1:-1;
 return (price-pos.entry)*pos.qty*dir;
}
function futClose(st,id,price,reason){
 const i=st.positions.findIndex(p=>String(p.id)===String(id));
 if(i<0)return{ok:false,msg:'موقعیت پیدا نشد'};
 const pos=st.positions[i];
 const liquidated=reason==='liq';
 let pnl=liquidated?-pos.margin:futPnl(pos,price);
 const fee=liquidated?0:pos.qty*price*0.0005;
 pnl-=fee+(pos.fundingPaid||0);
 const back=Math.max(0,pos.margin+pnl);
 st.cash+=back;st.realized=(st.realized||0)+pnl;
 if(pnl>=0)st.wins=(st.wins||0)+1;else st.losses=(st.losses||0)+1;
 st.positions.splice(i,1);
 st.history.unshift({t:Date.now(),side:pos.side,sym:pos.sym,lev:pos.lev,entry:pos.entry,exit:price,margin:pos.margin,pnl,reason:reason||'manual'});
 st.history=st.history.slice(0,100);
 return{ok:true,pnl,msg:(liquidated?'💥 موقعیت '+pos.sym+' لیکویید شد! ':'موقعیت '+pos.sym+' بسته شد · ')+'سود/ضرر: '+money(pnl)};
}
function futPriceOf(sym){const f=futures[sym+'USDT'];return f&&f.price?f.price:priceOfSym(sym)}
function futTradeUI(side){
 const sym=$('fpCoin').value,margin=parseFloat($('fpMargin').value),lev=parseInt($('fpLev').value)||1;
 const stop=parseFloat($('fpStop').value)||null,target=parseFloat($('fpTarget').value)||null;
 const mode=$('fpMode').value,price=futPriceOf(sym);
 if(lev>=10&&!futTradeUI.warned){futTradeUI.warned=true;
  toast('⚠️ اهرم '+lev+'× خیلی پرریسک است؛ حرکت '+fmt(100/lev,1)+'٪ برعکس یعنی لیکویید. برای تأیید دوباره بزن');return}
 futTradeUI.warned=false;
 const r=futOpen(futPaper,side,sym,margin,lev,price,stop,target,mode);
 if(r.ok){saveFutPaper();renderFutPaper()}
 toast(r.msg);
}
function futQuick(sym,side){gotoTab('futures');coinOptions('fpCoin');$('fpCoin').value=sym;
 const el=$('futPaperBox');if(el)setTimeout(()=>el.scrollIntoView({behavior:'smooth'}),300);
 toast('🎯 معامله تستی '+(side==='long'?'لانگ':'شورت')+' '+sym+': مارجین و اهرم را انتخاب و دکمه را بزن')}
function futCloseUI(id){const pos=futPaper.positions.find(p=>String(p.id)===String(id));if(!pos)return;
 const r=futClose(futPaper,id,futPriceOf(pos.sym)||pos.entry,'manual');
 saveFutPaper();renderFutPaper();toast(r.msg)}
function resetFutPaper(){
 if(!resetFutPaper.armed){resetFutPaper.armed=true;toast('⚠️ برای ریست حساب فیوچرز تستی، دوباره دکمه ریست را بزن');
  setTimeout(()=>resetFutPaper.armed=false,4000);return}
 resetFutPaper.armed=false;futPaper={cash:10000,positions:[],history:[],realized:0,wins:0,losses:0};
 saveFutPaper();renderFutPaper();toast('♻️ حساب فیوچرز تستی ریست شد: ۱۰٬۰۰۰ تتر مجازی')}
function checkFutPaper(){
 if(!futPaper.positions.length)return;
 let changed=false;
 [...futPaper.positions].forEach(pos=>{
  const px=futPriceOf(pos.sym);if(!px)return;
  const dir=pos.side==='long'?1:-1;
  // فاندینگ تقریبی هر ۸ ساعت
  const f=futures[pos.sym+'USDT'];
  if(f&&f.funding!=null){
   const periods=Math.floor((Date.now()-pos.t)/28800000);
   const due=periods-(pos.fundingPeriods||0);
   if(due>0){const cost=pos.qty*px*f.funding*dir*due;pos.fundingPaid=(pos.fundingPaid||0)+cost;pos.fundingPeriods=periods;changed=true}
  }
  let reason=null;
  if((pos.side==='long'&&px<=pos.liq)||(pos.side==='short'&&px>=pos.liq))reason='liq';
  else if(pos.stop&&((pos.side==='long'&&px<=pos.stop)||(pos.side==='short'&&px>=pos.stop)))reason='stop';
  else if(pos.target&&((pos.side==='long'&&px>=pos.target)||(pos.side==='short'&&px<=pos.target)))reason='target';
  if(reason){const r=futClose(futPaper,pos.id,px,reason);changed=true;
   deliverAlarm({kind:reason==='liq'?'dump':(r.pnl>=0?'buy':'sell'),symbol:pos.sym,coinId:null,price:px,
    title:reason==='liq'?'💥 لیکویید شد (تستی)':reason==='stop'?'🛑 حد ضرر خورد (تستی)':'🎯 حد سود خورد (تستی)',
    body:r.msg+'\nاین معامله تستی و آموزشی بود؛ پول واقعی نبود.'})}
 });
 if(changed){saveFutPaper();renderFutPaper()}
}
function renderFutPaper(){
 const sum=$('futPaperSummary');if(!sum)return;coinOptions('fpCoin');
 let openPl=0,marginUsed=0;
 const rows=futPaper.positions.map(pos=>{
  const px=futPriceOf(pos.sym),pl=px?futPnl(pos,px)-(pos.fundingPaid||0):null;
  if(pl!=null)openPl+=pl;marginUsed+=pos.margin;
  const roe=pl!=null?pl/pos.margin*100:null;
  return '<div class="pool"><div class="t">'+(pos.side==='long'?'🟢 لانگ':'🔴 شورت')+' '+pos.sym+' · اهرم '+pos.lev+'× · '+(pos.mode==='cross'?'کراس':'ایزوله')+'</div>'+
  '<div class="small">ورود: <b>'+money(pos.entry)+'</b>'+(px?' · قیمت فعلی: <b>'+money(px)+'</b>':'')+
  '<br>مارجین: <b>'+money(pos.margin)+'</b> · حجم موقعیت: <b>'+money(pos.qty*pos.entry)+'</b> · مقدار: '+fmt(pos.qty,6)+
  '<br>💥 قیمت لیکویید تقریبی: <b class="down">'+money(pos.liq)+'</b>'+(pos.stop?' · 🛑 حد ضرر: <b>'+money(pos.stop)+'</b>':'')+(pos.target?' · 🎯 حد سود: <b>'+money(pos.target)+'</b>':'')+
  ((pos.fundingPaid)?'<br>هزینه فاندینگ پرداخت‌شده: '+money(pos.fundingPaid):'')+
  '<br>سود/ضرر باز: '+(pl!=null?'<b class="'+cls(pl)+'">'+money(pl)+' ('+pct(roe)+')</b>'+(usdtToman?' · '+fmt(pl*usdtToman,0)+' تومان':''):'ناموجود')+
  '</div><button class="btn btnDanger" onclick="futCloseUI(\''+pos.id+'\')">✖ بستن موقعیت</button></div>'}).join('');
 const equity=futPaper.cash+marginUsed+openPl,totalPl=equity-10000;
 const closed=(futPaper.wins||0)+(futPaper.losses||0);
 sum.innerHTML='<div class="toolOut">💵 موجودی آزاد مجازی: <b>'+money(futPaper.cash)+'</b> · مارجین درگیر: <b>'+money(marginUsed)+'</b>'+
 '<br>📦 سود/ضرر باز: <b class="'+cls(openPl)+'">'+money(openPl)+'</b> · ارزش کل حساب تستی: <b>'+money(equity)+'</b>'+(usdtToman?' · '+fmt(equity*usdtToman,0)+' تومان':'')+
 '<br>سود/ضرر کل از شروع: <b class="'+cls(totalPl)+'">'+money(totalPl)+'</b> · تحقق‌یافته: <b class="'+cls(futPaper.realized||0)+'">'+money(futPaper.realized||0)+'</b>'+
 (closed?'<br>🏆 نرخ برد: <b>'+fmt((futPaper.wins||0)/closed*100,1)+'٪</b> ('+(futPaper.wins||0)+' برد / '+(futPaper.losses||0)+' باخت)':'')+'</div>';
 $('futPaperPositions').innerHTML='<h4>📦 موقعیت‌های باز فیوچرز تستی</h4>'+(rows||'<p class="small">موقعیت بازی نداری؛ از بالا لانگ یا شورت تستی باز کن.</p>');
 $('futPaperHistory').innerHTML='<h4>🧾 تاریخچه فیوچرز تستی</h4>'+(futPaper.history.length?futPaper.history.slice(0,20).map(h=>
  '<div class="row"><span>'+(h.side==='long'?'🟢 لانگ':'🔴 شورت')+' <b style="direction:ltr">'+h.sym+'</b> · '+h.lev+'×'+
  (h.reason==='liq'?' · 💥 لیکویید':h.reason==='stop'?' · 🛑 حد ضرر':h.reason==='target'?' · 🎯 حد سود':'')+
  '<br><small class="small">'+new Date(h.t).toLocaleString('fa-IR')+' · ورود '+money(h.entry)+' ← خروج '+money(h.exit)+'</small></span>'+
  '<b class="'+cls(h.pnl)+'">'+money(h.pnl)+'</b></div>').join('')
  :'<p class="small">هنوز معامله فیوچرز تستی بسته نشده است.</p>');
}
// ----- 🛡️ بررسی امنیت توکن -----
const SF_CHAINS={ethereum:{gp:'1',hp:1,dex:'ethereum'},bsc:{gp:'56',hp:56,dex:'bsc'},polygon:{gp:'137',hp:137,dex:'polygon'},
 arbitrum:{gp:'42161',hp:42161,dex:'arbitrum'},optimism:{gp:'10',hp:10,dex:'optimism'},base:{gp:'8453',hp:8453,dex:'base'},
 avalanche:{gp:'43114',hp:43114,dex:'avalanche'},solana:{gp:'solana',hp:null,dex:'solana'},tron:{gp:null,hp:null,dex:'tron'}};
const PLAT_TO_CHAIN={'ethereum':'ethereum','binance-smart-chain':'bsc','polygon-pos':'polygon','arbitrum-one':'arbitrum',
 'optimistic-ethereum':'optimism','optimism':'optimism','base':'base','avalanche':'avalanche','solana':'solana','tron':'tron','bsc':'bsc','eth':'ethereum','polygon':'polygon','arbitrum':'arbitrum'};
function parseSafety(gp,hp,pairs){
 let score=100;const rows=[];
 const add=(label,val,deduct)=>{rows.push({label,val});score-=deduct||0};
 if(gp){
  const yn=v=>v==='1'?'بله ⚠️':v==='0'?'خیر ✅':'نامشخص';
  if(gp.is_honeypot!=null)add('هانی‌پات (نمی‌شود فروخت)',yn(gp.is_honeypot),gp.is_honeypot==='1'?60:0);
  if(gp.buy_tax!=null&&gp.buy_tax!=='')add('مالیات خرید',fmt(parseFloat(gp.buy_tax)*100,2)+'٪',parseFloat(gp.buy_tax)>0.1?20:parseFloat(gp.buy_tax)>0.03?8:0);
  if(gp.sell_tax!=null&&gp.sell_tax!=='')add('مالیات فروش',fmt(parseFloat(gp.sell_tax)*100,2)+'٪',parseFloat(gp.sell_tax)>0.1?25:parseFloat(gp.sell_tax)>0.03?8:0);
  if(gp.is_mintable!=null)add('قابلیت چاپ توکن جدید (Mint)',yn(gp.is_mintable),gp.is_mintable==='1'?15:0);
  if(gp.is_open_source!=null)add('کد قرارداد متن‌باز',gp.is_open_source==='1'?'بله ✅':'خیر ⚠️',gp.is_open_source==='1'?0:15);
  if(gp.is_proxy!=null)add('قرارداد پروکسی (قابل تغییر)',yn(gp.is_proxy),gp.is_proxy==='1'?8:0);
  if(gp.hidden_owner!=null)add('مالک پنهان',yn(gp.hidden_owner),gp.hidden_owner==='1'?20:0);
  if(gp.can_take_back_ownership!=null)add('پس گرفتن مالکیت توسط سازنده',yn(gp.can_take_back_ownership),gp.can_take_back_ownership==='1'?15:0);
  if(gp.selfdestruct!=null)add('قابلیت خودتخریبی قرارداد',yn(gp.selfdestruct),gp.selfdestruct==='1'?15:0);
  if(gp.owner_address)add('آدرس مالک قرارداد',gp.owner_address==='0x0000000000000000000000000000000000000000'?'سوخته/بدون مالک ✅':gp.owner_address,
   gp.owner_address==='0x0000000000000000000000000000000000000000'?0:5);
  if(gp.holder_count)add('تعداد هولدر',fmt(parseInt(gp.holder_count),0),parseInt(gp.holder_count)<100?10:0);
  if(Array.isArray(gp.lp_holders)&&gp.lp_holders.length){
   const locked=gp.lp_holders.filter(h=>h.is_locked===1).reduce((a,h)=>a+(parseFloat(h.percent)||0),0);
   add('نقدینگی قفل‌شده (LP)',fmt(locked*100,1)+'٪',locked<0.5?10:0);
  }
 }
 if(hp&&hp.honeypotResult){
  add('تست فروش Honeypot.is',hp.honeypotResult.isHoneypot?'هانی‌پات است 🚨':'قابل فروش ✅',hp.honeypotResult.isHoneypot?50:0);
  if(hp.simulationResult){
   if(hp.simulationResult.buyTax!=null)add('مالیات خرید (شبیه‌سازی)',fmt(hp.simulationResult.buyTax,2)+'٪',hp.simulationResult.buyTax>10?15:0);
   if(hp.simulationResult.sellTax!=null)add('مالیات فروش (شبیه‌سازی)',fmt(hp.simulationResult.sellTax,2)+'٪',hp.simulationResult.sellTax>10?15:0);
  }
 }
 if(pairs&&pairs.length){
  const best=[...pairs].sort((a,b)=>((b.liquidity&&b.liquidity.usd)||0)-((a.liquidity&&a.liquidity.usd)||0))[0];
  const liq=(best.liquidity&&best.liquidity.usd)||0;
  add('بیشترین نقدینگی استخر (DexScreener)',money(liq)+' · '+best.dexId+' · '+best.chainId,liq<10000?20:liq<50000?8:0);
  if(best.pairCreatedAt){const days=Math.floor((Date.now()-best.pairCreatedAt)/86400000);
   add('عمر قدیمی‌ترین استخر اصلی',days+' روز',days<7?12:days<30?5:0)}
 }else add('استخر DEX در DexScreener','پیدا نشد ⚠️',10);
 score=Math.max(0,Math.min(100,Math.round(score)));
 const level=score>=80?'🟢 کم‌ریسک‌تر':score>=55?'🟡 ریسک متوسط':score>=30?'🟠 پرریسک':'🔴 خیلی پرریسک / مشکوک';
 return{score,level,rows};
}
async function checkSafety(addr,chainKey){
 const ch=SF_CHAINS[chainKey]||SF_CHAINS.ethereum;
 const jobs=[];
 jobs.push(ch.gp?fj('https://api.gopluslabs.io/api/v1/token_security/'+ch.gp+'?contract_addresses='+encodeURIComponent(addr),15000):Promise.reject(new Error('no gp')));
 jobs.push(ch.hp?fj('https://api.honeypot.is/v2/IsHoneypot?address='+encodeURIComponent(addr)+'&chainID='+ch.hp,15000):Promise.reject(new Error('no hp')));
 jobs.push(fj('https://api.dexscreener.com/latest/dex/tokens/'+encodeURIComponent(addr),15000));
 const [g,h,d]=await Promise.allSettled(jobs);
 let gp=null;
 if(g.status==='fulfilled'&&g.value.result){const k=Object.keys(g.value.result)[0];gp=g.value.result[k]}
 const hp=h.status==='fulfilled'?h.value:null;
 const pairs=d.status==='fulfilled'?(d.value.pairs||[]).filter(p=>p.chainId===ch.dex||true):[];
 return{result:parseSafety(gp,hp,pairs),sources:{goplus:!!gp,honeypot:!!hp,dex:pairs.length}};
}
async function runSafety(btn){
 const addr=($('sfAddr').value||'').trim(),chain=$('sfChain').value;
 if(!addr)return toast('آدرس کانترکت را وارد کن');
 setBtnLoading(btn,true);$('sfOut').innerHTML='<div class="loading">در حال بررسی امنیت توکن…</div>';
 try{
  const{result,sources}=await checkSafety(addr,chain);
  $('sfOut').innerHTML='<div class="toolOut">🛡️ امتیاز امنیت: <b>'+result.score+' از ۱۰۰</b> · '+result.level+
  '<div class="meter"><i class="'+(result.score>=55?'mp':'md')+'" style="width:'+result.score+'%"></i></div>'+
  result.rows.map(r=>'<div class="row"><span>'+r.label+'</span><b style="direction:ltr;text-align:left;word-break:break-all">'+escHtml(r.val)+'</b></div>').join('')+
  '<p class="small">منابع پاسخ‌داده: '+(sources.goplus?'GoPlus ✅':'GoPlus ❌ ناموجود')+' · '+(sources.honeypot?'Honeypot.is ✅':'Honeypot.is ❌ ناموجود')+
  ' · DexScreener: '+sources.dex+' استخر. بخش ناموجود یعنی داده‌ای برنگشت، نه اینکه امن است. این بررسی جای تحقیق خودت را نمی‌گیرد؛ اول با مبلغ خیلی کم تست خرید و فروش کن.</p></div>'+
  copyBtns(chain+'\n'+addr);
 }catch(e){$('sfOut').innerHTML='<p class="small">بررسی ناموفق بود؛ آدرس و شبکه و اینترنت را بررسی کن.</p>'}
 finally{setBtnLoading(btn,false)}
}
function safetyFromDetail(plat,addr){
 closeModal();gotoTab('safety');
 const key=PLAT_TO_CHAIN[plat];if(key)$('sfChain').value=key;
 $('sfAddr').value=addr;runSafety(null);
}
// ----- 🔎 اسکنر جفت‌ارزهای جدید DEX -----
let newPairsCache=null;
async function loadNewPairs(btn){
 setBtnLoading(btn,true);$('npList').innerHTML='<div class="loading">در حال دریافت جفت‌ارزهای جدید…</div>';
 const chainSel=$('npChain').value,minLiq=parseFloat($('npMinLiq').value)||0;
 const nets=chainSel==='all'?['eth','bsc','solana','base']:[chainSel];
 const jobs=nets.map(n=>fj('https://api.geckoterminal.com/api/v2/networks/'+n+'/new_pools?page=1',15000)
  .then(d=>({net:n,pools:d.data||[]})).catch(()=>({net:n,pools:[]})));
 jobs.push(fj('https://api.dexscreener.com/token-profiles/latest/v1',15000).catch(()=>[]));
 const res=await Promise.all(jobs);
 const profiles=res.pop();
 let pools=[];
 res.forEach(({net,pools:ps})=>ps.forEach(p=>{
  const a=p.attributes||{};
  const baseId=p.relationships&&p.relationships.base_token&&p.relationships.base_token.data?p.relationships.base_token.data.id:'';
  pools.push({net,name:a.name||'—',addr:a.address,baseAddr:baseId.includes('_')?baseId.split('_').slice(1).join('_'):'',
   price:parseFloat(a.base_token_price_usd),liq:parseFloat(a.reserve_in_usd),
   vol:a.volume_usd?parseFloat(a.volume_usd.h24):null,
   chg:a.price_change_percentage?parseFloat(a.price_change_percentage.h24):null,
   created:a.pool_created_at?new Date(a.pool_created_at).getTime():null});
 }));
 pools=pools.filter(p=>!isNaN(p.liq)&&p.liq>=minLiq)
  .sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,30);
 newPairsCache=pools;
 const ageTxt=t=>{if(!t)return'نامشخص';const m=Math.floor((Date.now()-t)/60000);
  return m<60?m+' دقیقه':m<1440?Math.floor(m/60)+' ساعت':Math.floor(m/1440)+' روز'};
 let html=pools.length?pools.map(p=>
  '<div class="pool"><div class="t">'+escHtml(p.name)+' <span class="small">('+p.net+')</span></div>'+
  '<div class="small">عمر استخر: <b>'+ageTxt(p.created)+'</b> · قیمت: <b>'+money(p.price)+'</b>'+(usdtToman&&p.price?' · '+fmt(p.price*usdtToman,0)+' تومان':'')+
  ' · تغییر ۲۴ساعته: <span class="'+cls(p.chg)+'">'+pct(p.chg)+'</span><br>'+
  'نقدینگی: <b>'+money(p.liq)+'</b>'+(p.liq<10000?' ⚠️ خیلی کم':'')+' · حجم ۲۴ساعته: <b>'+money(p.vol)+'</b><br>'+
  (p.baseAddr?'کانترکت توکن: <span style="direction:ltr;display:inline-block;word-break:break-all">'+escHtml(p.baseAddr)+'</span>'+copyBtns(p.net+'\n'+p.baseAddr)+
   '<button class="miniBtn" onclick="safetyFromDetail(\''+({eth:'ethereum',bsc:'binance-smart-chain',solana:'solana',base:'base'}[p.net]||'ethereum')+'\',\''+p.baseAddr+'\')">🛡️ بررسی امنیت</button><br>':'')+
  tradeBtn('https://www.geckoterminal.com/'+p.net+'/pools/'+p.addr,'دیدن استخر در GeckoTerminal')+'</div></div>').join('')
  :'<p class="small">با این فیلترها جفت‌ارز جدیدی پیدا نشد؛ حداقل نقدینگی را کمتر کن.</p>';
 if(Array.isArray(profiles)&&profiles.length){
  html+='<h4>🆕 تازه‌ترین توکن‌های معرفی‌شده در DexScreener</h4>'+profiles.slice(0,10).map(pr=>
   '<div class="pool"><div class="t">'+escHtml(pr.chainId)+' · <span style="direction:ltr">'+escHtml(String(pr.tokenAddress||'').slice(0,18))+'…</span></div>'+
   '<div class="small">'+escHtml(String(pr.description||'').slice(0,140))+'<br>'+
   'کانترکت: <span style="direction:ltr;display:inline-block;word-break:break-all">'+escHtml(pr.tokenAddress||'')+'</span>'+copyBtns(pr.chainId+'\n'+pr.tokenAddress)+
   '<button class="miniBtn" onclick="safetyFromDetail(\''+escHtml(pr.chainId)+'\',\''+escHtml(pr.tokenAddress||'')+'\')">🛡️ بررسی امنیت</button><br>'+
   tradeBtn(pr.url,'دیدن در DexScreener')+'</div></div>').join('');
 }
 $('npList').innerHTML=html+'<p class="small">منبع: GeckoTerminal و DexScreener · ⚠️ توکن جدید یعنی ریسک بسیار بالا؛ قبل از هر خرید امنیت کانترکت را بررسی کن و فقط با مبلغی وارد شو که از دست دادنش برایت مهم نیست.</p>';
 setBtnLoading(btn,false);
}
// ----- 📰 خلاصه روزانه بازار -----
let dailySettings=lsJSON('dailySummary',{on:false,time:'09:00',lastFired:''});
function saveDailySettings(){
 dailySettings.on=$('dailyOn').checked;dailySettings.time=$('dailyTime').value||'09:00';
 lsSet('dailySummary',dailySettings);
 toast(dailySettings.on?'📰 اعلان خلاصه روزانه ساعت '+dailySettings.time+' فعال شد':'📰 اعلان خلاصه روزانه خاموش شد');
 if(dailySettings.on&&window.Android&&Android.requestNotify)Android.requestNotify();
}
function refreshDailyUI(){if($('dailyOn'))$('dailyOn').checked=!!dailySettings.on;
 if($('dailyTime'))$('dailyTime').value=dailySettings.time||'09:00'}
function buildDailySummary(){
 if(!coins.length)return null;
 const btc=coins.find(c=>c.symbol==='btc'),eth=coins.find(c=>c.symbol==='eth');
 const lines=[];
 const today=new Date().toLocaleDateString('fa-IR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 lines.push('📰 خلاصه روزانه بازار کریپتو · '+today);
 if(btc)lines.push('₿ بیت‌کوین: '+money(btc.current_price)+(usdtToman?' · '+fmt(btc.current_price*usdtToman,0)+' تومان':'')+' · تغییر ۲۴ساعته '+pct(btc.price_change_percentage_24h_in_currency));
 if(eth)lines.push('Ξ اتریوم: '+money(eth.current_price)+' · تغییر ۲۴ساعته '+pct(eth.price_change_percentage_24h_in_currency));
 if(globalData)lines.push('👑 دامیننس بیت‌کوین: '+globalData.market_cap_percentage.btc.toFixed(2)+'٪ · ارزش کل بازار: '+money(globalData.total_market_cap.usd));
 const ud=typeof usdtDomData==='function'?usdtDomData():null;
 if(ud)lines.push('💵 دامیننس تتر: '+ud.dom.toFixed(2)+'٪'+(ud.chg24!=null?' · تغییر ۲۴ساعته '+(ud.chg24>=0?'+':'')+ud.chg24.toFixed(2)+' واحد٪':'')+(ud.dom>5?' (پول سمت امن؛ احتیاط)':''));
 if(fearVal!=null)lines.push('😱 شاخص ترس و طمع: '+fearVal+' از ۱۰۰ ('+(fearVal<25?'ترس شدید':fearVal<45?'ترس':fearVal<55?'خنثی':fearVal<75?'طمع':'طمع شدید')+')');
 if(usdtToman)lines.push('💲 تتر به تومان: '+fmt(usdtToman,0)+' تومان');
 if(metals)lines.push('🥇 طلای جهانی: '+money(metals.gold)+' هر انس'+(metals.silver?' · نقره: '+money(metals.silver):''));
 const movers=[...coins].filter(c=>c.market_cap>1e8).sort((a,b)=>(b.price_change_percentage_24h_in_currency||0)-(a.price_change_percentage_24h_in_currency||0));
 if(movers.length)lines.push('🔥 بیشترین رشد ۲۴ساعته: '+movers.slice(0,3).map(c=>c.symbol.toUpperCase()+' '+pct(c.price_change_percentage_24h_in_currency)).join(' · ')+
  '\n📉 بیشترین ریزش: '+movers.slice(-3).reverse().map(c=>c.symbol.toUpperCase()+' '+pct(c.price_change_percentage_24h_in_currency)).join(' · '));
 const sigs=coins.slice(0,60).map(c=>({c,s:score(c)})).sort((a,b)=>b.s-a.s);
 const buys=sigs.filter(x=>x.s>=45).slice(0,3),sells=sigs.filter(x=>x.s<=-45).slice(-3).reverse();
 if(buys.length)lines.push('🟢 قوی‌ترین سیگنال‌های خرید اسپات: '+buys.map(x=>x.c.symbol.toUpperCase()+' (امتیاز '+x.s+')').join(' · '));
 if(sells.length)lines.push('🔴 قوی‌ترین سیگنال‌های فروش اسپات: '+sells.map(x=>x.c.symbol.toUpperCase()+' (امتیاز '+x.s+')').join(' · '));
 if(typeof pdScoreCoin==='function'){
  const pd=coins.slice(0,40).map(c=>({c,r:pdScoreCoin(c)}));
  const pumps=pd.filter(x=>x.r.pump>=55).sort((a,b)=>b.r.pump-a.r.pump).slice(0,3);
  const dumps=pd.filter(x=>x.r.dump>=55).sort((a,b)=>b.r.dump-a.r.dump).slice(0,3);
  if(pumps.length)lines.push('🚀 هشدار پامپ: '+pumps.map(x=>x.c.symbol.toUpperCase()+' ('+x.r.pump+')').join(' · '));
  if(dumps.length)lines.push('📉 هشدار دامپ: '+dumps.map(x=>x.c.symbol.toUpperCase()+' ('+x.r.dump+')').join(' · '));
 }
 const evs=econEvents().filter(e=>e.date.toDateString()===new Date().toDateString());
 lines.push(evs.length?'🇺🇸 رویدادهای اقتصادی امروز آمریکا: '+evs.map(e=>e.en+' ساعت '+e.date.toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})).join(' · ')
  :'🇺🇸 امروز رویداد اقتصادی مهم آمریکا در تقویم تقریبی برنامه نیست.');
 const next=econEvents()[0];
 if(next)lines.push('⏭️ رویداد مهم بعدی: '+next.name+' ('+next.en+') · '+tehranTime(next.date));
 lines.push('⚠️ این خلاصه اطلاع‌رسانی است، نه مشاوره مالی؛ سیگنال‌ها قطعی نیستند و حد ضرر لازم است.');
 return lines.join('\n');
}
function renderDaily(){
 const el=$('dailyOut');if(!el)return;
 const txt=buildDailySummary();
 el.innerHTML=txt?'<div class="toolOut" style="white-space:pre-line;line-height:2">'+escHtml(txt)+'</div>'
  :'<div class="loading">داده بازار هنوز دریافت نشده؛ چند لحظه صبر کن و دوباره بزن.</div>';
}
function shareDaily(){const txt=buildDailySummary();
 if(!txt)return toast('داده بازار هنوز آماده نیست');shareText(txt)}
function checkDailySummary(){
 if(!dailySettings.on||locked||!coins.length)return;
 const now=new Date(),today=now.toISOString().slice(0,10);
 const[h,m]=(dailySettings.time||'09:00').split(':').map(Number);
 if(dailySettings.lastFired===today)return;
 if(now.getHours()*60+now.getMinutes()<h*60+m)return;
 dailySettings.lastFired=today;lsSet('dailySummary',dailySettings);
 const txt=buildDailySummary();if(!txt)return;
 deliverAlarm({kind:'daily',symbol:'',coinId:null,price:null,
  title:'📰 خلاصه روزانه بازار کریپتو',body:txt});
}
// ----- 📚 دفتر سفارش -----
function parseOrderBook(bids,asks){
 const norm=arr=>(arr||[]).map(x=>({price:parseFloat(x[0]),qty:parseFloat(x[1])}))
  .filter(x=>x.price>0&&x.qty>0).map(x=>({...x,val:x.price*x.qty}));
 const b=norm(bids),a=norm(asks);
 const bidVal=b.slice(0,50).reduce((s,x)=>s+x.val,0),askVal=a.slice(0,50).reduce((s,x)=>s+x.val,0);
 const total=bidVal+askVal;
 return{bids:b,asks:a,bidVal,askVal,
  imbalance:total?Math.round(bidVal/total*100):50,
  bidWalls:[...b].sort((x,y)=>y.val-x.val).slice(0,3),
  askWalls:[...a].sort((x,y)=>y.val-x.val).slice(0,3),
  spread:b.length&&a.length?(a[0].price-b[0].price)/b[0].price*100:null};
}
async function fetchOrderBook(sym){
 try{const d=await fj('https://api.binance.com/api/v3/depth?symbol='+sym+'USDT&limit=100',9000);
  if(d.bids&&d.bids.length)return{...parseOrderBook(d.bids,d.asks),src:'Binance'}}catch(e){}
 const d=await fj('https://www.okx.com/api/v5/market/books?instId='+sym+'-USDT&sz=100',9000);
 const book=d.data&&d.data[0];
 if(!book)throw new Error('no book');
 return{...parseOrderBook(book.bids,book.asks),src:'OKX'};
}
function orderBookHTML(sym,ob){
 const maxVal=Math.max(...ob.bids.slice(0,8).map(x=>x.val),...ob.asks.slice(0,8).map(x=>x.val),1);
 const row=(x,side)=>'<div class="row"><span class="'+(side==='bid'?'up':'down')+'">'+(side==='bid'?'🟢 خرید':'🔴 فروش')+' '+money(x.price)+
  (usdtToman?'<br><small class="small">'+fmt(x.price*usdtToman,0)+' تومان</small>':'')+'</span>'+
  '<b>'+fmt(x.qty,4)+' '+sym+'<br><small>'+money(x.val)+'</small></b></div>'+
  '<div class="meter"><i class="'+(side==='bid'?'mp':'md')+'" style="width:'+Math.max(2,x.val/maxVal*100)+'%"></i></div>';
 return '<div class="toolOut">📚 دفتر سفارش '+sym+' · منبع: '+ob.src+
 (ob.spread!=null?' · اسپرد: '+ob.spread.toFixed(3)+'٪':'')+
 '<br>⚖️ توازن سفارش‌ها (۵۰ سطح اول): <b class="up">خرید '+ob.imbalance+'٪</b> در برابر <b class="down">فروش '+(100-ob.imbalance)+'٪</b>'+
 ' ('+money(ob.bidVal)+' در برابر '+money(ob.askVal)+')'+
 '<br>'+(ob.imbalance>=60?'🟢 فشار خرید در دفتر بیشتر است (حمایت احتمالی)':ob.imbalance<=40?'🔴 فشار فروش در دفتر بیشتر است (مقاومت احتمالی)':'🟡 دفتر سفارش متعادل است')+
 '<h4>🧱 دیوارهای خرید بزرگ</h4>'+ob.bidWalls.map(x=>row(x,'bid')).join('')+
 '<h4>🧱 دیوارهای فروش بزرگ</h4>'+ob.askWalls.map(x=>row(x,'ask')).join('')+
 '<h4>🔴 نزدیک‌ترین فروش‌ها</h4>'+ob.asks.slice(0,8).reverse().map(x=>row(x,'ask')).join('')+
 '<h4>🟢 نزدیک‌ترین خریدها</h4>'+ob.bids.slice(0,8).map(x=>row(x,'bid')).join('')+
 '<p class="small">دیوارها می‌توانند سفارش جعلی باشند و لحظه‌ای حذف شوند؛ فقط یک نشانه کمکی است، نه سیگنال قطعی.</p></div>';
}
async function loadOrderBookUI(btn){
 coinOptions('obCoin',60);
 const sym=$('obCoin').value||'BTC';
 setBtnLoading(btn,true);$('obOut').innerHTML='<div class="loading">در حال دریافت دفتر سفارش '+sym+'…</div>';
 try{$('obOut').innerHTML=orderBookHTML(sym,await fetchOrderBook(sym))}
 catch(e){$('obOut').innerHTML='<p class="small">دفتر سفارش دریافت نشد؛ اینترنت/VPN را بررسی کن.</p>'}
 finally{setBtnLoading(btn,false)}
}
// ----- 🔗 همبستگی با بیت‌کوین -----
function corrCoeff(a,b){
 const n=Math.min(a.length,b.length);if(n<5)return null;
 const x=a.slice(-n),y=b.slice(-n);
 const mx=x.reduce((s,v)=>s+v,0)/n,my=y.reduce((s,v)=>s+v,0)/n;
 let num=0,dx=0,dy=0;
 for(let i=0;i<n;i++){num+=(x[i]-mx)*(y[i]-my);dx+=(x[i]-mx)**2;dy+=(y[i]-my)**2}
 if(!dx||!dy)return null;
 return num/Math.sqrt(dx*dy);
}
function dailyReturns(closes){const r=[];for(let i=1;i<closes.length;i++)r.push(closes[i]/closes[i-1]-1);return r}
function corrTxt(v){if(v==null)return'ناموجود';
 return v>=0.8?'🔗 هم‌جهت قوی با بیت‌کوین':v>=0.5?'↗️ هم‌جهت متوسط':v>=0.2?'➡️ هم‌جهت ضعیف':
  v>-0.2?'⚪ تقریباً مستقل از بیت‌کوین':v>=-0.5?'↙️ خلاف جهت ضعیف':'🔻 خلاف جهت قوی با بیت‌کوین'}
let btcReturnsCache=null;
async function getBtcReturns(){
 if(btcReturnsCache&&Date.now()-btcReturnsCache.t<3600000)return btcReturnsCache.r;
 const k=await getKlines('BTC','1d',40);
 const r=dailyReturns(k.closes);
 btcReturnsCache={t:Date.now(),r};return r;
}
async function coinCorrelation(sym){
 if(sym==='BTC')return 1;
 const[btcR,k]=await Promise.all([getBtcReturns(),getKlines(sym,'1d',40)]);
 return corrCoeff(dailyReturns(k.closes),btcR);
}
async function loadCorrelationList(btn){
 setBtnLoading(btn,true);$('corrList').innerHTML='<div class="loading">در حال محاسبه همبستگی با بیت‌کوین…</div>';
 const top=coins.slice(0,25);const out=[];
 for(let i=0;i<top.length;i+=5){
  const batch=await Promise.allSettled(top.slice(i,i+5).map(async c=>({c,v:await coinCorrelation(c.symbol.toUpperCase())})));
  batch.forEach(r=>{if(r.status==='fulfilled')out.push(r.value)});
 }
 out.sort((a,b)=>(b.v==null?-2:b.v)-(a.v==null?-2:a.v));
 $('corrList').innerHTML=out.length?out.map(({c,v})=>
  '<div class="row" onclick="openCoin(\''+c.id+'\')"><span><b style="direction:ltr">'+c.name+'</b> ('+c.symbol.toUpperCase()+')<br><small class="small">'+corrTxt(v)+'</small></span>'+
  '<b class="'+(v==null?'':v>=0.5?'up':v<=-0.2?'down':'')+'">'+(v==null?'—':v.toFixed(2))+'</b></div>').join('')+
  '<p class="small">ضریب همبستگی بازده روزانه ۳۰ روز اخیر با بیت‌کوین؛ روی هر ارز بزن تا جزئیاتش باز شود. همبستگی گذشته تضمین آینده نیست.</p>'
  :'<p class="small">محاسبه ناموفق بود؛ اینترنت/VPN را بررسی کن.</p>';
 setBtnLoading(btn,false);
}
// ----- جزئیات ارز: دفتر سفارش + همبستگی + امنیت -----
async function loadDetailV22(c){
 const sym=c.symbol.toUpperCase();
 const obBox=$('obBox');
 if(obBox){try{obBox.innerHTML='<h4 style="margin:2px 0 6px">📚 دفتر سفارش و دیوارها</h4>'+orderBookHTML(sym,await fetchOrderBook(sym))}
  catch(e){obBox.innerHTML='<h4 style="margin:2px 0 6px">📚 دفتر سفارش و دیوارها</h4><div class="small">دفتر سفارش این ارز دریافت نشد.</div>'}}
 const corrBox=$('corrBox');
 if(corrBox){try{const v=await coinCorrelation(sym);
   corrBox.innerHTML='<h4 style="margin:2px 0 6px">🔗 همبستگی با بیت‌کوین</h4>'+
   '<div class="row"><span>ضریب همبستگی ۳۰ روزه</span><b>'+(v==null?'—':v.toFixed(2))+'</b></div>'+
   '<p class="small">'+corrTxt(v)+' · بر اساس بازده روزانه کندل‌های Binance/OKX؛ گذشته تضمین آینده نیست.</p>'}
  catch(e){corrBox.innerHTML='<h4 style="margin:2px 0 6px">🔗 همبستگی با بیت‌کوین</h4><div class="small">داده کندل کافی دریافت نشد.</div>'}}
}
function syncWidgetData(){
 try{
  if(!window.Android||!Android.saveWidgetData||!coins.length)return;
  const favCoins=favs.map(id=>coins.find(c=>c.id===id)).filter(Boolean).slice(0,3);
  const txt=favCoins.length?'⭐ '+favCoins.map(c=>c.symbol.toUpperCase()+' '+money(c.current_price)+' ('+pct(c.price_change_percentage_24h_in_currency)+')').join(' · ')
   :'⭐ علاقه‌مندی‌ها: در برنامه با ستاره ارز نشانه‌دار کن';
  Android.saveWidgetData(txt);
 }catch(e){}
}
setInterval(()=>{checkFutPaper();checkDailySummary();syncWidgetData();
 const pt=$('tab-paper');if(pt&&pt.classList.contains('on'))renderPaper();
 const ft=$('tab-futures');if(ft&&ft.classList.contains('on')&&futPaper.positions.length)renderFutPaper();
},15000);


// ----- 🐦 احساسات بازار و شبکه‌های اجتماعی (منابع عمومی + لینک امن) -----
function openExternal(url){
 try{
  const u=new URL(String(url||'').trim());
  if(u.protocol!=='https:'){toast('⚠️ این لینک امن نیست و باز نمی‌شود');return}
  if(window.Android&&Android.openUrl){Android.openUrl(u.href);return}
  window.open(u.href,'_blank');
 }catch(e){toast('⚠️ لینک معتبر نیست و باز نمی‌شود')}
}
function linkBtn(raw,label,projectSite){
 const v=safeTradeUrl(raw);
 if(v)return '<button class="miniBtn" onclick="event.stopPropagation();openExternal(decodeURIComponent(\''+enc(v.url)+'\'))">🔗 '+escHtml(label)+'</button> <span class="dom">'+escHtml(v.domain)+'</span>';
 if(projectSite&&raw){
  try{const u=new URL(String(raw).trim());
   if(u.protocol==='https:'&&u.hostname&&!u.hostname.includes('xn--')&&!/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)&&!u.username)
    return '<button class="miniBtn" onclick="event.stopPropagation();openExternal(decodeURIComponent(\''+enc(u.href)+'\'))">🌐 '+escHtml(label)+'</button> <span class="dom">'+escHtml(u.hostname)+' ⚠️ دامنه را چک کن</span>';
  }catch(e){}
 }
 return '<span class="small">⚠️ لینک تأیید نشده ('+escHtml(label)+') — برای امنیت قابل کلیک نیست.</span>';
}
function socialScoreCalc(x){
 const parts=[];
 const add=(w,val,label)=>{if(val!=null&&!isNaN(val))parts.push({w,val:clamp(val,-1,1),label})};
 if(x.sentiment!=null)add(35,(x.sentiment-50)/50,'رأی مثبت جامعه '+x.sentiment.toFixed(0)+'٪');
 if(x.communityScore!=null)add(15,(x.communityScore-50)/50,'امتیاز جامعه CoinGecko '+x.communityScore.toFixed(0));
 if(x.developerScore!=null)add(10,(x.developerScore-50)/50,'امتیاز توسعه‌دهندگان '+x.developerScore.toFixed(0));
 if(x.trendingRank!=null)add(15,clamp(1-(x.trendingRank-1)/15,0.1,1),'در ترند CoinGecko رتبه '+x.trendingRank);
 if(x.newsCount!=null&&x.newsCount>0)add(20,clamp((x.newsScore||0),-1,1),'اخبار: '+x.newsCount+' تیتر مرتبط · لحن '+((x.newsScore||0)>.15?'مثبت 🟢':(x.newsScore||0)<-.15?'منفی 🔴':'خنثی'));
 if(x.watchlist)add(5,clamp(Math.log10(x.watchlist)-4.5,-.5,1),'دیده‌بان '+fmt(x.watchlist,0)+' نفر');
 if(!parts.length)return{score:null,label:'داده اجتماعی کافی نیست',factors:[]};
 const wSum=parts.reduce((a,p)=>a+p.w,0);
 const score=Math.round(parts.reduce((a,p)=>a+p.w*p.val,0)/wSum*100);
 return{score,label:score>=40?'🟢 احساسات مثبت قوی':score>=15?'🟢 احساسات مثبت':score>-15?'🟡 احساسات خنثی':score>-40?'🔴 احساسات منفی':'🔴 احساسات منفی قوی',
  factors:parts.map(p=>p.label)};
}
let trendingCache=null,newsItemsCache=null,dexBoostCache=null;
async function getTrending(){
 if(trendingCache&&Date.now()-trendingCache.t<10*60000)return trendingCache.map;
 try{const d=await fj('https://api.coingecko.com/api/v3/search/trending',12000);
  const map={};(d.coins||[]).forEach((x,i)=>{if(x.item&&x.item.id)map[x.item.id]=i+1});
  trendingCache={t:Date.now(),map};return map;
 }catch(e){return{}}
}
async function getNewsItems(){
 if(newsItemsCache&&Date.now()-newsItemsCache.t<30*60000)return newsItemsCache.items;
 const feeds=[['CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'],['Cointelegraph','https://cointelegraph.com/rss']];
 let items=[];
 for(const[name,url]of feeds){try{const d=await fj('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),12000);
  if(d.status==='ok'&&d.items)items=items.concat(d.items.map(it=>({...it,src:name})))}catch(e){}}
 newsItemsCache={t:Date.now(),items};return items;
}
function newsForCoin(c,items){
 const sym=c.symbol.toUpperCase(),name=c.name.toLowerCase();
 const posWords=['surge','rally','soar','jump','gain','bullish','record high','all-time high','approval','approved','launch','partnership','upgrade','inflow','adoption','breakout'];
 const negWords=['crash','plunge','drop','fall','bearish','hack','exploit','lawsuit','ban','selloff','sell-off','liquidation','outflow','fraud','collapse','warning','dump'];
 let score=0;const hits=[];
 (items||[]).forEach(it=>{const t=((it.title||'')+' '+(it.description||'')).toLowerCase();
  if(!(t.includes(name)||new RegExp('\\b'+sym.toLowerCase()+'\\b').test(t)))return;
  hits.push(it);
  posWords.forEach(w=>{if(t.includes(w))score+=.35});
  negWords.forEach(w=>{if(t.includes(w))score-=.35})});
 return{count:hits.length,score:clamp(score,-1,1),hits:hits.slice(0,5)};
}
async function getDexBoosts(){
 if(dexBoostCache&&Date.now()-dexBoostCache.t<10*60000)return dexBoostCache.list;
 try{const d=await fj('https://api.dexscreener.com/token-boosts/latest/v1',12000);
  dexBoostCache={t:Date.now(),list:Array.isArray(d)?d:[]};return dexBoostCache.list;
 }catch(e){return[]}
}
async function loadSocialDetail(c,d){
 const box=$('socBox');if(!box)return;
 const links=d.links||{},cd=d.community_data||{},dev=d.developer_data||{};
 const[trending,items,boosts]=await Promise.all([getTrending(),getNewsItems(),getDexBoosts()]);
 const trendRank=trending[c.id]||null;
 const news=newsForCoin(c,items);
 const platAddrs=Object.values(d.platforms||{}).filter(Boolean).map(a=>String(a).toLowerCase());
 const boost=boosts.find(b=>b.tokenAddress&&platAddrs.includes(String(b.tokenAddress).toLowerCase()));
 const sc=socialScoreCalc({sentiment:d.sentiment_votes_up_percentage,communityScore:d.community_score,
  developerScore:d.developer_score,trendingRank:trendRank,newsCount:news.count,newsScore:news.score,
  watchlist:d.watchlist_portfolio_users});
 // ذخیره برای عامل احساسات در هشدار پامپ/دامپ
 try{pdCache.social[c.id]={...(pdCache.social[c.id]||{}),sentiment:d.sentiment_votes_up_percentage,
  watchlist:d.watchlist_portfolio_users,communityScore:d.community_score,developerScore:d.developer_score,
  socialScore:sc.score,socialLabel:sc.label,t:Date.now()};lsSet('pdSocialCache',pdCache.social)}catch(e){}
 const gh=links.repos_url&&links.repos_url.github&&links.repos_url.github[0];
 box.innerHTML='<h4 style="margin:2px 0 6px">🐦 احساسات بازار و شبکه‌های اجتماعی</h4>'+
 (sc.score!=null?'<div class="row"><span>امتیاز احساسات اجتماعی</span><b class="'+cls(sc.score)+'">'+sc.score+' · '+sc.label+'</b></div>'+
  '<div class="meter"><i class="'+(sc.score>=0?'mp':'md')+'" style="width:'+Math.abs(sc.score)+'%"></i></div>'+
  '<p class="small">عوامل: '+sc.factors.join(' · ')+'<br>این امتیاز داخل عامل «احساسات اجتماعی» هشدار پامپ/دامپ حساب می‌شود.</p>'
  :'<p class="small">داده اجتماعی کافی برای امتیازدهی نیست.</p>')+
 '<div class="row"><span>رأی مثبت جامعه (CoinGecko)</span><b>'+(d.sentiment_votes_up_percentage!=null?d.sentiment_votes_up_percentage.toFixed(1)+'٪':'—')+'</b></div>'+
 '<div class="row"><span>امتیاز جامعه / توسعه‌دهندگان</span><b>'+(d.community_score!=null?d.community_score.toFixed(0):'—')+' / '+(d.developer_score!=null?d.developer_score.toFixed(0):'—')+'</b></div>'+
 '<div class="row"><span>دنبال‌کننده توییتر/X</span><b>'+fmt(cd.twitter_followers,0)+'</b></div>'+
 '<div class="row"><span>عضو ردیت</span><b>'+fmt(cd.reddit_subscribers,0)+'</b></div>'+
 '<div class="row"><span>دیده‌بان CoinGecko</span><b>'+fmt(d.watchlist_portfolio_users,0)+' نفر</b></div>'+
 '<div class="row"><span>ترند CoinGecko</span><b>'+(trendRank?'🔥 رتبه '+trendRank+' ترند امروز':'در ترند امروز نیست')+'</b></div>'+
 (dev.commit_count_4_weeks!=null?'<div class="row"><span>فعالیت گیت‌هاب (کامیت ۴ هفته اخیر)</span><b>'+fmt(dev.commit_count_4_weeks,0)+'</b></div>':'')+
 '<h4>🔗 لینک‌های رسمی پروژه (از داخل برنامه باز می‌شوند)</h4>'+
 '<div class="small">دامنه مقصد کنار هر لینک نوشته شده؛ لینک تأییدنشده قابل کلیک نیست. با دکمه برگشت گوشی به برنامه برمی‌گردی.</div>'+
 (links.twitter_screen_name?linkBtn('https://x.com/'+links.twitter_screen_name,'🐦 توییتر/X پروژه: @'+links.twitter_screen_name)+copyBtns('https://x.com/'+links.twitter_screen_name)+'<br>':'<p class="small">توییتر رسمی در CoinGecko ثبت نشده است.</p>')+
 (links.subreddit_url?linkBtn(links.subreddit_url,'👽 ردیت پروژه')+'<br>':'')+
 (links.telegram_channel_identifier?linkBtn('https://t.me/'+links.telegram_channel_identifier,'✈️ تلگرام پروژه')+'<br>':'')+
 (gh?linkBtn(gh,'🐙 گیت‌هاب پروژه')+'<br>':'')+
 (links.homepage&&links.homepage[0]?linkBtn(links.homepage[0],'سایت پروژه',true)+'<br>':'')+
 (links.whitepaper?linkBtn(links.whitepaper,'وایت‌پیپر',true)+'<br>':'')+
 linkBtn('https://www.coingecko.com/en/coins/'+c.id,'صفحه ارز در CoinGecko')+'<br>'+
 (boost?linkBtn(boost.url,'🚀 بوست‌شده در DexScreener')+'<br>':'')+
 '<h4>📰 خبرهای مرتبط تازه</h4>'+
 (news.hits.length?news.hits.map(it=>'<div class="newsItem" onclick="openExternal(decodeURIComponent(\''+enc(it.link||'')+'\'))"><div class="nt">'+escHtml(it.title||'')+'</div><div class="small">'+escHtml(it.src||'')+' · '+(it.pubDate?new Date(it.pubDate.replace(' ','T')).toLocaleString('fa-IR'):'')+' · دامنه: '+escHtml((()=>{try{return new URL(it.link).hostname}catch(e){return'—'}})())+'</div></div>').join('')
  :'<p class="small">تیتر مرتبط تازه‌ای در CoinDesk/Cointelegraph پیدا نشد.</p>')+
 '<p class="small">منابع: CoinGecko (جامعه/ترند)، CoinDesk و Cointelegraph (RSS عمومی)، DexScreener (بوست). بازدید، لایک و ریتوییت لحظه‌ای X نیازمند API پولی است و عدد ساختگی برایشان نمایش داده نمی‌شود؛ برای دیدن فضای واقعی توییتر، لینک توییتر پروژه را باز کن.</p>';
}


// ===== نسخه ۲٫۳: اسکرینر + کیف پول + بازار جهانی + لیکویید + صدای فارسی + تقویم + چک‌لیست + جست‌وجوی کانترکت =====
// V23-PURE-START
function normalizeContractInput(q){
 // نسخه ۶٫۶: استخراج آدرس از لینک/متن، پشتیبانی TON، و جلوگیری از بریدن اشتباه آدرس سولانا
 q=String(q||'').replace(/[\u200B-\u200F\uFEFF]/g,'').trim();
 const compact=q.replace(/\s+/g,'');
 // آدرس کاملِ تنها (بدون متن اضافه) همان‌طور که هست برگردد تا سولانا با الگوی ترون بریده نشود
 if(/^0[xX][0-9a-fA-F]{40}$/.test(compact))return'0x'+compact.slice(2);
 if(/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(compact))return compact;
 if(/^(EQ|UQ|kQ|0Q)[A-Za-z0-9_-]{46}$/.test(compact))return compact;
 if(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(compact))return compact;
 const evm=compact.match(/0[xX][0-9a-fA-F]{40}/);if(evm)return'0x'+evm[0].slice(2);
 const ton=compact.match(/(EQ|UQ|kQ|0Q)[A-Za-z0-9_-]{46}/);if(ton)return ton[0];
 const tron=compact.match(/(?<![1-9A-HJ-NP-Za-km-z])T[1-9A-HJ-NP-Za-km-z]{33}(?![1-9A-HJ-NP-Za-km-z])/);if(tron)return tron[0];
 const sol=compact.match(/(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{32,44}(?![1-9A-HJ-NP-Za-km-z])/);if(sol)return sol[0];
 return compact;
}
function detectContract(q){
 q=normalizeContractInput(q);
 if(/^0x[0-9a-fA-F]{40}$/.test(q))return{type:'evm',full:true,addr:q};
 if(/^0x[0-9a-fA-F]{8,39}$/.test(q))return{type:'evm-partial',full:false,addr:q};
 if(/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(q))return{type:'tron',full:true,addr:q};
 if(/^T[1-9A-HJ-NP-Za-km-z]{10,32}$/.test(q))return{type:'tron-partial',full:false,addr:q};
 if(/^(EQ|UQ|kQ|0Q)[A-Za-z0-9_-]{46}$/.test(q))return{type:'ton',full:true,addr:q};
 if(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q))return{type:'solana',full:true,addr:q};
 return null;
}
function validateWalletAddress(chain,addr){
 addr=String(addr||'').trim();
 if(!addr)return{ok:false,msg:'آدرس عمومی کیف پول را وارد کن'};
 if(/seed|private|mnemonic/i.test(addr)||addr.split(/\s+/).length>3)return{ok:false,msg:'⚠️ این شبیه عبارت بازیابی/کلید خصوصی است؛ هرگز آن را وارد نکن. فقط آدرس عمومی کیف پول را بده.'};
 const evm=['ethereum','bsc','polygon','arbitrum','base','avalanche','optimism'];
 if(evm.includes(chain))return /^0x[0-9a-fA-F]{40}$/.test(addr)?{ok:true,addr}:{ok:false,msg:'آدرس این شبکه باید با 0x شروع شود و ۴۲ نویسه باشد.'};
 if(chain==='tron')return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(addr)?{ok:true,addr}:{ok:false,msg:'آدرس ترون باید با T شروع شود و ۳۴ نویسه باشد.'};
 if(chain==='solana')return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)?{ok:true,addr}:{ok:false,msg:'آدرس سولانا معتبر به نظر نمی‌رسد.'};
 if(chain==='bitcoin')return /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(addr)?{ok:true,addr}:{ok:false,msg:'آدرس بیت‌کوین معتبر به نظر نمی‌رسد.'};
 return{ok:false,msg:'شبکه نامشخص است'};
}
function screenerFilter(list,f,rsiMap){
 const inRange=(v,min,max)=>v!=null&&isFinite(v)&&(min==null||v>=min)&&(max==null||v<=max);
 return list.filter(c=>{
  if(f.favOnly&&!f.favIds.includes(c.id))return false;
  if(!inRange(c.price_change_percentage_1h_in_currency,f.h1Min,f.h1Max))return false;
  if(!inRange(c.price_change_percentage_24h_in_currency,f.h24Min,f.h24Max))return false;
  if(!inRange(c.price_change_percentage_7d_in_currency,f.d7Min,f.d7Max))return false;
  if(f.volMin!=null&&(c.total_volume||0)<f.volMin)return false;
  if(f.mcapMin!=null&&(c.market_cap||0)<f.mcapMin)return false;
  if(f.sigMin!=null&&c._sig<f.sigMin)return false;
  if(f.sigMax!=null&&c._sig>f.sigMax)return false;
  if(f.pumpMin!=null&&c._pump<f.pumpMin)return false;
  if(f.dumpMax!=null&&c._dump>f.dumpMax)return false;
  if(f.athMax!=null&&!(c.ath_change_percentage!=null&&c.ath_change_percentage>=-Math.abs(f.athMax)))return false;
  if(f.rsiMin!=null||f.rsiMax!=null){const r=rsiMap?rsiMap[c.symbol.toUpperCase()]:null;
   if(!inRange(r,f.rsiMin,f.rsiMax))return false}
  return true});
}
function liqClusters(price,oiUsd,funding,lsRatio){
 if(!price||price<=0)return[];
 const oi=oiUsd&&oiUsd>0?oiUsd:price*1000;
 const longShare=lsRatio&&lsRatio>0?lsRatio/(1+lsRatio):0.5;
 const levWeights=[[50,.10],[25,.18],[20,.22],[10,.28],[5,.22]];
 const out=[];
 levWeights.forEach(([lev,w])=>{
  const longLiq=price*(1-1/lev),shortLiq=price*(1+1/lev);
  let longAmt=oi*longShare*w,shortAmt=oi*(1-longShare)*w;
  if(funding!=null){if(funding>0.0005)longAmt*=1.25;if(funding<-0.0005)shortAmt*=1.25}
  out.push({side:'long',lev,price:longLiq,dist:(longLiq/price-1)*100,amount:longAmt});
  out.push({side:'short',lev,price:shortLiq,dist:(shortLiq/price-1)*100,amount:shortAmt});
 });
 return out.sort((a,b)=>b.amount-a.amount);
}
function halvingEstimate(height,nowMs){
 const NEXT=1050000,remain=Math.max(0,NEXT-height);
 const eta=(nowMs!=null?nowMs:Date.now())+remain*10*60000;
 return{nextBlock:NEXT,remain,eta,rewardBefore:3.125,rewardAfter:1.5625};
}
function checklistScore(auto,manual){
 const all=[...auto.map(a=>a.ok),...manual];
 const known=all.filter(v=>v!=null);
 if(!known.length)return{score:null,done:0,total:all.length};
 const done=known.filter(Boolean).length;
 return{score:Math.round(done/known.length*100),done,total:known.length};
}
// V23-PURE-END

// ----- 🔊 هشدار صوتی فارسی (نسخه ۳٫۵: فقط صدای فارسی، بدون جایگزین عربی) -----
let voiceAlerts=true;try{voiceAlerts=localStorage.getItem('voiceAlerts')!=='0'}catch(e){}
let ttsParams={rate:0.92,pitch:1,volume:1};
try{const saved=JSON.parse(localStorage.getItem('ttsParams')||'null');
 if(saved)ttsParams={rate:+saved.rate||0.92,pitch:+saved.pitch||1,volume:+saved.volume||1}}catch(e){}
function ttsStatusText(){
 try{if(window.Android&&Android.ttsStatus)return Android.ttsStatus()}catch(e){}
 return '⚠️ موتور صدای فارسی در این نسخه/گوشی در دسترس نیست.'}
function ttsReady(){try{return !!(window.Android&&Android.ttsPersianReady&&Android.ttsPersianReady())}catch(e){return false}}
function applyTtsParams(){
 try{if(window.Android&&Android.setTtsParams)
  Android.setTtsParams(ttsParams.rate,ttsParams.pitch,ttsParams.volume)}catch(e){}}
function setTtsParam(kind,val){
 ttsParams[kind]=Math.max(0.1,Math.min(1.4,(+val||100)/100));
 try{localStorage.setItem('ttsParams',JSON.stringify(ttsParams))}catch(e){}
 applyTtsParams();refreshVoiceUI()}
function refreshVoiceUI(){
 const t=$('voiceAlertToggle'),st=$('voiceStatus');
 if(t)t.checked=voiceAlerts;
 const status=ttsStatusText();
 if(st)st.textContent='وضعیت صدای فارسی: '+status+' · هشدار صوتی '+(voiceAlerts?'🔊 روشن':'🔇 خاموش')+
  ' (جدا از صدای آلارم است؛ هر دو را می‌توانی جدا خاموش و روشن کنی).';
 const vs=$('ttsVoiceStatus');
 if(vs){let vn='—';try{if(window.Android&&Android.ttsVoiceName)vn=Android.ttsVoiceName()}catch(e){}
  vs.textContent=status+' · صدای انتخاب‌شده: '+vn+' · تشخیص گفتار: فارسی (fa-IR)'}
 const setRange=(id,vid,v)=>{const r=$(id),l=$(vid);
  if(r)r.value=Math.round(v*100);if(l)l.textContent=Math.round(v*100).toLocaleString('fa-IR')+'٪'};
 setRange('ttsRateRange','ttsRateVal',ttsParams.rate);
 setRange('ttsPitchRange','ttsPitchVal',ttsParams.pitch);
 setRange('ttsVolumeRange','ttsVolumeVal',ttsParams.volume);
}
function setVoiceAlerts(on){voiceAlerts=!!on;try{localStorage.setItem('voiceAlerts',on?'1':'0')}catch(e){}
 refreshVoiceUI();toast(on?'🔊 هشدار صوتی فارسی روشن شد':'🔇 هشدار صوتی فارسی خاموش شد');
 if(on)speakFa('هشدار صوتی فارسی روشن شد')}
// V35-PURE-START
function faNumWords(n){
 const ones=['صفر','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه','ده','یازده','دوازده','سیزده','چهارده','پانزده','شانزده','هفده','هجده','نوزده'];
 const tens=['','','بیست','سی','چهل','پنجاه','شصت','هفتاد','هشتاد','نود'];
 const hundreds=['','یکصد','دویست','سیصد','چهارصد','پانصد','ششصد','هفتصد','هشتصد','نهصد'];
 const scales=['','هزار','میلیون','میلیارد','تریلیون'];
 n=Math.floor(Math.abs(+n||0));if(n===0)return 'صفر';
 const parts=[];let scale=0;
 while(n>0){const chunk=n%1000;
  if(chunk){const cp=[];const h=Math.floor(chunk/100),rest=chunk%100;
   if(h)cp.push(hundreds[h]);
   if(rest<20){if(rest)cp.push(ones[rest])}
   else{cp.push(tens[Math.floor(rest/10)]);if(rest%10)cp.push(ones[rest%10])}
   let phrase=cp.join(' و ');
   if(scales[scale])phrase=(chunk===1&&scale===1?'یک هزار':phrase+' '+scales[scale]);
   parts.unshift(phrase)}
  n=Math.floor(n/1000);scale++}
 return parts.join(' و ')}
function speechText(text){
 let t=String(text||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
 t=t.replace(/%/g,' درصد ').replace(/\$/g,' دلار ');
 t=t.replace(/-?\d[\d,]*(?:\.\d+)?/g,m=>{
  const neg=m.startsWith('-');const clean=m.replace(/^-/,'').replace(/,/g,'');
  const [intPart,decPart]=clean.split('.');
  let out=faNumWords(+intPart);
  if(decPart){const dec=decPart.replace(/0+$/,'');
   if(dec)out+=' ممیز '+[...dec].map(d=>faNumWords(+d)).join(' ')}
  return (neg?'منفی ':'')+out});
 return t.replace(/\s+/g,' ').trim()}
// V35-PURE-END
function speakFa(text){
 applyTtsParams();
 try{if(window.Android&&Android.speakFa){Android.speakFa(speechText(text));return true}}catch(e){}
 return false}
let ttsMissingToastAt=0;
window.onTtsMissing=function(){
 refreshVoiceUI();
 const now=Date.now();
 if(now-ttsMissingToastAt>20000){ttsMissingToastAt=now;
  toast('⚠️ صدای فارسی روی گوشی نصب نیست؛ جواب فقط نوشته شد. از تنظیمات ← دستیار صوتی، «نصب صدای فارسی» را بزن')}}
function testVoiceAlert(){
 applyTtsParams();
 if(!speakFa('سلام سعید، دستیار صوتی فارسی برنامه کریپتوپالس آماده است'))
  toast('⚠️ موتور صدای فارسی روی این گوشی در دسترس نیست؛ از تنظیمات گوشی زبان فارسی را نصب کن.');
 setTimeout(refreshVoiceUI,600);refreshVoiceUI()}
function installPersianVoice(){
 try{if(window.Android&&Android.installPersianVoice){Android.installPersianVoice();
  toast('⬇️ زبان فارسی (Persian / fa-IR) را دانلود کن، بعد برگرد و «بررسی دوباره صدای فارسی» را بزن');return}}catch(e){}
 toast('⚠️ نصب صدا در این نسخه ممکن نیست؛ از تنظیمات گوشی ← تبدیل متن به گفتار، فارسی را نصب کن')}
function openTtsSettings(){
 try{if(window.Android&&Android.openTtsSettings){Android.openTtsSettings();return}}catch(e){}
 toast('⚠️ تنظیمات صدا باز نشد؛ دستی از تنظیمات گوشی ← تبدیل متن به گفتار برو')}
function recheckTts(){
 try{if(window.Android&&Android.recheckTts)Android.recheckTts()}catch(e){}
 toast('🔄 در حال بررسی صدای فارسی…');
 setTimeout(()=>{refreshVoiceUI();refreshAssistantUI()},1200)}
function voiceAlarmText(a){
 const sym=a.symbol?' '+a.symbol:'';
 const map={buy:'آلارم خرید'+sym,sell:'آلارم فروش'+sym,long:'آلارم لانگ فیوچرز'+sym,short:'آلارم شورت فیوچرز'+sym,
  pump:'هشدار پامپ'+sym,dump:'هشدار دامپ'+sym,manual:'آلارم قیمت'+sym,econ:'رویداد مهم اقتصادی آمریکا',
  whale:'جابه‌جایی بزرگ کیف پول'+sym,stop:'حد ضرر خورد'+sym,target:'حد سود خورد'+sym};
 return map[a.kind]||String(a.title||'آلارم سیگنال').replace(/[🟢🔴🎯🚨👀🔔🇺🇸🥇🥈💵]/g,'').trim();
}

// ----- 🔎 اسکرینر -----
let scrRsiMap={},scrPresets=lsJSON('scrPresets',[]);
function scrNum(id){const v=parseFloat($(id).value);return isNaN(v)?null:v}
function scrFiltersFromUI(){
 return{h1Min:scrNum('scrH1Min'),h1Max:scrNum('scrH1Max'),h24Min:scrNum('scrH24Min'),h24Max:scrNum('scrH24Max'),
  d7Min:scrNum('scrD7Min'),d7Max:scrNum('scrD7Max'),
  volMin:scrNum('scrVolMin')!=null?scrNum('scrVolMin')*1e6:null,
  mcapMin:scrNum('scrMcapMin')!=null?scrNum('scrMcapMin')*1e6:null,
  rsiMin:scrNum('scrRsiMin'),rsiMax:scrNum('scrRsiMax'),sigMin:scrNum('scrSigMin'),sigMax:scrNum('scrSigMax'),
  pumpMin:scrNum('scrPumpMin'),dumpMax:scrNum('scrDumpMax'),athMax:scrNum('scrAthMax'),
  favOnly:$('scrFavOnly').checked,favIds:favs,sort:$('scrSort').value};
}
function scrSetUI(f){
 const set=(id,v)=>{$(id).value=v==null?'':v};
 set('scrH1Min',f.h1Min);set('scrH1Max',f.h1Max);set('scrH24Min',f.h24Min);set('scrH24Max',f.h24Max);
 set('scrD7Min',f.d7Min);set('scrD7Max',f.d7Max);
 set('scrVolMin',f.volMin!=null?f.volMin/1e6:null);set('scrMcapMin',f.mcapMin!=null?f.mcapMin/1e6:null);
 set('scrRsiMin',f.rsiMin);set('scrRsiMax',f.rsiMax);set('scrSigMin',f.sigMin);set('scrSigMax',f.sigMax);
 set('scrPumpMin',f.pumpMin);set('scrDumpMax',f.dumpMax);set('scrAthMax',f.athMax);
 $('scrFavOnly').checked=!!f.favOnly;if(f.sort)$('scrSort').value=f.sort;
}
function applyScreenerPreset(name){
 const P={oversold:{rsiMax:30,volMin:20e6,sort:'rsiAsc'},momentum:{h24Min:5,h1Min:0,sigMin:25,sort:'sig'},
  pump:{pumpMin:50,dumpMax:45,volMin:10e6,sort:'pump'},safe:{mcapMin:1000e6,volMin:50e6,sort:'mcap'},
  ath:{athMax:25,mcapMin:100e6,sort:'ath'},clear:{sort:'mcap'}};
 scrSetUI(P[name]||{});runScreener(name==='oversold',null);
}
function saveScreenerPreset(){
 const name=($('scrPresetName').value||'').trim();
 if(!name)return toast('اول برای فیلتر یک نام بنویس');
 scrPresets=scrPresets.filter(p=>p.name!==name);
 scrPresets.unshift({name,filters:scrFiltersFromUI()});scrPresets=scrPresets.slice(0,12);
 lsSet('scrPresets',scrPresets);renderScrPresets();toast('💾 فیلتر «'+name+'» ذخیره شد')}
function renderScrPresets(){
 const el=$('scrPresets');if(!el)return;
 el.innerHTML=scrPresets.map((p,i)=>'<button class="miniBtn" onclick="scrSetUI(scrPresets['+i+'].filters);runScreener(false,null)">⭐ '+escHtml(p.name)+'</button>'+
  '<button class="miniBtn" onclick="scrPresets.splice('+i+',1);lsSet(\'scrPresets\',scrPresets);renderScrPresets()">🗑️</button>').join('')||'<span class="small">فیلتر ذخیره‌شده‌ای نداری.</span>'}
async function runScreener(withRsi,btn){
 if(!coins.length)return toast('اول داده بازار باید دریافت شود');
 if(btn)setBtnLoading(btn,true);
 try{
  const f=scrFiltersFromUI();
  let list=coins.map(c=>{const pd=pdScoreCoin(c);return{...c,_sig:score(c),_pump:pd.pump,_dump:pd.dump}});
  if(withRsi||f.rsiMin!=null||f.rsiMax!=null){
   const cand=screenerFilter(list,{...f,rsiMin:null,rsiMax:null},null).slice(0,60);
   $('scrOut').innerHTML='<div class="loading">در حال محاسبه RSI برای '+cand.length+' ارز…</div>';
   await Promise.all(cand.map(async c=>{const sym=c.symbol.toUpperCase();
    if(scrRsiMap[sym]==null){try{const k=await getKlines(sym,'1d',60);scrRsiMap[sym]=rsi(k.closes)}catch(e){scrRsiMap[sym]=null}}}));
  }
  let out=screenerFilter(list,f,scrRsiMap);
  const sorters={mcap:(a,b)=>(b.market_cap||0)-(a.market_cap||0),vol:(a,b)=>(b.total_volume||0)-(a.total_volume||0),
   h24:(a,b)=>(b.price_change_percentage_24h_in_currency||0)-(a.price_change_percentage_24h_in_currency||0),
   h1:(a,b)=>(b.price_change_percentage_1h_in_currency||0)-(a.price_change_percentage_1h_in_currency||0),
   sig:(a,b)=>b._sig-a._sig,pump:(a,b)=>b._pump-a._pump,
   rsiAsc:(a,b)=>(scrRsiMap[a.symbol.toUpperCase()]??999)-(scrRsiMap[b.symbol.toUpperCase()]??999),
   ath:(a,b)=>(b.ath_change_percentage??-999)-(a.ath_change_percentage??-999)};
  out.sort(sorters[f.sort]||sorters.mcap);
  $('scrOut').innerHTML='<p class="small">🔎 '+out.length+' ارز از '+coins.length+' ارز با فیلترهای تو جور شد. روی هر ارز بزن تا همه بخش‌هایش (سیگنال، اندیکاتور، از کجا بخرم، چک‌لیست و…) باز شود.</p>'+
   (out.length?out.slice(0,80).map(c=>coinRow(c,'RSI '+(scrRsiMap[c.symbol.toUpperCase()]!=null?scrRsiMap[c.symbol.toUpperCase()].toFixed(0):'—')+
    ' · پامپ '+c._pump+' · دامپ '+c._dump+' · از سقف '+pct(c.ath_change_percentage))).join('')
    :'<p class="small">برای این فیلترها ارزی پیدا نشد؛ فیلترها را کمتر کن.</p>');
 }finally{if(btn)setBtnLoading(btn,false)}
}

// ----- 👛 ردیابی کیف پول -----
let wallets=lsJSON('wallets',[]);
const WAL_CHAINS={
 ethereum:{label:'Ethereum',native:'ETH',rpc:'https://ethereum-rpc.publicnode.com',explorer:'https://eth.blockscout.com/api/v2/addresses/',
  tokens:[['USDT','0xdAC17F958D2ee523a2206206994597C13D831ec7',6],['USDC','0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',6]]},
 bsc:{label:'BNB Chain',native:'BNB',rpc:'https://bsc-dataseed.binance.org',explorer:null,
  tokens:[['USDT','0x55d398326f99059fF775485246999027B3197955',18],['USDC','0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',18]]},
 polygon:{label:'Polygon',native:'POL',rpc:'https://polygon-bor-rpc.publicnode.com',explorer:'https://polygon.blockscout.com/api/v2/addresses/',
  tokens:[['USDT','0xc2132D05D31c914a87C6611C10748AEb04B58e8F',6],['USDC','0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',6]]},
 arbitrum:{label:'Arbitrum',native:'ETH',rpc:'https://arbitrum-one-rpc.publicnode.com',explorer:null,
  tokens:[['USDT','0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',6],['USDC','0xaf88d065e77c8cC2239327C5EDb3A432268e5831',6]]},
 base:{label:'Base',native:'ETH',rpc:'https://base-rpc.publicnode.com',explorer:'https://base.blockscout.com/api/v2/addresses/',
  tokens:[['USDC','0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',6]]},
 avalanche:{label:'Avalanche',native:'AVAX',rpc:'https://avalanche-c-chain-rpc.publicnode.com',explorer:null,
  tokens:[['USDT','0x9702230A8Ea53601f5cD2dc00fDBc13d4fF4a8c7',6],['USDC','0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E',6]]},
 optimism:{label:'Optimism',native:'ETH',rpc:'https://optimism-rpc.publicnode.com',explorer:null,
  tokens:[['USDT','0x94b008aA00579c1307B0EF2c499aD98a8ce58e58',6],['USDC','0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85',6]]},
 tron:{label:'Tron',native:'TRX'},solana:{label:'Solana',native:'SOL'},bitcoin:{label:'Bitcoin',native:'BTC'}};
function saveWallets(){lsSet('wallets',wallets)}
async function rpcCall(url,method,params){
 const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
 if(!r.ok)throw new Error(r.status);const d=await r.json();
 if(d.error)throw new Error(d.error.message||'rpc');return d.result}
function hexToNum(h,dec){try{return Number(BigInt(h))/Math.pow(10,dec)}catch(e){return null}}
async function fetchWallet(w){
 const ch=WAL_CHAINS[w.chain];const out={native:null,nativeSym:ch.native,tokens:[],txs:[],totalUsd:0,src:'',err:null};
 const price=sym=>{const c=coins.find(x=>x.symbol.toUpperCase()===sym);return c?c.current_price:null};
 try{
  if(ch.rpc){
   out.src='RPC عمومی '+ch.label;
   const bal=await rpcCall(ch.rpc,'eth_getBalance',[w.addr,'latest']);
   out.native=hexToNum(bal,18);
   for(const[sym,contract,dec]of ch.tokens||[]){
    try{const data='0x70a08231'+w.addr.slice(2).toLowerCase().padStart(64,'0');
     const v=await rpcCall(ch.rpc,'eth_call',[{to:contract,data},'latest']);
     const amt=hexToNum(v,dec);if(amt&&amt>0)out.tokens.push({sym,amt,usd:amt}) }catch(e){}}
   if(ch.explorer){try{const d=await fj(ch.explorer+w.addr+'/token-transfers',12000);
     out.txs=(d.items||[]).slice(0,8).map(it=>{const dec=+(it.token&&it.token.decimals)||0;
      const amt=it.total&&it.total.value?Number(it.total.value)/Math.pow(10,dec):null;
      const sym=(it.token&&it.token.symbol)||'';
      const usd=amt!=null&&['USDT','USDC','DAI'].includes(sym)?amt:(amt!=null&&price(sym)?amt*price(sym):null);
      return{id:it.transaction_hash,dir:it.to&&it.to.hash&&it.to.hash.toLowerCase()===w.addr.toLowerCase()?'in':'out',
       sym,amt,usd,t:it.timestamp?Date.parse(it.timestamp):null}})}catch(e){}}
  }else if(w.chain==='tron'){
   out.src='TronGrid';
   const d=await fj('https://api.trongrid.io/v1/accounts/'+encodeURIComponent(w.addr),12000);
   const acc=d.data&&d.data[0];
   if(acc){out.native=(acc.balance||0)/1e6;
    (acc.trc20||[]).forEach(o=>Object.entries(o).forEach(([contract,v])=>{
     const known={'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t':'USDT'}[contract];
     const amt=Number(v)/1e6;if(amt>0)out.tokens.push({sym:known||contract.slice(0,6)+'…',amt,usd:known?amt:null})}))}
   try{const t=await fj('https://api.trongrid.io/v1/accounts/'+encodeURIComponent(w.addr)+'/transactions/trc20?limit=8',12000);
    out.txs=(t.data||[]).map(x=>({id:x.transaction_id,dir:x.to===w.addr?'in':'out',
     sym:(x.token_info&&x.token_info.symbol)||'',amt:Number(x.value)/Math.pow(10,(x.token_info&&x.token_info.decimals)||6),
     usd:(x.token_info&&['USDT','USDC'].includes(x.token_info.symbol))?Number(x.value)/1e6:null,t:x.block_timestamp}))}catch(e){}
  }else if(w.chain==='solana'){
   out.src='Solana RPC عمومی';
   const bal=await rpcCall('https://api.mainnet-beta.solana.com','getBalance',[w.addr]);
   out.native=(bal&&bal.value||0)/1e9;
   try{const ta=await rpcCall('https://api.mainnet-beta.solana.com','getTokenAccountsByOwner',
     [w.addr,{programId:'TokenkegQfeZyiNMeAJbNbGKPFXCWuBvf9Ss623VQ5DA'},{encoding:'jsonParsed'}]);
    (ta&&ta.value||[]).slice(0,30).forEach(a=>{const info=a.account.data.parsed.info;
     const amt=info.tokenAmount.uiAmount;if(amt>0)out.tokens.push({sym:info.mint.slice(0,6)+'…',amt,usd:null})})}catch(e){}
   try{const sigs=await rpcCall('https://api.mainnet-beta.solana.com','getSignaturesForAddress',[w.addr,{limit:8}]);
    out.txs=(sigs||[]).map(s=>({id:s.signature,dir:'—',sym:'SOL',amt:null,usd:null,t:s.blockTime?s.blockTime*1000:null}))}catch(e){}
  }else if(w.chain==='bitcoin'){
   out.src='mempool.space';
   const d=await fj('https://mempool.space/api/address/'+encodeURIComponent(w.addr),12000);
   const cs=d.chain_stats||{},ms=d.mempool_stats||{};
   out.native=((cs.funded_txo_sum||0)-(cs.spent_txo_sum||0)+(ms.funded_txo_sum||0)-(ms.spent_txo_sum||0))/1e8;
   try{const txs=await fj('https://mempool.space/api/address/'+encodeURIComponent(w.addr)+'/txs',12000);
    out.txs=(txs||[]).slice(0,8).map(tx=>{
     const vin=(tx.vin||[]).filter(v=>v.prevout&&v.prevout.scriptpubkey_address===w.addr)
       .reduce((a,v)=>a+(v.prevout.value||0),0);
     const vout=(tx.vout||[]).filter(v=>v.scriptpubkey_address===w.addr)
       .reduce((a,v)=>a+(v.value||0),0);
     const net=(vout-vin)/1e8;
     return{id:tx.txid,dir:net>=0?'in':'out',sym:'BTC',amt:Math.abs(net),
      usd:price('BTC')?Math.abs(net)*price('BTC'):null,t:tx.status&&tx.status.block_time?tx.status.block_time*1000:null}})}catch(e){}
  }
  const np=price(ch.native==='POL'?'POL':ch.native);
  out.totalUsd=(out.native!=null&&np?out.native*np:0)+out.tokens.reduce((a,t)=>a+(t.usd||0),0);
 }catch(e){out.err='دریافت موجودی ناموفق بود؛ آدرس، شبکه و اینترنت را بررسی کن.'}
 return out;
}
function addWallet(){
 const label=($('walLabel').value||'').trim()||'کیف پول';
 const chain=$('walChain').value,addr=($('walAddr').value||'').trim();
 const v=validateWalletAddress(chain,addr);
 if(!v.ok)return toast(v.msg);
 if(wallets.some(w=>w.chain===chain&&w.addr.toLowerCase()===addr.toLowerCase()))
  return toast('این کیف پول قبلاً اضافه شده است');
 wallets.unshift({label,chain,addr,threshold:parseFloat($('walThreshold').value)||50000,lastTxId:null});
 saveWallets();toast('👛 کیف پول «'+label+'» اضافه شد');refreshWallets(true,null);
}
function delWallet(i){wallets.splice(i,1);saveWallets();renderWallets()}
async function refreshWallets(manual,btn){
 if(manual&&btn)setBtnLoading(btn,true);
 try{for(const w of wallets){w.data=await fetchWallet(w);checkWalletAlarm(w)}
  saveWallets();renderWallets();
  if(manual)toast('👛 کیف پول‌ها بروزرسانی شدند');
 }finally{if(manual&&btn)setBtnLoading(btn,false)}
}
function checkWalletAlarm(w){
 const txs=(w.data&&w.data.txs)||[];if(!txs.length)return;
 const newest=txs[0];
 if(w.lastTxId&&newest.id&&newest.id!==w.lastTxId&&newest.usd!=null&&newest.usd>=(w.threshold||50000)){
  deliverAlarm({kind:'whale',symbol:newest.sym,coinId:null,price:null,
   title:'🐋 جابه‌جایی بزرگ در کیف پول «'+w.label+'»',
   body:(newest.dir==='in'?'⬇️ ورود':'⬆️ خروج')+' '+fmt(newest.amt,4)+' '+newest.sym+' · حدود '+money(newest.usd)+
    (usdtToman?' ('+fmt(newest.usd*usdtToman,0)+' تومان)':'')+'\nشبکه: '+(WAL_CHAINS[w.chain]||{}).label+
    '\nجابه‌جایی بزرگ نهنگ می‌تواند روی قیمت اثر بگذارد؛ جهت معامله را فقط با این خبر تعیین نکن.'});
 }
 if(newest.id)w.lastTxId=newest.id;
}
function renderWallets(){
 const el=$('walList');if(!el)return;
 el.innerHTML=wallets.length?wallets.map((w,i)=>{const d=w.data,ch=WAL_CHAINS[w.chain]||{};
  return '<div class="pdCard"><div class="row"><span>👛 <b>'+escHtml(w.label)+'</b> · '+escHtml(ch.label||w.chain)+
   '<br><small class="small" style="direction:ltr;display:inline-block">'+escHtml(w.addr)+'</small>'+copyBtns(w.addr)+'</span>'+
   '<button class="miniBtn" onclick="delWallet('+i+')">🗑️ حذف</button></div>'+
   (!d?'<p class="small">برای دیدن موجودی «بروزرسانی همه کیف پول‌ها» را بزن.</p>'
    :d.err?'<p class="small">⚠️ '+escHtml(d.err)+'</p>'
    :'<div class="row"><span>موجودی اصلی</span><b>'+fmt(d.native,6)+' '+d.nativeSym+'</b></div>'+
     d.tokens.map(t=>'<div class="row"><span>'+escHtml(t.sym)+'</span><b>'+fmt(t.amt,4)+(t.usd!=null?' · '+money(t.usd):'')+'</b></div>').join('')+
     '<div class="row"><span>ارزش تقریبی کل</span><b>'+money(d.totalUsd)+(usdtToman?' · '+fmt(d.totalUsd*usdtToman,0)+' تومان':'')+'</b></div>'+
     '<p class="small">منبع: '+escHtml(d.src)+' · آلارم جابه‌جایی بالای '+money(w.threshold||50000)+'</p>'+
     (d.txs.length?'<h4>جابه‌جایی‌های اخیر</h4>'+d.txs.map(tx=>'<div class="row"><span>'+(tx.dir==='in'?'⬇️ ورود':tx.dir==='out'?'⬆️ خروج':'🔁 تراکنش')+
       ' <b style="direction:ltr;display:inline-block">'+escHtml(tx.sym)+'</b>'+(tx.t?'<br><small class="small">'+new Date(tx.t).toLocaleString('fa-IR')+'</small>':'')+'</span>'+
       '<b>'+(tx.amt!=null?fmt(tx.amt,4):'—')+(tx.usd!=null?' · '+money(tx.usd):'')+'</b></div>').join('')
      :'<p class="small">جابه‌جایی اخیر از منبع عمومی دریافت نشد.</p>'))+'</div>'}).join('')
 :'<p class="small">هنوز کیف پولی اضافه نکرده‌ای. آدرس عمومی کیف پولت یا یک نهنگ را بالا اضافه کن.</p>';
}
async function readClipboardText(){
 // اول پل بومی اندروید (ClipboardManager)؛ navigator.clipboard در WebView معمولاً مسدود است
 try{if(window.Android&&Android.readClipboard){const t=Android.readClipboard();if(t&&String(t).trim())return String(t)}}catch(e){}
 try{if(navigator.clipboard&&navigator.clipboard.readText){const t=await navigator.clipboard.readText();if(t&&t.trim())return t}}catch(e){}
 return ''}
async function pasteInto(id){
 const el=$(id);if(!el)return;
 const t=await readClipboardText();
 if(t&&t.trim()){el.value=t.trim();el.dispatchEvent(new Event('input',{bubbles:true}));toast('📋 چسبانده شد');return}
 toast('⚠️ حافظه گوشی خالی است یا دسترسی ممکن نشد؛ اول کانترکت/آدرس را کپی کن، بعد دوباره روی 📋 بزن. یا روی کادر نگه دار و «چسباندن» را انتخاب کن.');
 try{el.focus()}catch(e){}
}

// ----- 🌍 بازارهای جهانی -----
const GLOBAL_SYMS=[['^GSPC','شاخص S&P 500 آمریکا','index'],['^IXIC','شاخص نزدک (Nasdaq)','index'],
 ['^DJI','شاخص داوجونز','index'],['CL=F','نفت خام WTI','oil'],['BZ=F','نفت برنت','oil'],
 ['DX-Y.NYB','شاخص دلار آمریکا (DXY)','dxy'],['^TNX','بازده اوراق ۱۰ساله آمریکا','yield'],
 ['GC=F','طلای جهانی (فیوچرز)','gold'],['SI=F','نقره جهانی (فیوچرز)','silver']];
let globalCache=null;
async function loadGlobalMarkets(manual,btn){
 if(manual&&btn)setBtnLoading(btn,true);
 try{
  const rows=await Promise.all(GLOBAL_SYMS.map(async([sym,label,kind])=>{
   try{const d=await fj('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(sym)+'?range=1mo&interval=1d',12000);
    const r=d.chart&&d.chart.result&&d.chart.result[0];if(!r)return{sym,label,kind,err:true};
    const m=r.meta||{},closes=((r.indicators&&r.indicators.quote&&r.indicators.quote[0]||{}).close||[]).filter(v=>v!=null);
    return{sym,label,kind,price:m.regularMarketPrice,chg:m.regularMarketChangePercent,closes,
     t:m.regularMarketTime?m.regularMarketTime*1000:null};
   }catch(e){return{sym,label,kind,err:true}}}));
  globalCache={t:Date.now(),rows};renderGlobalMarkets();
  if(manual)toast('🌍 بازارهای جهانی بروزرسانی شدند');
 }finally{if(manual&&btn)setBtnLoading(btn,false)}
}
function globalInterpretation(rows){
 const get=k=>rows.find(r=>r.kind===k&&!r.err);
 const sp=get('index'),dxy=get('dxy'),oil=get('oil');
 let score=0;const notes=[];
 if(sp&&sp.chg!=null){score+=sp.chg>0.3?1:sp.chg<-0.3?-1:0;
  notes.push('بورس آمریکا '+(sp.chg>=0?'مثبت 🟢 (ریسک‌پذیری بیشتر، معمولاً به نفع کریپتو)':'منفی 🔴 (ریسک‌گریزی، فشار روی کریپتو)'))}
 if(dxy&&dxy.chg!=null){score+=dxy.chg<-0.2?1:dxy.chg>0.2?-1:0;
  notes.push('شاخص دلار '+(dxy.chg>=0?'بالا رفته (معمولاً فشار نزولی روی کریپتو و طلا)':'پایین آمده (معمولاً فضای بهتر برای کریپتو)'))}
 if(oil&&oil.chg!=null)notes.push('نفت '+(oil.chg>=0?'گران‌تر شده (نگرانی تورمی بیشتر)':'ارزان‌تر شده (فشار تورمی کمتر)'));
 return{score,label:score>0?'🟢 فضای کلی ریسک‌پذیر (به نفع کریپتو)':score<0?'🔴 فضای کلی ریسک‌گریز (فشار روی کریپتو)':'🟡 فضای کلی خنثی',notes};
}
function renderGlobalMarkets(){
 const el=$('globalOut');if(!el)return;
 if(!globalCache){el.innerHTML='<div class="loading">در حال دریافت بازارهای جهانی…</div>';return}
 const rows=globalCache.rows,interp=globalInterpretation(rows);
 el.innerHTML='<div class="toolOut"><b>'+interp.label+'</b><br>'+interp.notes.map(n=>'• '+n).join('<br>')+
  '<br><span class="small">تفسیر کلی و تقریبی است؛ بازار کریپتو همیشه با بورس آمریکا هم‌جهت حرکت نمی‌کند.</span></div>'+
  rows.map((r,i)=>r.err?'<div class="row"><span>'+r.label+'</span><b>ناموجود ⚠️</b></div>'
   :'<div class="row"><span>'+r.label+'<br><small class="small" style="direction:ltr;display:inline-block">'+r.sym+'</small></span>'+
    '<b>'+fmt(r.price,2)+' <span class="'+cls(r.chg)+'">'+pct(r.chg)+'</span></b></div>'+
    (r.closes&&r.closes.length>2?'<canvas id="gmCv'+i+'" width="640" height="90" style="height:64px"></canvas>':'')).join('')+
  '<div class="row"><span>💵 تتر به تومان</span><b>'+(usdtToman?fmt(usdtToman,0)+' تومان':'—')+'</b></div>'+
  (metals?'<div class="row"><span>🥇 طلای جهانی (انس)</span><b>'+money(metals.gold)+'</b></div>':'')+
  '<p class="small">منبع: Yahoo Finance (داده عمومی) · آخرین دریافت: '+new Date(globalCache.t).toLocaleString('fa-IR')+
  ' · شاخص‌ها در تعطیلی بورس آمریکا ثابت می‌مانند.</p>';
 rows.forEach((r,i)=>{const cv=$('gmCv'+i);if(cv&&r.closes)drawSpark(cv,r.closes,r.chg>=0)});
}
function drawSpark(cv,vals,up){
 const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);
 const mn=Math.min(...vals),mx=Math.max(...vals),rg=(mx-mn)||1;
 x.strokeStyle=up?'#16c784':'#ea3943';x.lineWidth=4;x.beginPath();
 vals.forEach((v,i)=>{const px=14+i*(cv.width-28)/Math.max(vals.length-1,1),
  py=cv.height-12-(v-mn)/rg*(cv.height-24);i?x.lineTo(px,py):x.moveTo(px,py)});
 x.stroke();
}

// ----- 🗺️ نقشه لیکویید تقریبی -----
function populateLiqCoins(){
 const sel=$('liqCoin');if(!sel||!coins.length)return;const cur=sel.value;
 sel.innerHTML=coins.filter(c=>futures[c.symbol.toUpperCase()+'USDT']||c.market_cap_rank<=30)
  .map(c=>'<option value="'+c.symbol.toUpperCase()+'">'+c.name+' ('+c.symbol.toUpperCase()+')</option>').join('');
 if(cur)sel.value=cur;
}
async function loadLiqMap(btn){
 const sym=$('liqCoin').value||'BTC';
 const c=coins.find(x=>x.symbol.toUpperCase()===sym);
 const f=futures[sym+'USDT'];
 const el=$('liqOut');
 if(!c||!f){el.innerHTML='<p class="small">برای این ارز داده فیوچرز (جفت USDT) در دسترس نیست؛ نقشه لیکویید ساخته نمی‌شود. ارز دیگری را انتخاب کن.</p>';return}
 if(btn)setBtnLoading(btn,true);
 try{
  let oi=null,ls=null;
  const cached=pdCache.futAdv[sym];
  if(cached){oi=cached.oi;ls=cached.ls}
  if(oi==null){try{
   const[oiR,lsR]=await Promise.allSettled([
    fj('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId='+sym+'-USDT-SWAP',10000),
    fj('https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio?ccy='+sym+'&period=1H',10000)]);
   if(oiR.status==='fulfilled'&&oiR.value.data&&oiR.value.data[0])oi=+oiR.value.data[0].oiUsd||null;
   if(lsR.status==='fulfilled'&&lsR.value.data&&lsR.value.data[0])ls=+lsR.value.data[0][1]||null;
  }catch(e){}}
  const price=f.price||c.current_price;
  const clusters=liqClusters(price,oi,f.funding,ls);
  const maxAmt=Math.max(...clusters.map(x=>x.amount),1);
  const row=x=>'<div class="row"><span>'+(x.side==='long'?'🟢 لیکویید لانگ‌ها':'🔴 لیکویید شورت‌ها')+
   ' · اهرم '+x.lev+'×<br><small class="small">فاصله از قیمت: '+pct(x.dist)+'</small></span>'+
   '<b>'+money(x.price)+(usdtToman?' · '+fmt(x.price*usdtToman,0)+' تومان':'')+'<br><small>حجم تقریبی: '+money(x.amount)+'</small></b></div>'+
   '<div class="meter"><i class="'+(x.side==='long'?'md':'mp')+'" style="width:'+Math.round(x.amount/maxAmt*100)+'%"></i></div>';
  el.innerHTML='<div class="toolOut">🗺️ <b>'+escHtml(c.name)+' ('+sym+')</b> · قیمت فیوچرز: <b>'+money(price)+'</b>'+
   (usdtToman?' · '+fmt(price*usdtToman,0)+' تومان':'')+
   '<br>سود باز (OI): <b>'+(oi?money(oi):'ناموجود — برآورد پیش‌فرض')+'</b> · فاندینگ: <b>'+(f.funding!=null?(f.funding*100).toFixed(4)+'٪':'—')+'</b>'+
   ' · نسبت لانگ/شورت: <b>'+(ls?ls.toFixed(2):'ناموجود')+'</b>'+
   '<br><span class="small">⚠️ مدل تقریبی بر اساس اهرم‌های رایج است، نه داده واقعی لیکویید صرافی. قیمت معمولاً به سمت محدوده‌های پرحجم لیکویید کشیده می‌شود (شکار لیکویید)، ولی قطعی نیست.</span></div>'+
   '<h4>🔴 محدوده‌های لیکویید شورت‌ها (بالای قیمت)</h4>'+
   clusters.filter(x=>x.side==='short').sort((a,b)=>a.price-b.price).map(row).join('')+
   '<h4>🟢 محدوده‌های لیکویید لانگ‌ها (پایین قیمت)</h4>'+
   clusters.filter(x=>x.side==='long').sort((a,b)=>b.price-a.price).map(row).join('');
 }finally{if(btn)setBtnLoading(btn,false)}
}

// ----- 📅 تقویم هاوینگ -----
async function loadHalving(btn){
 if(btn)setBtnLoading(btn,true);
 const box=$('halvingBox');
 try{
  const h=await fj('https://mempool.space/api/blocks/tip/height',12000);
  const height=typeof h==='number'?h:parseInt(h);
  const est=halvingEstimate(height);
  const days=Math.floor(est.remain*10/1440),hrs=Math.floor((est.remain*10%1440)/60);
  box.innerHTML='<div class="toolOut">₿ <b>هاوینگ بعدی بیت‌کوین</b>'+
   '<div class="row"><span>ارتفاع بلاک فعلی</span><b>'+fmt(height,0)+'</b></div>'+
   '<div class="row"><span>بلاک هاوینگ</span><b>'+fmt(est.nextBlock,0)+'</b></div>'+
   '<div class="row"><span>بلاک باقی‌مانده</span><b>'+fmt(est.remain,0)+' بلاک</b></div>'+
   '<div class="row"><span>زمان تقریبی مانده</span><b>'+fmt(days,0)+' روز و '+hrs+' ساعت</b></div>'+
   '<div class="row"><span>تاریخ تقریبی هاوینگ</span><b>'+tehranTime(new Date(est.eta))+'</b></div>'+
   '<div class="row"><span>پاداش استخراج</span><b>'+est.rewardBefore+' ← '+est.rewardAfter+' BTC</b></div>'+
   '<p class="small">منبع ارتفاع بلاک: mempool.space · تاریخ برآوردی است (میانگین ۱۰ دقیقه برای هر بلاک) و ممکن است چند روز جابه‌جا شود. هاوینگ عرضه جدید بیت‌کوین را نصف می‌کند و در چرخه‌های قبلی معمولاً ماه‌ها بعد روی قیمت اثر گذاشته، ولی تضمینی نیست.</p></div>';
 }catch(e){if(box)box.innerHTML='<p class="small">دریافت ارتفاع بلاک بیت‌کوین ناموفق بود؛ اینترنت را بررسی و دوباره تلاش کن.</p>'}
 finally{if(btn)setBtnLoading(btn,false)}
 const cal=$('calEcon');
 if(cal){try{cal.innerHTML=econEvents().map(e=>'<div class="econRow"><div class="et">'+(e.hot?'🔥':'🗓️')+' '+e.name+
   ' <span class="small" style="direction:ltr">'+e.en+'</span></div><div class="econVals"><span>انتشار تقریبی (وقت تهران): <b style="direction:rtl">'+
   tehranTime(e.date)+'</b></span><span>مانده: <span class="countdown">'+countdownTxt(e.date)+'</span></span></div></div>').join('')}
  catch(e){cal.innerHTML='<p class="small">تقویم اقتصادی در دسترس نیست.</p>'}}
}

// ----- ✅ چک‌لیست امنیت قبل از خرید -----
let chkManual=lsJSON('chkManual',{});
const CHK_MANUAL=[
 ['contract','کانترکت را از سایت/توییتر رسمی پروژه چک کردم و با کانترکت داخل برنامه یکی است'],
 ['liquidity','نقدینگی استخر و قفل بودن آن را بررسی کردم (بخش امنیت توکن)'],
 ['honeypot','تست هانی‌پات و مالیات خرید/فروش را انجام دادم'],
 ['team','تیم پروژه، توییتر و فعالیت اجتماعی آن را بررسی کردم'],
 ['unlock','آنلاک توکن و فشار فروش احتمالی را بررسی کردم'],
 ['plan','حجم معامله، حد ضرر و حد سود را قبل از خرید مشخص کردم']];
function checklistAuto(c){
 const pd=pdScoreCoin(c),soc=pdCache.social[c.id]||{};
 return[
  {label:'ارزش بازار بالای ۱۰۰ میلیون دلار',ok:c.market_cap!=null?c.market_cap>=1e8:null,
   val:money(c.market_cap)},
  {label:'حجم روزانه کافی (بالای ۱۰ میلیون دلار)',ok:c.total_volume!=null?c.total_volume>=1e7:null,
   val:money(c.total_volume)},
  {label:'امتیاز سیگنال منفی قوی نیست',ok:score(c)>-45,val:'امتیاز '+score(c)},
  {label:'هشدار دامپ قوی ندارد',ok:pd.dump<65,val:'امتیاز دامپ '+pd.dump+' · پامپ '+pd.pump},
  {label:'خیلی نزدیک سقف تاریخی نیست (فاصله بیش از ۱۰٪)',ok:c.ath_change_percentage!=null?c.ath_change_percentage<-10:null,
   val:pct(c.ath_change_percentage)},
  {label:'احساسات اجتماعی منفی قوی نیست',ok:soc.socialScore!=null?soc.socialScore>-40:null,
   val:soc.socialScore!=null?soc.socialScore+' · '+(soc.socialLabel||''):'داده اجتماعی کافی نیست — صفحه ارز را باز کن'},
  {label:'جفت فیوچرز/بازار فعال دارد',ok:!!futures[c.symbol.toUpperCase()+'USDT'],
   val:futures[c.symbol.toUpperCase()+'USDT']?'دارد':'برای این ارز داده فیوچرز نیست'}];
}
function renderChecklist(){
 const sel=$('chkCoin'),el=$('chkOut');if(!sel||!el)return;
 if(!coins.length){el.innerHTML='<p class="small">اول داده بازار باید دریافت شود.</p>';return}
 if(!sel.options.length){sel.innerHTML=coins.map(c=>'<option value="'+c.id+'">'+c.name+' ('+c.symbol.toUpperCase()+')</option>').join('')}
 const c=coins.find(x=>x.id===sel.value)||coins[0];sel.value=c.id;
 const auto=checklistAuto(c);
 const manual=CHK_MANUAL.map(([k])=>!!(chkManual[c.id]&&chkManual[c.id][k]));
 const sc=checklistScore(auto,manual);
 el.innerHTML='<div class="toolOut">✅ <b>'+escHtml(c.name)+' ('+c.symbol.toUpperCase()+')</b> · قیمت: <b>'+money(c.current_price)+'</b>'+
  (usdtToman?' · '+fmt(c.current_price*usdtToman,0)+' تومان':'')+
  '<br>امتیاز چک‌لیست: <b>'+(sc.score!=null?sc.score+' از ۱۰۰':'—')+'</b> ('+sc.done+' از '+sc.total+' مورد تأیید شده)'+
  '<div class="meter"><i class="'+(sc.score>=70?'mp':'md')+'" style="width:'+(sc.score||0)+'%"></i></div>'+
  (sc.score>=85?'🟢 چک‌لیست تقریباً کامل است؛ باز هم با حجم کم و حد ضرر شروع کن.':
   sc.score>=60?'🟡 چند مورد مانده؛ قبل از خرید کاملشان کن.':
   '🔴 هنوز برای خرید آماده نیست؛ موارد قرمز و تیک‌نخورده را بررسی کن.')+'</div>'+
  '<h4>🤖 بررسی خودکار از داده برنامه</h4>'+
  auto.map(a=>'<div class="row"><span>'+(a.ok==null?'⚪':a.ok?'✅':'❌')+' '+a.label+'</span><b>'+escHtml(a.val)+'</b></div>').join('')+
  '<h4>✋ بررسی دستی تو</h4>'+
  CHK_MANUAL.map(([k,label],i)=>'<div class="chkRow"><span>'+label+'</span><input type="checkbox" '+(manual[i]?'checked':'')+
   ' onchange="setChkManual(\''+c.id+'\',\''+k+'\',this.checked)"></div>').join('')+
  '<button class="btn" onclick="openCoin(\''+c.id+'\')">🪙 صفحه کامل '+escHtml(c.name)+' (کانترکت، از کجا بخرم، امنیت)</button>'+
  '<button class="btn" onclick="gotoTab(\'safety\')">🛡️ بررسی امنیت توکن و کانترکت</button>'+
  '<p class="small">این چک‌لیست ریسک را کم می‌کند ولی سود را تضمین نمی‌کند؛ هیچ ارزی را فقط با یک سیگنال نخر.</p>';
}
function setChkManual(id,key,on){
 chkManual[id]=chkManual[id]||{};chkManual[id][key]=!!on;lsSet('chkManual',chkManual);renderChecklist()}
function openChecklist(id){closeModal();gotoTab('checklist');
 const sel=$('chkCoin');if(sel&&id){if(!sel.options.length)renderChecklist();sel.value=id}renderChecklist()}

// ----- 🔍 جست‌وجوی همه ارزها + کانترکت + از کجا بخرم -----
let recentSearches=lsJSON('recentSearches',[]);
function saveRecentSearch(q){
 q=String(q||'').trim();if(q.length<2)return;
 recentSearches=[q,...recentSearches.filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,8);
 lsSet('recentSearches',recentSearches);renderRecentSearches()}
function renderRecentSearches(){
 const el=$('recentSearches');if(!el)return;
 el.innerHTML=recentSearches.length?'<span class="small">جست‌وجوهای اخیر:</span> '+
  recentSearches.map(q=>'<button class="miniBtn" onclick="useRecentSearch(decodeURIComponent(\''+enc(q)+'\'))">'+escHtml(q.length>26?q.slice(0,26)+'…':q)+'</button>').join('')+
  '<button class="miniBtn" onclick="recentSearches=[];lsSet(\'recentSearches\',[]);renderRecentSearches()">🗑️ پاک کردن</button>':''}
function useRecentSearch(q){$('search').value=q;query=q;render();
 if(detectContract(q))searchContract();else filtered().slice(0,20).forEach(c=>ensureLiveSymbol(c.symbol))}
async function pasteSearch(){
 const t=await readClipboardText();
 if(t&&t.trim()){const v=t.trim();$('search').value=v;query=v;refreshContractBtn();toast('📋 کانترکت چسبانده شد');
  if(detectContract(v))searchContract();else toast('📋 چسبانده شد؛ اگر کانترکت کامل بود خودکار جست‌وجو می‌شود، وگرنه نام/نماد ارز را کامل کن.');return}
 toast('⚠️ حافظه گوشی خالی است یا دسترسی ممکن نشد؛ اول کانترکت را از منبع رسمی کپی کن، بعد دوباره روی 📋 چسباندن کانترکت بزن.');
 try{$('search').focus()}catch(e){}}
const CG_PLAT_BY_CHAIN={ethereum:'ethereum',eth:'ethereum',bsc:'binance-smart-chain','bnb':'binance-smart-chain',polygon:'polygon-pos',arbitrum:'arbitrum-one',base:'base',avalanche:'avalanche',optimism:'optimism',solana:'solana',tron:'tron',fantom:'fantom',cronos:'cronos',linea:'linea',scroll:'scroll',mantle:'mantle',blast:'blast',zksync:'zksync',celo:'celo',gnosis:'xdai',pulsechain:'pulsechain'};
function refreshContractBtn(){
 const b=$('contractSearchBtn');if(!b)return;
 const v=($('search')&&$('search').value)||'';
 const det=typeof detectContract==='function'?detectContract(v):null;
 b.classList.toggle('ready',!!(det&&det.full));
 b.textContent=det&&det.full?'🔎 جست‌وجوی کانترکت (آماده — بزن)':'🔎 جست‌وجوی کانترکت'}
function exampleContract(){$('search').value='0xdAC17F958D2ee523a2206206994597C13D831ec7';query=$('search').value;refreshContractBtn();searchContract()}
let _contractRun=0;
async function searchContract(){
 const raw=($('search').value||'').trim();
 const box=$('contractResults');if(!box)return;
 if(!raw)return toast('نام ارز، نماد یا آدرس کانترکت را وارد کن');
 const det=detectContract(raw);
 const q=det?det.addr:raw.replace(/\s+/g,' ');
 if(det&&$('search').value.trim()!==det.addr)$('search').value=det.addr;
 saveRecentSearch(q);
 if(det&&!det.full){
  box.innerHTML='<div class="card"><h3>🔍 نتیجه جست‌وجوی کانترکت</h3><p class="small">⚠️ این آدرس <b>ناقص</b> است ('+q.length+' نویسه) و هیچ منبعی با کانترکت ناقص ارز را پیدا نمی‌کند. آدرس کامل را از منبع رسمی پروژه کپی و بچسبان؛ کانترکت شبکه‌های EVM باید ۴۲ نویسه و با 0x باشد و کانترکت ترون ۳۴ نویسه و با T.</p></div>';
  return;
 }
 const run=++_contractRun;
 const srcLog=[];
 const status=(msg)=>{if(run!==_contractRun)return;
  box.innerHTML='<div class="card"><div class="loading">⏳🔍 '+msg+'</div>'+
  (srcLog.length?'<p class="small">'+srcLog.map(escHtml).join('<br>')+'</p>':'')+'</div>'};
 // کش تازه: نتیجه قبلی همان لحظه دیده شود، بعد در پس‌زمینه تازه شود
 let cachedHtml='';
 try{const c=JSON.parse(localStorage.getItem('contractCache:'+q.toLowerCase())||'null');
  if(c&&c.html&&Date.now()-c.ts<30*60000)cachedHtml=c.html}catch(e){}
 if(cachedHtml){box.innerHTML='<div class="warnBox">📦 نتیجه ذخیره‌شده همین کانترکت؛ در حال تازه‌سازی از منابع…</div>'+cachedHtml}
 else status('در حال جست‌وجوی کانترکت… اول DexScreener بررسی می‌شود.');
 const attempt=async(label,url,ms)=>{
  const t0=Date.now();
  try{const d=await fjContract(url,ms||7000);
   const rawN=Array.isArray(d)?d.length:(d&&Array.isArray(d.pairs)?d.pairs.length:(d&&Array.isArray(d.data)?d.data.length:(d&&d.id?1:0)));
   srcLog.push('✅ '+label+' پاسخ داد — '+rawN+' نتیجه خام ('+Math.round((Date.now()-t0)/100)/10+' ثانیه)');
   return d}catch(e){const m=e&&e.message?String(e.message):'';
   srcLog.push('⚠️ '+label+': '+(m==='429'?'محدودیت موقت درخواست (429)':m==='404'?'پیدا نشد (404)':m==='403'?'دسترسی از این شبکه رد شد (403)؛ VPN را عوض کن':/^\d{3}$/.test(m)?'خطای سرور ('+m+')':'در دسترس نیست؛ اینترنت/VPN را بررسی کن'));
   return null}};
 try{
  const sameAddr=a=>a&&String(a).toLowerCase()===q.toLowerCase();
  let pairs=[];
  const pushDex=d=>{const arr=Array.isArray(d)?d:((d&&d.pairs)||[]);arr.forEach(p=>{
   if(!p.baseToken||!p.quoteToken)return;
   const isBase=sameAddr(p.baseToken.address),isQuote=sameAddr(p.quoteToken.address);
   if(det&&!isBase&&!isQuote&&!sameAddr(p.pairAddress))return;
   const tok=isQuote?p.quoteToken:p.baseToken;
   const quotePrice=(p.priceUsd&&p.priceNative)?(+p.priceUsd)/(+p.priceNative):null;
   pairs.push({chainId:p.chainId,dexId:p.dexId,pairAddress:p.pairAddress,url:p.url,
    baseToken:p.baseToken,quoteToken:p.quoteToken,tokenName:tok.name,tokenSymbol:tok.symbol,
    tokenAddress:tok.address,
    tokenPrice:isBase?+p.priceUsd:(isQuote?quotePrice:+p.priceUsd),
    liquidityUsd:p.liquidity&&p.liquidity.usd,volumeH24:p.volume&&p.volume.h24,src:'DexScreener'});
  })};
  // نسخه ۶٫۸: هر دو مسیر DexScreener (توکن + جست‌وجوی عمومی) هم‌زمان؛ نتیجه همان لحظه دیده می‌شود
  status('در حال جست‌وجو در DexScreener…');
  const dexJobs=[attempt('DexScreener (توکن)','https://api.dexscreener.com/latest/dex/tokens/'+encodeURIComponent(q),7000)];
  if(det&&det.full)dexJobs.push(attempt('DexScreener (جست‌وجو)','https://api.dexscreener.com/latest/dex/search?q='+encodeURIComponent(q),7000));
  (await Promise.all(dexJobs)).forEach(pushDex);
  if(pairs.length)status('✅ در DexScreener '+pairs.length+' استخر پیدا شد؛ در حال کامل کردن نتیجه…');
  // مرحله ۳: GeckoTerminal، شبکه‌به‌شبکه و توقف به محض پیدا شدن
  let geckoCoinId=null,geckoToken=null;
  const geckoNets=det&&det.type==='tron'?['tron']:det&&det.type==='solana'?['solana']:det&&det.type==='ton'?['ton']:['eth','bsc','polygon_pos','arbitrum','base','solana'];
  if(!pairs.length){
   status('در DexScreener چیزی نبود؛ جست‌وجو در GeckoTerminal (همه شبکه‌ها هم‌زمان)…');
   const geckoResults=await Promise.all(geckoNets.map(n=>
    attempt('GeckoTerminal '+n,'https://api.geckoterminal.com/api/v2/networks/'+n+'/tokens/'+encodeURIComponent(q)+'/pools?include=base_token,quote_token,dex',7000)
     .then(g=>({n,g}))));
   for(const {n,g} of geckoResults){
    if(run!==_contractRun)return;
    if(g&&g.data&&g.data.length){
     const inc={};(g.included||[]).forEach(i=>inc[i.id]=i);
     g.data.forEach(pool=>{
      const rel=pool.relationships||{},at=pool.attributes||{};
      const b=inc[rel.base_token&&rel.base_token.data&&rel.base_token.data.id];
      const qq=inc[rel.quote_token&&rel.quote_token.data&&rel.quote_token.data.id];
      if(!b||!qq)return;
      const isBase=sameAddr(b.attributes.address),isQuote=sameAddr(qq.attributes.address);
      if(det&&!isBase&&!isQuote)return;
      const tok=isQuote?qq:b;
      if(sameAddr(tok.attributes.address)){geckoToken=tok.attributes;if(tok.attributes.coingecko_coin_id)geckoCoinId=tok.attributes.coingecko_coin_id}
      const chain=String(pool.id||'').split('_')[0]||n;
      pairs.push({chainId:chain,dexId:(inc[rel.dex&&rel.dex.data&&rel.dex.data.id]||{}).attributes?.name||'DEX',
       pairAddress:at.address,url:'https://www.geckoterminal.com/'+chain+'/pools/'+at.address,
       baseToken:{name:b.attributes.name,symbol:b.attributes.symbol,address:b.attributes.address},
       quoteToken:{name:qq.attributes.name,symbol:qq.attributes.symbol,address:qq.attributes.address},
       tokenName:tok.attributes.name,tokenSymbol:tok.attributes.symbol,tokenAddress:tok.attributes.address,
       tokenPrice:+(isBase?at.base_token_price_usd:at.quote_token_price_usd)||null,
       liquidityUsd:+at.reserve_in_usd||null,volumeH24:at.volume_usd&&+at.volume_usd.h24,src:'GeckoTerminal'});
     });
    }
   }
  }
  const seen=new Set();
  pairs=pairs.filter(p=>{const k=(p.chainId+'|'+String(p.pairAddress).toLowerCase());if(seen.has(k))return false;seen.add(k);return true})
   .sort((a,b)=>(b.liquidityUsd||0)-(a.liquidityUsd||0)).slice(0,10);
  // CoinGecko: حداکثر دو شبکه محتمل، بدون صف طولانی درخواست
  let cgCoin=null;
  const chainGuess=(pairs[0]&&pairs[0].chainId)||(det&&det.type!=='evm'?det.type:null);
  if(geckoCoinId){
   const inL=coins.find(c=>c.id===geckoCoinId);
   cgCoin={plat:CG_PLAT_BY_CHAIN[chainGuess]||chainGuess||'',id:geckoCoinId,
    name:(inL&&inL.name)||(geckoToken&&geckoToken.name)||geckoCoinId,
    symbol:((inL&&inL.symbol)||(geckoToken&&geckoToken.symbol)||'').toUpperCase(),platforms:{}};
  }else if(det&&det.full){
   let plats=[];
   if(CG_PLAT_BY_CHAIN[chainGuess])plats=[CG_PLAT_BY_CHAIN[chainGuess]];
   else if(det.type==='tron')plats=['tron'];
   else if(det.type==='solana')plats=['solana'];
   else if(det.type==='ton')plats=['the-open-network'];
   else plats=['ethereum','binance-smart-chain'];
   status('در حال بررسی CoinGecko…');
   const cgResults=await Promise.all(plats.map(p=>
    attempt('CoinGecko '+p,'https://api.coingecko.com/api/v3/coins/'+p+'/contract/'+encodeURIComponent(q),7000)
     .then(d=>({p,d}))));
   for(const {p,d} of cgResults){
    if(d&&d.id){cgCoin={plat:p,id:d.id,name:d.name,symbol:(d.symbol||'').toUpperCase(),platforms:d.platforms||{}};break}
   }
  }
  if(run!==_contractRun)return;
  const inList=cgCoin?coins.find(c=>c.id===cgCoin.id):null;
  const topPair=pairs[0];
  const coinName=(cgCoin&&cgCoin.name)||(topPair&&topPair.tokenName)||'';
  const coinSym=(cgCoin&&cgCoin.symbol)||(topPair&&String(topPair.tokenSymbol||'').toUpperCase())||'';
  const netName=(cgCoin&&cgCoin.plat)||(topPair&&topPair.chainId)||'';
  const livePrice=(inList&&inList.current_price)||(topPair&&topPair.tokenPrice)||null;
  const symSet=[...new Set(pairs.map(p=>String(p.tokenSymbol||'').toUpperCase()))];
  let html='<div class="card"><h3>🔍 نتیجه جست‌وجوی کانترکت</h3>';
  if(!det)html+='<p class="small">این متن شبیه آدرس کانترکت کامل نیست؛ نتیجه‌های زیر از جست‌وجوی DexScreener و GeckoTerminal آمده‌اند. برای جست‌وجوی دقیق، آدرس کامل کانترکت را بچسبان.</p>';
  if(symSet.length>1)html+='<div class="warnBox">⚠️ چند توکن با نمادهای مختلف پیدا شد؛ توکن تقلبی با اسم مشابه زیاد است. <b>کانترکت را حتماً با منبع رسمی پروژه مقایسه کن.</b></div>';
  if(coinName){
   html+='<div class="row"><span>✅ پیدا شد: <b style="direction:ltr;display:inline-block">'+escHtml(coinName)+
    ' ('+escHtml(coinSym)+')</b><br><small class="small">شبکه: '+escHtml(netName)+
    ' · کانترکت: <span style="direction:ltr;display:inline-block">'+escHtml(q)+'</span></small></span>'+
    (inList?starBtn(inList):'')+'</div>'+copyBtns(q)+
    (livePrice?'<div class="row"><span>قیمت</span><b>'+money(livePrice)+
      (usdtToman?' · '+fmt(livePrice*usdtToman,0)+' تومان':'')+'</b></div>':'')+
    (inList?'<button class="btn" onclick="openCoin(\''+inList.id+'\')">🪙 صفحه کامل '+escHtml(inList.name)+'</button>'
     :'<p class="small">این ارز در فهرست ۲۵۰ ارز برنامه نیست، ولی از لینک‌های امن زیر می‌توانی خریدش را بررسی کنی.</p>')+
    '<button class="miniBtn" onclick="safetyFromDetail(\''+escHtml(String(netName))+'\',\''+escHtml(q)+'\')">🛡️ بررسی امنیت این توکن</button>'+
    (cgCoin?'<div id="searchBuyBox"><p class="small">در حال دریافت صرافی‌های خرید و فروش…</p></div>':'');
  }
  if(pairs.length){
   html+='<h4>💧 استخرهای DEX این کانترکت</h4>'+pairs.map(p=>
    '<div class="buyRow"><b style="direction:ltr;display:inline-block">'+escHtml(p.tokenName||'')+
    ' ('+escHtml(p.tokenSymbol||'')+')</b> در <b style="direction:ltr;display:inline-block">'+escHtml(p.dexId)+'</b>'+
    ' · شبکه: <b style="direction:ltr;display:inline-block">'+escHtml(p.chainId)+'</b>'+
    ((p.liquidityUsd||0)<1000?' <span class="badge sell">⚠️ نقدینگی خیلی کم</span>':'')+
    '<div class="small">جفت: <b style="direction:ltr;display:inline-block">'+escHtml(p.baseToken.symbol)+'/'+escHtml(p.quoteToken.symbol)+'</b>'+
    ' · قیمت: <b>'+money(p.tokenPrice)+'</b>'+(usdtToman&&p.tokenPrice?' ('+fmt(p.tokenPrice*usdtToman,0)+' تومان)':'')+
    '<br>نقدینگی: <b>'+money(p.liquidityUsd)+'</b> · حجم ۲۴ساعته: <b>'+money(p.volumeH24)+'</b> · منبع: '+escHtml(p.src)+
    '<br>کانترکت توکن: <span style="direction:ltr;display:inline-block">'+escHtml(p.tokenAddress||q)+'</span>'+
    copyBtns(p.chainId+'\n'+(p.tokenAddress||q))+
    '<br>آدرس استخر: <span style="direction:ltr;display:inline-block">'+escHtml(p.pairAddress)+'</span>'+
    copyBtns(p.chainId+'\n'+p.pairAddress)+'</div>'+
    '<button class="miniBtn" onclick="safetyFromDetail(\''+escHtml(p.chainId)+'\',\''+escHtml(p.tokenAddress||q)+'\')">🛡️ بررسی امنیت این توکن</button>'+
    dexBuyBtn({dexId:p.dexId,chainId:p.chainId,tokenAddress:p.tokenAddress||q,tokenSymbol:p.tokenSymbol,liquidityUsd:p.liquidityUsd,pairUrl:p.url})+'</div>').join('');
  }
  if(!coinName&&!pairs.length)
   html+='<p class="small">❌ برای این کانترکت چیزی در DexScreener، GeckoTerminal و CoinGecko پیدا نشد. آدرس و شبکه را چک کن؛ ممکن است توکن خیلی جدید، بدون استخر/نقدینگی، روی شبکه‌ای دیگر یا تقلبی باشد. اگر وضعیت منابع پایین خطای شبکه/403/429 نشان می‌دهد، VPN یا اینترنت را عوض کن و دوباره تلاش کن. بدون بررسی امنیت و منبع رسمی، نخر.</p>';
  html+='<p class="small">🧪 وضعیت منابع:<br>'+srcLog.map(escHtml).join('<br>')+'</p>';
  html+='<div class="copyRow"><button class="miniBtn" onclick="searchContract()">🔄 تلاش دوباره</button><button class="miniBtn" onclick="exampleContract()">🧪 تست با کانترکت تتر (USDT)</button></div>';
  if(coinName||pairs.length){try{localStorage.setItem('contractCache:'+q.toLowerCase(),JSON.stringify({ts:Date.now(),html}))}catch(e){}}
  else if(cachedHtml)html+='<div class="warnBox">📦 نتیجه ذخیره‌شده قبلی همین کانترکت؛ قیمت‌ها ممکن است قدیمی باشند:</div>'+cachedHtml;
  html+='<p class="small">🛡️ ضد فیشینگ: لینک‌ها فقط از CoinGecko، DexScreener و GeckoTerminal می‌آیند، دامنه مقصد کنار هر دکمه نوشته شده و لینک تأییدنشده قابل کلیک نیست.</p></div>';
  box.innerHTML=html;
  box.scrollIntoView({behavior:'smooth',block:'start'});
  if(cgCoin){
   try{const d=await fj('https://api.coingecko.com/api/v3/coins/'+cgCoin.id+
     '?localization=false&tickers=true&market_data=false&community_data=false&developer_data=false',10000);
    const bb=$('searchBuyBox');
    if(bb){const fakeCoin=inList||{id:cgCoin.id,name:cgCoin.name,symbol:cgCoin.symbol,current_price:livePrice||0};
     bb.innerHTML=renderBuySection(fakeCoin,d.tickers||[]);
     const dexBox=bb.querySelector('#dexBuyBox');
     if(dexBox&&pairs.length)dexBox.innerHTML='<p class="small">استخرهای DEX در بخش پایین همین نتیجه آمده‌اند.</p>';
     else if(dexBox)loadDexBuyInto(dexBox,fakeCoin,Object.keys(cgCoin.platforms||{}).length?cgCoin.platforms:{[cgCoin.plat]:q});
    }
   }catch(e){const bb=$('searchBuyBox');if(bb)bb.innerHTML='<p class="small">دریافت فهرست صرافی‌های متمرکز ناموفق بود'+(e&&e.message==='429'?' (محدودیت موقت CoinGecko)':'')+'؛ استخرهای DEX پایین را ببین.</p>'}
  }
 }catch(e){if(run!==_contractRun)return;
  box.innerHTML='<div class="card"><p class="small">⚠️ جست‌وجوی کانترکت ناموفق بود ('+escHtml(String(e&&e.message||e).slice(0,80))+')؛ اینترنت/VPN را بررسی کن.</p><p class="small">'+srcLog.map(escHtml).join('<br>')+'</p><div class="copyRow"><button class="miniBtn" onclick="searchContract()">🔄 تلاش دوباره</button><button class="miniBtn" onclick="exampleContract()">🧪 تست با کانترکت تتر (USDT)</button></div></div>'}
}
async function loadDexBuyInto(box,c,platforms){
 const sym=c.symbol.toUpperCase();let pairs=[];
 const addrs=Object.values(platforms||{}).filter(Boolean).slice(0,3);
 for(const a of addrs){try{const d=await fj('https://api.dexscreener.com/latest/dex/tokens/'+encodeURIComponent(a),9000);
   (d.pairs||[]).forEach(p=>{if(p.baseToken&&p.baseToken.address&&p.baseToken.address.toLowerCase()===String(a).toLowerCase())pairs.push(p)})}catch(e){}}
 const seen=new Set();
 pairs=pairs.filter(p=>p.liquidity&&p.liquidity.usd>5000&&!seen.has(p.pairAddress)&&(seen.add(p.pairAddress),true))
  .sort((a,b)=>(b.liquidity.usd||0)-(a.liquidity.usd||0)).slice(0,8);
 box.innerHTML=pairs.length?pairs.map(p=>'<div class="buyRow"><b style="direction:ltr;display:inline-block">'+escHtml(p.dexId)+
  '</b> · شبکه: <b style="direction:ltr;display:inline-block">'+escHtml(p.chainId)+'</b>'+
  '<div class="small">جفت: <b style="direction:ltr;display:inline-block">'+escHtml(p.baseToken.symbol)+'/'+escHtml(p.quoteToken.symbol)+'</b>'+
  ' · قیمت: <b>'+money(+p.priceUsd)+'</b>'+(usdtToman&&p.priceUsd?' ('+fmt(+p.priceUsd*usdtToman,0)+' تومان)':'')+
  '<br>نقدینگی: <b>'+money(p.liquidity.usd)+'</b> · حجم ۲۴ساعته: <b>'+money(p.volume&&p.volume.h24)+'</b>'+
  '<br>کانترکت توکن: <span style="direction:ltr;display:inline-block">'+escHtml(p.baseToken.address)+'</span>'+
  copyBtns(p.chainId+'\n'+p.baseToken.address)+'</div>'+
  dexBuyBtn({dexId:p.dexId,chainId:p.chainId,tokenAddress:p.baseToken.address,tokenSymbol:p.baseToken.symbol,liquidityUsd:p.liquidity&&p.liquidity.usd,pairUrl:p.url})+'</div>').join('')
  :'<p class="small">برای این ارز استخر DEX معتبری با نقدینگی کافی پیدا نشد؛ از صرافی‌های متمرکز بالا بررسی کن.</p>';
}


// ===== نسخه ۲٫۴: چارت حرفه‌ای + کارت سیگنال + پورتفوی حرفه‌ای + آموزش + تتر چندمنبعی + کم‌مصرف + فونت + گزارش =====
// V24-PURE-START
function portfolioAnalytics(rows,btcPrice){
 const valid=rows.filter(r=>r.val!=null);
 const total=valid.reduce((a,r)=>a+r.val,0),cost=valid.reduce((a,r)=>a+r.cost,0);
 const alloc=valid.map(r=>({sym:r.h.sym,pct:total?r.val/total*100:0,val:r.val,plp:r.plp}));
 const sorted=[...valid].filter(r=>r.plp!=null).sort((a,b)=>b.plp-a.plp);
 const hhi=alloc.reduce((a,x)=>a+Math.pow(x.pct/100,2),0);
 const divScore=valid.length?Math.max(0,Math.min(100,Math.round((1-hhi)*100))):null;
 const btcQty=btcPrice&&cost?cost/btcPrice:null;
 return{total,cost,pl:total-cost,plp:cost?(total-cost)/cost*100:null,alloc,
  best:sorted[0]?{sym:sorted[0].h.sym,plp:sorted[0].plp}:null,
  worst:sorted.length?{sym:sorted[sorted.length-1].h.sym,plp:sorted[sorted.length-1].plp}:null,
  divScore,btcQty,btcValue:btcQty!=null&&btcPrice?btcQty*btcPrice:null};
}
function tetherSpread(rows){
 const ok=rows.filter(r=>r.price>0);
 if(!ok.length)return null;
 const buy=[...ok].sort((a,b)=>a.price-b.price)[0];
 const sell=[...ok].sort((a,b)=>b.price-a.price)[0];
 return{bestBuy:buy,bestSell:sell,spread:sell.price-buy.price,
  spreadPct:buy.price?(sell.price-buy.price)/buy.price*100:null,
  avg:ok.reduce((a,r)=>a+r.price,0)/ok.length};
}
// V24-PURE-END

// ----- 📊 چارت حرفه‌ای با ابزار رسم -----
let drawMode='none',drawings=lsJSON('drawings',{}),chartGeom=null,drawDraft=null;
function drawKey(){return (indState.sym||'')+':'+indTf}
function setDrawMode(m){drawMode=m;
 document.querySelectorAll('[data-drawmode]').forEach(b=>b.classList.toggle('on',b.dataset.drawmode===m));
 const cv=$('priceChart');if(cv)cv.style.touchAction=m==='none'?'auto':'none';
 toast(m==='trend'?'✏️ روی نمودار بکش تا خط روند رسم شود':m==='hline'?'➖ روی نمودار بزن تا خط حمایت/مقاومت کشیده شود':'🖐️ حالت رسم خاموش شد')}
function undoDrawing(){const k=drawKey();if(drawings[k]&&drawings[k].length){drawings[k].pop();lsSet('drawings',drawings);drawIndCharts();toast('↩️ آخرین رسم حذف شد')}}
function clearDrawings(){drawings[drawKey()]=[];lsSet('drawings',drawings);drawIndCharts();toast('🧹 رسم‌های این ارز و تایم‌فریم پاک شد')}
function chartPos(ev,cv){
 const r=cv.getBoundingClientRect();
 const t=ev.touches&&ev.touches[0]?ev.touches[0]:ev;
 return{x:(t.clientX-r.left)/r.width,y:(t.clientY-r.top)/r.height};
}
function attachDrawing(){
 const cv=$('priceChart');if(!cv||cv.dataset.drawBound)return;cv.dataset.drawBound='1';
 cv.addEventListener('pointerdown',ev=>{
  if(drawMode==='none')return;ev.preventDefault();tapVibrate();
  const p=chartPos(ev,cv);
  if(drawMode==='hline'){
   const k=drawKey();drawings[k]=drawings[k]||[];
   drawings[k].push({type:'hline',y:p.y});lsSet('drawings',drawings);drawIndCharts();
   toast('➖ خط حمایت/مقاومت کشیده شد');
  }else drawDraft={type:'trend',x1:p.x,y1:p.y,x2:p.x,y2:p.y};
 });
 cv.addEventListener('pointermove',ev=>{
  if(!drawDraft)return;ev.preventDefault();
  const p=chartPos(ev,cv);drawDraft.x2=p.x;drawDraft.y2=p.y;drawIndCharts();
 });
 const finish=ev=>{
  if(!drawDraft)return;
  const k=drawKey();drawings[k]=drawings[k]||[];
  if(Math.abs(drawDraft.x2-drawDraft.x1)>0.02||Math.abs(drawDraft.y2-drawDraft.y1)>0.02){
   drawings[k].push(drawDraft);lsSet('drawings',drawings);toast('✏️ خط روند رسم و ذخیره شد')}
  drawDraft=null;drawIndCharts();
 };
 cv.addEventListener('pointerup',finish);cv.addEventListener('pointercancel',finish);
}
function paintDrawings(x,W,H){
 const list=[...(drawings[drawKey()]||[]),...(drawDraft?[drawDraft]:[])];
 list.forEach(d=>{
  x.lineWidth=3.2;x.setLineDash(d.type==='hline'?[10,7]:[]);
  x.strokeStyle=d.type==='hline'?'#f5b50a':'#26c6da';
  x.beginPath();
  if(d.type==='hline'){x.moveTo(30,d.y*H);x.lineTo(W-20,d.y*H)}
  else{x.moveTo(d.x1*W,d.y1*H);x.lineTo(d.x2*W,d.y2*H)}
  x.stroke();x.setLineDash([]);
  if(d.type==='hline'&&chartGeom){
   const price=chartGeom.mn+(1-(d.y*H-42)/(H-84))*(chartGeom.mx-chartGeom.mn);
   x.fillStyle='#f5b50a';x.font='bold 20px Arial';x.textAlign='right';
   x.fillText(money(price),W-26,d.y*H-8);
  }
 });
}
async function loadMtfMini(c){
 const el=$('mtfMini');if(!el)return;const sym=c.symbol.toUpperCase();
 const tfs=[['15m','۱۵ دقیقه'],['1h','۱ ساعته'],['4h','۴ ساعته'],['1d','روزانه']];
 el.innerHTML='<h4 style="margin:8px 0 4px">🖼️ نمودار کوچک چندتایم‌فریمی</h4><div class="grid2">'+
  tfs.map(([tf,label])=>'<div><div class="small" style="text-align:center">'+label+'</div>'+
   '<canvas id="mini-'+tf+'" width="330" height="190" style="height:110px"></canvas>'+
   '<div class="small" id="miniTxt-'+tf+'" style="text-align:center">…</div></div>').join('')+'</div>';
 for(const[tf,label]of tfs){
  try{const k=await fetchIndKlines(sym,tf);const cv=$('mini-'+tf);if(!cv)continue;
   const closes=k.closes.slice(-60),chg=(closes[closes.length-1]/closes[0]-1)*100;
   drawSpark(cv,closes,chg>=0);
   const t=$('miniTxt-'+tf);if(t)t.innerHTML='<span class="'+cls(chg)+'">'+pct(chg)+'</span> · '+money(closes[closes.length-1]);
  }catch(e){const t=$('miniTxt-'+tf);if(t)t.textContent='برای این ارز داده‌ای نیست'}}
}

// ----- 🖼️ کارت سیگنال قابل اشتراک -----
function shareSignalCard(id){
 const c=coins.find(x=>x.id===id);if(!c)return;
 const s=score(c),pd=pdScoreCoin(c),price=c.current_price;
 const dir=s>=18?'خرید':s<=-18?'فروش':'خنثی';
 const entry=price,stop=dir==='فروش'?price*1.03:price*0.97,target=dir==='فروش'?price*0.94:price*1.06;
 const cv=document.createElement('canvas');cv.width=1080;cv.height=1350;
 const x=cv.getContext('2d');
 const grad=x.createLinearGradient(0,0,1080,1350);
 grad.addColorStop(0,'#0a0f1e');grad.addColorStop(1,'#1d2c55');
 x.fillStyle=grad;x.fillRect(0,0,1080,1350);
 x.fillStyle='#4f8cff';x.fillRect(0,0,1080,14);
 x.textAlign='center';x.fillStyle='#eef2ff';
 x.font='bold 64px Tahoma';x.fillText('💓 کریپتوپالس',540,120);
 x.font='bold 92px Arial';x.fillText(c.name,540,280);
 x.font='bold 54px Arial';x.fillStyle='#93a3c4';
 x.fillText(c.symbol.toUpperCase()+' / USDT',540,360);
 x.fillStyle=dir==='خرید'?'#16c784':dir==='فروش'?'#ea3943':'#f5b50a';
 x.font='bold 110px Tahoma';x.fillText(dir==='خرید'?'🟢 خرید':dir==='فروش'?'🔴 فروش':'🟡 خنثی',540,530);
 x.fillStyle='#eef2ff';x.font='52px Tahoma';
 x.fillText('امتیاز سیگنال: '+s,540,630);
 x.fillText('قیمت: '+money(price),540,720);
 if(usdtToman)x.fillText(fmt(price*usdtToman,0)+' تومان',540,800);
 x.font='46px Tahoma';x.fillStyle='#c7d2e8';
 x.fillText('ورود نمونه: '+money(entry),540,910);
 x.fillText('حد ضرر: '+money(stop),540,985);
 x.fillText('هدف: '+money(target),540,1060);
 x.fillText('پامپ: '+pd.pump+' · دامپ: '+pd.dump,540,1135);
 x.font='36px Tahoma';x.fillStyle='#93a3c4';
 x.fillText(new Date().toLocaleString('fa-IR'),540,1225);
 x.fillText('سیگنال قطعی نیست؛ مشاوره مالی محسوب نمی‌شود.',540,1290);
 const finish=()=>{
  const b64=cv.toDataURL('image/png').split(',')[1];
  if(window.Android&&Android.shareImagePng){Android.shareImagePng(b64,'کارت سیگنال '+c.symbol.toUpperCase())}
  else shareText('کارت سیگنال '+c.name+' ('+c.symbol.toUpperCase()+')\n'+dir+' · امتیاز '+s+'\nقیمت: '+money(price)+
   '\nورود نمونه: '+money(entry)+' · حد ضرر: '+money(stop)+' · هدف: '+money(target)+
   '\nسیگنال قطعی نیست؛ مشاوره مالی محسوب نمی‌شود.');
 };
 if(c.image){const img=new Image();img.crossOrigin='anonymous';
  img.onload=()=>{try{x.save();x.beginPath();x.arc(540,175,0,0,7);x.restore();
   x.drawImage(img,470,60,140,140)}catch(e){}finish()};
  img.onerror=finish;img.src=c.image;
  setTimeout(()=>{if(!shareSignalCard._done){shareSignalCard._done=true;finish()}},2500);
  shareSignalCard._done=false;
  const orig=finish;finish=()=>{if(shareSignalCard._done)return;shareSignalCard._done=true;orig()};
 }else finish();
}

// ----- 📈 تحلیل پورتفوی حرفه‌ای + تاریخچه ارزش -----
function renderPortfolioPro(rows,totVal,totCost,totRisk){
 const el=$('pfPro');if(!el)return;
 if(!rows||!rows.length){el.innerHTML='';return}
 const btc=coins.find(c=>c.id==='bitcoin');
 const a=portfolioAnalytics(rows,btc?btc.current_price:null);
 let hist=lsJSON('pfEquityHist',[]);
 const today=new Date().toISOString().slice(0,10);
 if(totVal>0&&(!hist.length||hist[hist.length-1].d!==today)){
  hist.push({d:today,v:Math.round(totVal)});hist=hist.slice(-90);lsSet('pfEquityHist',hist)}
 el.innerHTML='<h4 style="margin:10px 0 4px">📈 تحلیل حرفه‌ای پورتفوی</h4>'+
  '<div class="row"><span>تنوع‌بخشی پورتفوی</span><b>'+(a.divScore!=null?a.divScore+' از ۱۰۰':'—')+
   (a.divScore!=null?(a.divScore>=60?' 🟢 خوب':a.divScore>=35?' 🟡 متوسط':' 🔴 متمرکز روی چند ارز'):'')+'</b></div>'+
  (a.best?'<div class="row"><span>🏆 بهترین دارایی</span><b style="direction:ltr">'+a.best.sym+' '+pct(a.best.plp)+'</b></div>':'')+
  (a.worst?'<div class="row"><span>📉 ضعیف‌ترین دارایی</span><b style="direction:ltr">'+a.worst.sym+' '+pct(a.worst.plp)+'</b></div>':'')+
  '<div class="row"><span>ریسک تا حد ضررها</span><b class="down">'+money(totRisk)+
   (totVal?' ('+(totRisk/totVal*100).toFixed(1)+'٪ ارزش پورتفوی)':'')+'</b></div>'+
  (a.btcValue!=null?'<div class="row"><span>اگر به‌جای این پورتفوی فقط بیت‌کوین می‌خریدی</span><b>'+money(a.btcValue)+
   ' ('+fmt(a.btcQty,6)+' BTC)</b></div>'+
   '<p class="small">مقایسه تقریبی است: سرمایه واردشده‌ات با قیمت امروز بیت‌کوین سنجیده شده، نه با قیمت بیت‌کوین در روز خرید هر دارایی.</p>':'')+
  '<h4>🥧 سهم هر دارایی از پورتفوی</h4>'+
  a.alloc.sort((x,y)=>y.pct-x.pct).map(x=>'<div class="row"><span style="direction:ltr">'+x.sym+'</span><b>'+x.pct.toFixed(1)+'٪ · '+money(x.val)+'</b></div>'+
   '<div class="meter"><i class="mp" style="width:'+Math.min(100,x.pct)+'%"></i></div>').join('')+
  (hist.length>1?'<h4>📉 تاریخچه ارزش پورتفوی (روزانه)</h4><canvas id="pfHistCv" width="680" height="200" style="height:130px"></canvas>'+
   '<p class="small">از '+hist[0].d+' تا امروز · '+hist.length+' نقطه روزانه روی همین گوشی.</p>':'')+
  '<button class="btn" onclick="exportPortfolioReport()">📄 گزارش پورتفوی و ژورنال (قابل اشتراک/چاپ)</button>';
 const cv=$('pfHistCv');if(cv&&hist.length>1)drawSpark(cv,hist.map(h=>h.v),hist[hist.length-1].v>=hist[0].v);
}

// ----- 📄 گزارش پورتفوی و ژورنال -----
function exportPortfolioReport(){
 const priceMap={};coins.forEach(c=>priceMap[c.symbol.toUpperCase()]=c.current_price);
 const js=typeof journalStats==='function'?journalStats(journal,priceMap):null;
 const rows=holdings.map(h=>{const c=coins.find(x=>x.symbol.toUpperCase()===h.sym);
  const price=c?c.current_price:null,val=price!=null?price*h.amt:null;
  return{h,price,val,pl:val!=null?val-h.buy*h.amt:null}});
 const totVal=rows.reduce((a,r)=>a+(r.val||0),0),totCost=rows.reduce((a,r)=>a+r.h.buy*r.h.amt,0);
 const html='<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>گزارش کریپتوپالس</title>'+
  '<style>body{font-family:Tahoma,Arial;max-width:800px;margin:24px auto;padding:16px;color:#14203a}table{width:100%;border-collapse:collapse}th,td{border:1px solid #c7d2e8;padding:8px;text-align:center}h1{color:#1f5fe0}</style></head><body>'+
  '<h1>📈 گزارش پورتفوی و ژورنال — کریپتوپالس</h1><p>تاریخ: '+new Date().toLocaleString('fa-IR')+'</p>'+
  '<h2>💼 پورتفوی</h2><table><tr><th>ارز</th><th>مقدار</th><th>قیمت خرید</th><th>قیمت فعلی</th><th>ارزش</th><th>سود/ضرر</th><th>حد ضرر</th><th>حد سود</th></tr>'+
  (rows.length?rows.map(r=>'<tr><td>'+escHtml(r.h.sym)+'</td><td>'+fmt(r.h.amt,6)+'</td><td>'+money(r.h.buy)+'</td><td>'+
   (r.price!=null?money(r.price):'—')+'</td><td>'+(r.val!=null?money(r.val):'—')+'</td><td>'+
   (r.pl!=null?(r.pl>=0?'+':'')+money(r.pl):'—')+'</td><td>'+(r.h.sl?money(r.h.sl):'—')+'</td><td>'+(r.h.tp?money(r.h.tp):'—')+'</td></tr>').join('')
   :'<tr><td colspan="8">پورتفوی خالی است</td></tr>')+'</table>'+
  '<p>ارزش کل: <b>'+money(totVal)+'</b>'+(usdtToman?' ('+fmt(totVal*usdtToman,0)+' تومان)':'')+
  ' · سرمایه واردشده: <b>'+money(totCost)+'</b> · سود/ضرر: <b>'+money(totVal-totCost)+'</b></p>'+
  '<h2>📓 ژورنال معاملات</h2>'+
  (js?'<p>سود تحقق‌یافته: <b>'+money(js.totalRealized)+'</b> · معامله بسته‌شده: <b>'+js.closedTrades+
   '</b> · نرخ برد: <b>'+js.winRate.toFixed(1)+'٪</b> · سود باز: <b>'+money(js.openPl)+'</b></p>':'')+
  '<table><tr><th>تاریخ</th><th>ارز</th><th>خرید/فروش</th><th>مقدار</th><th>قیمت</th><th>یادداشت</th></tr>'+
  (journal.length?[...journal].reverse().slice(0,100).map(e=>'<tr><td>'+escHtml(e.date)+'</td><td>'+escHtml(e.symbol)+
   '</td><td>'+(e.side==='buy'?'خرید':'فروش')+'</td><td>'+fmt(e.amount,6)+'</td><td>'+money(e.price)+'</td><td>'+escHtml(e.note||'')+'</td></tr>').join('')
   :'<tr><td colspan="6">ژورنال خالی است</td></tr>')+'</table>'+
  '<p>ساخته‌شده با برنامه «کریپتوپالس» · این گزارش مشاوره مالی نیست.</p>'+
  '<script>window.onload=function(){setTimeout(function(){window.print()},600)}<\/script></body></html>';
 if(window.Android&&Android.shareHtmlReport){Android.shareHtmlReport(html,'گزارش-کریپتوپالس.html')}
 else shareText('📄 گزارش پورتفوی کریپتوپالس\nارزش کل: '+money(totVal)+'\nسرمایه: '+money(totCost)+
  '\nسود/ضرر: '+money(totVal-totCost)+(js?'\nژورنال: سود تحقق‌یافته '+money(js.totalRealized)+' · نرخ برد '+js.winRate.toFixed(1)+'٪':''));
 toast('📄 گزارش ساخته شد؛ از پنجره اشتراک می‌توانی آن را ذخیره یا چاپ (PDF) کنی');
}

// ----- 🎓 آموزش + واژه‌نامه + آزمون -----
const LESSONS=[
 ['spot-futures','اسپات و فیوچرز چه فرقی دارند؟','در اسپات خود ارز را می‌خری و مالک آن می‌شوی؛ اگر قیمت پایین بیاید فقط ارزش دارایی‌ات کم می‌شود. در فیوچرز روی جهت قیمت قرارداد می‌بندی، می‌توانی شورت هم بگیری و با اهرم معامله کنی، ولی خطر لیکویید شدن داری. برای شروع، اسپات امن‌تر است.'],
 ['leverage','اهرم و لیکویید یعنی چه؟','اهرم یعنی با مارجین کم، معامله بزرگ‌تر باز کنی. اهرم ۱۰ یعنی حرکت ۱۰٪ برخلاف جهت تو تقریباً کل مارجین را از بین می‌برد و لیکویید می‌شوی. اهرم سود و ضرر هر دو را چند برابر می‌کند؛ تازه‌کارها حداکثر اهرم ۳ تا ۵ و همیشه حد ضرر داشته باشند.'],
 ['rsi','اندیکاتور RSI','RSI قدرت حرکت را بین ۰ تا ۱۰۰ نشان می‌دهد. زیر ۳۰ یعنی اشباع فروش و احتمال برگشت بالا؛ بالای ۷۰ یعنی اشباع خرید و احتیاط. به‌تنهایی سیگنال قطعی نیست و در روند قوی می‌تواند مدت‌ها بالای ۷۰ بماند.'],
 ['macd-ema','MACD و میانگین متحرک EMA','EMA روند را نشان می‌دهد؛ قیمت بالای EMA200 یعنی روند بلندمدت صعودی. MACD مومنتوم را می‌سنجد؛ وقتی خط MACD بالای خط سیگنال برود مومنتوم صعودی می‌شود. کراس EMA20 بالای EMA50 را «کراس طلایی» می‌گویند.'],
 ['risk','مدیریت سرمایه و حد ضرر','در هر معامله حداکثر ۱ تا ۲٪ کل سرمایه را ریسک کن. قبل از ورود، حد ضرر و حد سود را مشخص کن و به آن‌ها پایبند بمان. هیچ‌وقت با پول قرضی یا پول لازم زندگی معامله نکن و همه سرمایه را روی یک ارز نگذار.'],
 ['wallet-sec','امنیت کیف پول','کلید خصوصی و عبارت بازیابی (Seed) را هرگز به هیچ‌کس و هیچ برنامه‌ای نده؛ حتی پشتیبانی صرافی. برای مبلغ زیاد از کیف پول سخت‌افزاری استفاده کن، احراز هویت دومرحله‌ای را فعال کن و آدرس مقصد را قبل از انتقال حرف‌به‌حرف چک کن.'],
 ['phishing','ضد فیشینگ و توکن تقلبی','توکن تقلبی با اسم و لوگوی مشابه زیاد است. همیشه کانترکت را از سایت یا توییتر رسمی پروژه بگیر و با کانترکت داخل برنامه مقایسه کن. دامنه سایت صرافی را قبل از ورود چک کن؛ لینک‌های داخل برنامه «کریپتوپالس» ضد فیشینگ بررسی می‌شوند.'],
 ['pumpdump','پامپ و دامپ را چطور زود بفهمیم؟','جهش ناگهانی حجم، حرکت سریع قیمت، ورود نهنگ‌ها، فاندینگ افراطی و داغ شدن شبکه‌های اجتماعی نشانه‌های هشدارند. امتیاز پامپ/دامپ برنامه همین عوامل را کنار هم می‌گذارد، ولی هیچ هشداری قطعی نیست؛ بعد از پامپ تند، خرید هیجانی معمولاً ضرر دارد.']];
const GLOSSARY=[['لانگ (Long)','خرید فیوچرز با انتظار رشد قیمت'],['شورت (Short)','فروش فیوچرز با انتظار ریزش قیمت'],
 ['لیکویید','بسته شدن اجباری معامله و از دست رفتن مارجین'],['فاندینگ','پرداخت دوره‌ای بین لانگ‌ها و شورت‌ها در فیوچرز'],
 ['دامیننس بیت‌کوین','سهم بیت‌کوین از کل ارزش بازار کریپتو'],['دامیننس تتر','سهم تتر از کل بازار؛ بالا رفتنش یعنی پول سمت امن می‌رود'],
 ['هانی‌پات','توکنی که می‌شود خرید ولی نمی‌شود فروخت'],['اسلیپیج','اختلاف قیمت مورد انتظار و قیمت واقعی اجرا'],
 ['حد ضرر','قیمتی که معامله با ضرر محدود بسته می‌شود'],['ارزش بازار','قیمت ضربدر تعداد کل توکن‌های در گردش'],
 ['نقدینگی','راحتی خرید و فروش بدون جابه‌جا کردن زیاد قیمت'],['آربیتراژ','سود از اختلاف قیمت یک ارز در دو بازار']];
const QUIZ=[
 {q:'اهرم ۱۰ یعنی حرکت چند درصدی برخلاف جهت، تقریباً مارجین را از بین می‌برد؟',opts:['۱٪','۱۰٪','۵۰٪'],a:1},
 {q:'RSI زیر ۳۰ معمولاً یعنی چه؟',opts:['اشباع خرید','اشباع فروش','بازار بسته است'],a:1},
 {q:'کدام را هرگز نباید به کسی بدهی؟',opts:['آدرس عمومی کیف پول','عبارت بازیابی (Seed)','نام ارز'],a:1},
 {q:'دامیننس تتر بالا برود معمولاً یعنی چه؟',opts:['پول سمت امن می‌رود','حتماً پامپ می‌شود','کارمزد صفر می‌شود'],a:0}];
let learnDone=lsJSON('learnDone',{}),quizAns=lsJSON('quizAns',{});
function renderLearn(){
 const el=$('learnList');if(!el)return;
 const done=LESSONS.filter(([k])=>learnDone[k]).length;
 $('learnProgress').innerHTML='<div class="toolOut">🎓 پیشرفت آموزش: <b>'+done+' از '+LESSONS.length+' درس</b>'+
  '<div class="meter"><i class="mp" style="width:'+Math.round(done/LESSONS.length*100)+'%"></i></div></div>';
 el.innerHTML=LESSONS.map(([k,title,body],i)=>'<div class="pdCard"><div class="row"><span><b>'+(i+1)+'. '+title+'</b></span>'+
  '<label class="small">خواندم <input type="checkbox" '+(learnDone[k]?'checked':'')+
  ' onchange="learnDone[\''+k+'\']=this.checked;lsSet(\'learnDone\',learnDone);renderLearn()"></label></div>'+
  '<p class="small" style="font-size:13px">'+body+'</p></div>').join('');
 $('glossaryList').innerHTML=GLOSSARY.map(([w,d])=>'<div class="row"><span><b>'+w+'</b></span><span class="small" style="text-align:left">'+d+'</span></div>').join('');
 $('quizBox').innerHTML=QUIZ.map((q,qi)=>'<div class="pdCard"><b>'+(qi+1)+'. '+q.q+'</b>'+
  q.opts.map((o,oi)=>{const picked=quizAns[qi]===oi,correct=oi===q.a;
   return '<button class="btn" style="'+(picked?(correct?'background:linear-gradient(90deg,#078a55,#16c784)':'background:linear-gradient(90deg,#a1121c,#ea3943)'):'')+
    '" onclick="quizAns['+qi+']='+oi+';lsSet(\'quizAns\',quizAns);renderLearn()">'+o+(picked?(correct?' ✅':' ❌'):'')+'</button>'}).join('')+'</div>').join('')+
  '<p class="small">امتیاز آزمون: '+QUIZ.filter((q,qi)=>quizAns[qi]===q.a).length+' از '+QUIZ.length+'</p>';
}

// ----- 💵 نرخ تتر چندمنبعی -----
let tetherCache=null;
async function loadTetherRates(manual,btn){
 if(manual&&btn)setBtnLoading(btn,true);
 try{
  const jobs=[
   fj('https://api.nobitex.ir/v2/orderbook/USDTIRT',10000).then(d=>({name:'نوبیتکس (Nobitex)',
     price:d.lastTradePrice?+d.lastTradePrice/10:null,
     bid:d.bids&&d.bids[0]?+d.bids[0][0]/10:null,ask:d.asks&&d.asks[0]?+d.asks[0][0]/10:null,src:'nobitex.ir'})),
   fj('https://api.wallex.ir/v1/markets',10000).then(d=>{const s=d.result.symbols.USDTTMN.stats;
     return{name:'والکس (Wallex)',price:+s.lastPrice,bid:+s.bidPrice,ask:+s.askPrice,src:'wallex.ir'}}),
   fj('https://api.bitpin.ir/api/v1/mkt/tickers/',10000).then(d=>{const t=(d||[]).find(x=>x.symbol==='USDT_IRT');
     return{name:'بیت‌پین (Bitpin)',price:t?+t.price:null,bid:null,ask:null,src:'bitpin.ir'}}),
   fj('https://api.tabdeal.org/r/api/v1/depth?symbol=USDTIRT&limit=5',10000).then(d=>({
     name:'تبدیل (Tabdeal)',price:d.asks&&d.asks[0]?+d.asks[0][0]:null,
     bid:d.bids&&d.bids[0]?+d.bids[0][0]:null,ask:d.asks&&d.asks[0]?+d.asks[0][0]:null,src:'tabdeal.org'}))];
  const res=await Promise.allSettled(jobs);
  const rows=res.map((r,i)=>r.status==='fulfilled'?r.value:
   {name:['نوبیتکس (Nobitex)','والکس (Wallex)','بیت‌پین (Bitpin)','تبدیل (Tabdeal)'][i],price:null,err:true});
  tetherCache={t:Date.now(),rows};renderTetherRates();
  if(manual)toast('💵 نرخ تتر بروزرسانی شد');
 }finally{if(manual&&btn)setBtnLoading(btn,false)}
}
function renderTetherRates(){
 const el=$('tetherOut');if(!el)return;
 if(!tetherCache){el.innerHTML='<div class="loading">در حال دریافت نرخ تتر…</div>';return}
 const rows=tetherCache.rows,sp=tetherSpread(rows);
 el.innerHTML=(sp?'<div class="toolOut">💵 میانگین نرخ تتر: <b>'+fmt(sp.avg,0)+' تومان</b>'+
   '<br>🟢 ارزان‌ترین خرید: <b>'+escHtml(sp.bestBuy.name)+'</b> · '+fmt(sp.bestBuy.price,0)+' تومان'+
   '<br>🔴 گران‌ترین فروش: <b>'+escHtml(sp.bestSell.name)+'</b> · '+fmt(sp.bestSell.price,0)+' تومان'+
   '<br>اختلاف قیمت بین صرافی‌ها: <b>'+fmt(sp.spread,0)+' تومان ('+sp.spreadPct.toFixed(2)+'٪)</b></div>':'')+
  rows.map(r=>r.err||!r.price?'<div class="row"><span>'+escHtml(r.name)+'</span><b>ناموجود ⚠️</b></div>'
   :'<div class="row"><span><b>'+escHtml(r.name)+'</b><br><small class="small">منبع: '+escHtml(r.src||'')+
     (r.bid?' · خرید صرافی از تو: '+fmt(r.bid,0):'')+(r.ask?' · فروش صرافی به تو: '+fmt(r.ask,0):'')+'</small></span>'+
     '<b>'+fmt(r.price,0)+' تومان</b></div>').join('')+
  '<p class="small">آخرین دریافت: '+new Date(tetherCache.t).toLocaleString('fa-IR')+
  ' · قیمت‌ها از API عمومی خود صرافی‌ها می‌آیند و کارمزد معامله جداست؛ قبل از خرید و فروش، قیمت نهایی را داخل همان صرافی چک کن و فقط از دامنه رسمی وارد شو.</p>';
}

// ----- 📶 کم‌مصرف + آفلاین + 🔤 فونت -----
let dataSaver=false,fontScale='normal',contrastOn=false,fontFamily='default',fontPct=100;
const FONT_FAMILIES={default:"Tahoma,Arial,sans-serif",sans:"'Noto Sans Arabic','Segoe UI',sans-serif",serif:"'Noto Naskh Arabic',serif",condensed:"'Roboto Condensed','Noto Sans Arabic',sans-serif",mono:"'Roboto Mono',monospace"};
const FONT_LABELS={default:'پیش‌فرض',sans:'ساده',serif:'کتابی',condensed:'فشرده',mono:'تایپی'};
try{dataSaver=localStorage.getItem('dataSaver')==='1';
 fontScale=localStorage.getItem('fontScale')||'normal';
 contrastOn=localStorage.getItem('contrastOn')==='1';
 fontFamily=localStorage.getItem('fontFamily')||'default';if(!FONT_FAMILIES[fontFamily])fontFamily='default';
 fontPct=Math.max(80,Math.min(140,+localStorage.getItem('fontPct')||({small:88,normal:100,large:113,xlarge:125}[fontScale]||100)))}catch(e){}
function applyDisplaySettings(){
 fontPct=Math.max(80,Math.min(140,+fontPct||100));
 document.documentElement.style.setProperty('--appFont',FONT_FAMILIES[fontFamily]||FONT_FAMILIES.default);
 document.documentElement.style.fontSize=(16*fontPct/100)+'px';
 if(document.body)document.body.style.fontSize=(16*fontPct/100)+'px';
 try{if(window.Android&&Android.setTextZoom)Android.setTextZoom(fontPct)}catch(e){}
 document.querySelectorAll('[data-fontfamily]').forEach(b=>b.classList.toggle('on',b.dataset.fontfamily===fontFamily));
 const fr=$('fontPctRange');if(fr)fr.value=fontPct;
 const fv=$('fontPctVal');if(fv)fv.textContent=fontPct.toLocaleString('fa-IR')+'٪';
 const fp=$('fontPreview');if(fp){fp.style.fontFamily=FONT_FAMILIES[fontFamily];fp.style.fontSize=(16*fontPct/100)+'px'}
 document.documentElement.dataset.contrast=contrastOn?'high':'';
 document.querySelectorAll('[data-fontscale]').forEach(b=>b.classList.toggle('on',b.dataset.fontscale===fontScale));
 const ds=$('dataSaverToggle');if(ds)ds.checked=dataSaver;
 const ct=$('contrastToggle');if(ct)ct.checked=contrastOn;
 const st=$('displayStatus');
 if(st)st.textContent='حالت کم‌مصرف: '+(dataSaver?'📶 روشن (ارز کمتر، بروزرسانی کندتر، بدون عکس)':'خاموش')+
  ' · اندازه فونت: '+fontPct.toLocaleString('fa-IR')+'٪ · قلم: '+(FONT_LABELS[fontFamily]||'پیش‌فرض')+
  ' · کنتراست بالا: '+(contrastOn?'روشن':'خاموش');
 document.body.classList.toggle('dataSaver',dataSaver);
}
function setDataSaver(on){dataSaver=!!on;try{localStorage.setItem('dataSaver',on?'1':'0')}catch(e){}
 applyDisplaySettings();render();
 toast(on?'📶 حالت کم‌مصرف روشن شد؛ مصرف اینترنت و باتری کمتر می‌شود':'📶 حالت کم‌مصرف خاموش شد')}
function setFontScale(m){fontScale=m;fontPct={small:88,normal:100,large:113,xlarge:125}[m]||100;
 try{localStorage.setItem('fontScale',m);localStorage.setItem('fontPct',fontPct)}catch(e){}
 applyDisplaySettings();toast('🔤 اندازه فونت عوض شد')}
function setFontPct(v){fontPct=Math.max(80,Math.min(140,+v||100));
 fontScale=fontPct<=92?'small':fontPct<=106?'normal':fontPct<=119?'large':'xlarge';
 try{localStorage.setItem('fontPct',fontPct);localStorage.setItem('fontScale',fontScale)}catch(e){}
 applyDisplaySettings()}
function setFontFamily(m){fontFamily=FONT_FAMILIES[m]?m:'default';
 try{localStorage.setItem('fontFamily',fontFamily)}catch(e){}
 applyDisplaySettings();toast('🔡 قلم برنامه: '+(FONT_LABELS[fontFamily]||'پیش‌فرض'))}
function setContrast(on){contrastOn=!!on;try{localStorage.setItem('contrastOn',on?'1':'0')}catch(e){}
 applyDisplaySettings();toast(on?'◐ کنتراست بالا روشن شد':'◐ کنتراست بالا خاموش شد')}
function saveOfflineCache(){
 try{if(coins.length)lsSet('offlineMarket',{t:Date.now(),coins:coins.slice(0,250),usdtToman})}catch(e){}}
function loadOfflineCache(){
 const c=lsJSON('offlineMarket',null);
 if(c&&c.coins&&c.coins.length&&!coins.length){
  coins=c.coins;if(c.usdtToman)usdtToman=c.usdtToman;
  render();
  const u=$('updated');
  if(u)u.textContent='📴 آفلاین — آخرین داده ذخیره‌شده: '+new Date(c.t).toLocaleString('fa-IR');
  return true}
 return false}
function refreshOfflineBanner(){
 const b=$('offlineBanner');if(!b)return;
 const off=!navigator.onLine;
 b.style.display=off?'block':'none';
 if(off){const c=lsJSON('offlineMarket',null);
  b.textContent='📴 اینترنت قطع است؛ داده ذخیره‌شده نمایش داده می‌شود'+
   (c?' · آخرین بروزرسانی: '+new Date(c.t).toLocaleString('fa-IR'):'')}}


// ===== نسخه ۲٫۴ (ادامه): شخصی‌سازی + دستیار صوتی فارسی =====
// V25-PURE-START
const FA_COIN_NAMES={'بیت کوین':'BTC','بیت‌کوین':'BTC','اتریوم':'ETH','تتر':'USDT','ریپل':'XRP','سولانا':'SOL',
 'دوج کوین':'DOGE','دوج‌کوین':'DOGE','کاردانو':'ADA','ترون':'TRX','لایت کوین':'LTC','لایت‌کوین':'LTC',
 'پولکادات':'DOT','چین لینک':'LINK','شیبا':'SHIB','آوالانچ':'AVAX','یونی سواپ':'UNI','یونی‌سواپ':'UNI',
 'بایننس کوین':'BNB','پپه':'PEPE','تون کوین':'TON','تون‌کوین':'TON','استلار':'XLM','مونرو':'XMR','نییر':'NEAR','آپتوس':'APT','سویی':'SUI'};
function parseVoiceCommand(text){
 const t=String(text||'').trim().toLowerCase();
 if(!t)return{action:'empty'};
 const findSym=()=>{
  for(const[fa,sym]of Object.entries(FA_COIN_NAMES))if(t.includes(fa))return sym;
  const m=t.match(/\b([a-z]{2,10})\b/g);
  if(m){for(const w of m){const up=w.toUpperCase();
   if(['BTC','ETH','SOL','XRP','DOGE','ADA','TRX','LTC','DOT','LINK','SHIB','AVAX','UNI','BNB','PEPE','TON','XLM','XMR','NEAR','APT','SUI','USDT'].includes(up))return up}}
  return null};
 const sym=findSym();
 if(/خلاصه|وضعیت بازار|بازار چطور/.test(t))return{action:'summary'};
 if(/علاقه/.test(t))return{action:'tab',tab:'favs'};
 if(/فیوچرز/.test(t))return{action:'tab',tab:'futures'};
 if(/پورتفوی|دارایی/.test(t))return{action:'tab',tab:'portfolio'};
 if(/آلارم|هشدارها/.test(t))return{action:'tab',tab:'alerts'};
 if(/تنظیمات/.test(t))return{action:'tab',tab:'settings'};
 if(/پامپ|دامپ/.test(t))return{action:'tab',tab:'pumpdump'};
 if(/آموزش/.test(t))return{action:'tab',tab:'learn'};
 if(/نرخ تتر|قیمت تتر/.test(t))return{action:'tab',tab:'tether'};
 if(/سیگنال/.test(t)&&sym)return{action:'signal',sym};
 if(/قیمت/.test(t)&&sym)return{action:'price',sym};
 if(sym)return{action:'price',sym};
 return{action:'unknown',text:t};
}
const ACCENT_THEMES={
 blue:{name:'آبی 🔵',accent:'#4f8cff',accent2:'#7b4dff'},
 green:{name:'سبز 🟢',accent:'#16c784',accent2:'#0a8a5f'},
 purple:{name:'بنفش 🟣',accent:'#9b5cff',accent2:'#5b2ee5'},
 gold:{name:'طلایی 🟡',accent:'#f5b50a',accent2:'#d98a00'},
 red:{name:'قرمز 🔴',accent:'#ea3943',accent2:'#a1121c'},
 teal:{name:'فیروزه‌ای 🩵',accent:'#19c2c2',accent2:'#0e7c86'}};
// V25-PURE-END

// ----- 🎨 شخصی‌سازی -----
let accentTheme='blue',customAccent='',bgBrightness=100,density='comfort',homeTab='market',showRail=true,showStats=true;
try{accentTheme=localStorage.getItem('accentTheme')||'blue';
 customAccent=localStorage.getItem('customAccent')||'';
 bgBrightness=parseInt(localStorage.getItem('bgBrightness')||'100',10);
 density=localStorage.getItem('density')||'comfort';
 homeTab=localStorage.getItem('homeTab')||'market';
 showRail=localStorage.getItem('showRail')!=='0';
 showStats=localStorage.getItem('showStats')!=='0'}catch(e){}
function hexToRgba(hex,a){
 const m=String(hex||'').replace('#','');
 if(m.length!==6)return'rgba(79,140,255,'+a+')';
 const r=parseInt(m.slice(0,2),16),g=parseInt(m.slice(2,4),16),b=parseInt(m.slice(4,6),16);
 return'rgba('+r+','+g+','+b+','+a+')'}
function applyPersonalization(){
 const theme=ACCENT_THEMES[accentTheme]||ACCENT_THEMES.blue;
 const accent=customAccent||theme.accent,accent2=customAccent||theme.accent2;
 const root=document.documentElement.style;
 root.setProperty('--accent',accent);root.setProperty('--accent2',accent2);
 root.setProperty('--blu',accent);
 root.setProperty('--accentBg',hexToRgba(accent,.20));
 root.setProperty('--accentGlow',hexToRgba(accent,.55));
 document.querySelectorAll('.btn').forEach(b=>{b.style.background='linear-gradient(90deg,'+accent+','+accent2+')'});
 // نور پس‌زمینه: ۵۰ تا ۱۵۰ درصد
 let ov=$('brightOverlay');
 if(!ov){ov=document.createElement('div');ov.id='brightOverlay';
  ov.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:35;transition:background .2s';
  document.body.appendChild(ov)}
 const light=document.documentElement.dataset.theme==='light';
 if(bgBrightness<100)ov.style.background='rgba(0,0,0,'+((100-bgBrightness)/100*0.55)+')';
 else if(bgBrightness>100)ov.style.background='rgba(255,255,255,'+((bgBrightness-100)/100*(light?0.35:0.28))+')';
 else ov.style.background='transparent';
 document.body.classList.toggle('compact',density==='compact');
 const rail=$('iconRail'),railT=document.querySelector('.railTitle');
 if(rail)rail.style.display=showRail?'':'none';
 if(railT)railT.style.display=showRail?'':'none';
 const stats=document.querySelector('.stats');
 if(stats)stats.style.display=showStats?'':'none';
 document.querySelectorAll('[data-accenttheme]').forEach(b=>b.classList.toggle('on',b.dataset.accenttheme===accentTheme&&!customAccent));
 document.querySelectorAll('[data-density]').forEach(b=>b.classList.toggle('on',b.dataset.density===density));
 const br=$('brightnessRange');if(br)br.value=bgBrightness;
 const bv=$('brightnessVal');if(bv)bv.textContent=bgBrightness+'٪';
 const ht=$('homeTabSel');if(ht)ht.value=homeTab;
 const rt=$('railToggle');if(rt)rt.checked=showRail;
 const st=$('statsToggle');if(st)st.checked=showStats;
 const ps=$('personalStatus');
 if(ps)ps.textContent='رنگ برنامه: '+(customAccent?'سفارشی '+customAccent:theme.name)+
  ' · نور پس‌زمینه: '+bgBrightness+'٪ · تراکم: '+(density==='compact'?'فشرده':'راحت')+
  ' · صفحه شروع: '+homeTab;
}
function setAccentTheme(k){accentTheme=k;customAccent='';
 try{localStorage.setItem('accentTheme',k);localStorage.removeItem('customAccent')}catch(e){}
 applyPersonalization();toast('🎨 رنگ برنامه عوض شد')}
function setCustomAccent(hex){customAccent=hex;
 try{localStorage.setItem('customAccent',hex)}catch(e){}
 applyPersonalization();toast('🎨 رنگ سفارشی اعمال شد')}
function setBrightness(v){bgBrightness=Math.max(50,Math.min(150,parseInt(v,10)||100));
 try{localStorage.setItem('bgBrightness',String(bgBrightness))}catch(e){}
 applyPersonalization()}
function setDensity(d){density=d;try{localStorage.setItem('density',d)}catch(e){}
 applyPersonalization();toast(d==='compact'?'📐 حالت فشرده روشن شد':'📐 حالت راحت روشن شد')}
function setHomeTab(t){homeTab=t;try{localStorage.setItem('homeTab',t)}catch(e){}
 applyPersonalization();toast('🏠 صفحه شروع برنامه عوض شد؛ از دفعه بعد که برنامه را باز کنی همان صفحه می‌آید')}
function setShowRail(on){showRail=!!on;try{localStorage.setItem('showRail',on?'1':'0')}catch(e){}applyPersonalization()}
function setShowStats(on){showStats=!!on;try{localStorage.setItem('showStats',on?'1':'0')}catch(e){}applyPersonalization()}

// ----- 🎙️ دستیار صوتی فارسی -----
let assistantOn=true,assistantListening=false;
try{assistantOn=localStorage.getItem('assistantOn')!=='0'}catch(e){}
function refreshAssistantUI(){
 const t=$('assistantToggle');if(t)t.checked=assistantOn;
 const st=$('assistantStatus');
 if(st){
  const hasBridge=!!(window.Android&&Android.startVoiceInput);
  const avail=hasBridge&&Android.isVoiceAvailable&&Android.isVoiceAvailable();
  st.innerHTML=!hasBridge?'⚠️ دستیار صوتی در این نسخه در دسترس نیست؛ دستور را تایپ کن.'
   :avail?'🎙️ تشخیص گفتار فارسی (fa-IR) روی گوشی فعال است؛ روی دکمه میکروفون بزن و فارسی صحبت کن. صدای جواب هم فقط فارسی است؛ وضعیتش در تنظیمات ← دستیار صوتی نوشته شده.'
   :'⚠️ تشخیص گفتار روی این گوشی در دسترس نیست؛ دستور را در کادر زیر تایپ کن تا دستیار جواب بدهد.';
 }
 const mb=$('micBtn');if(mb)mb.textContent=assistantListening?'🔴 در حال گوش دادن… صحبت کن':'🎙️ صحبت کن';
}
function setAssistant(on){assistantOn=!!on;try{localStorage.setItem('assistantOn',on?'1':'0')}catch(e){}
 refreshAssistantUI();toast(on?'🎙️ دستیار صوتی روشن شد':'🎙️ دستیار صوتی خاموش شد')}
function startAssistant(){
 if(!assistantOn)return toast('🎙️ دستیار صوتی در تنظیمات خاموش است');
 if(window.Android&&Android.startVoiceInput){
  assistantListening=true;refreshAssistantUI();Android.startVoiceInput();
 }else toast('⚠️ میکروفون در این نسخه در دسترس نیست؛ دستور را تایپ کن');
}
window.onVoiceResult=function(text){
 assistantListening=false;refreshAssistantUI();
 const inp=$('assistantText');if(inp)inp.value=text||'';
 runAssistantCommand(text||'');
};
window.onVoiceError=function(msg){
 assistantListening=false;refreshAssistantUI();
 toast('🎙️ '+(msg||'صدا شنیده نشد؛ دوباره تلاش کن یا دستور را تایپ کن'));
 const log=$('assistantLog');
 if(log)log.innerHTML='<div class="toolOut">⚠️ '+(msg||'صدا شنیده نشد')+'<br>می‌توانی دستور را تایپ کنی، مثلاً: «قیمت بیت کوین»</div>'+log.innerHTML;
};
function assistantReply(text){
 const log=$('assistantLog');
 if(log)log.innerHTML='<div class="toolOut">🤖 '+escHtml(text)+'</div>'+log.innerHTML;
 speakFa(text);
}
function runAssistantCommand(raw){
 const cmd=parseVoiceCommand(raw);
 const log=$('assistantLog');
 if(log&&raw)log.innerHTML='<div class="alertItem"><span>🗣️ تو: '+escHtml(raw)+'</span></div>'+log.innerHTML;
 if(cmd.action==='empty')return assistantReply('دستوری نشنیدم. مثلاً بگو: قیمت بیت کوین');
 if(cmd.action==='tab'){gotoTab(cmd.tab);
  return assistantReply('بخش موردنظرت را باز کردم.')}
 if(cmd.action==='summary'){
  const t=totals(),btc=coins.find(c=>c.id==='bitcoin');
  const txt='خلاصه بازار: '+(btc?'بیت کوین '+money(btc.current_price)+' و تغییر روزانه '+pct(btc.price_change_percentage_24h_in_currency)+'. ':'')+
   (t?'دامیننس بیت کوین '+t.dom.toFixed(1)+' درصد و ارزش کل بازار '+money(t.TOTAL)+'. ':'')+
   (usdtToman?'تتر '+fmt(usdtToman,0)+' تومان است.':'');
  return assistantReply(txt)}
 if(cmd.action==='price'||cmd.action==='signal'){
  const c=coins.find(x=>x.symbol.toUpperCase()===cmd.sym);
  if(!c)return assistantReply('این ارز در فهرست برنامه پیدا نشد.');
  const s=score(c);
  const txt=c.name+' ('+cmd.sym+') قیمتش '+money(c.current_price)+
   (usdtToman?' معادل '+fmt(c.current_price*usdtToman,0)+' تومان':'')+
   ' و تغییر روزانه‌اش '+pct(c.price_change_percentage_24h_in_currency)+' است. امتیاز سیگنالش '+s+
   ' یعنی '+(s>=18?'خرید':s<=-18?'فروش':'خنثی')+'. یادت باشد سیگنال قطعی نیست.';
  assistantReply(txt);openCoin(c.id);return}
 return assistantReply('متوجه نشدم. می‌توانی بگویی: قیمت بیت کوین، سیگنال اتریوم، خلاصه بازار، علاقه‌مندی‌ها، باز کن فیوچرز.');
}


// ===== نسخه ۲٫۵: دستیار متنی + آلارم هوشمند + ربات + دیده‌بان گروهی + مالیات + ماینینگ + NFT + ضد فیشینگ + تلگرام + ریسک + ایردراپ =====
// V25PURE-START
function smartCondValue(type,ctx){
 if(!ctx)return null;
 const v={price:ctx.price,chg24:ctx.chg24,volRatio:ctx.volRatio,signal:ctx.signal,pump:ctx.pump,dump:ctx.dump,funding:ctx.funding,btcDom:ctx.btcDom,rsi:ctx.rsi}[type];
 return(v==null||isNaN(v))?null:v}
function evalSmartCond(cond,ctx){
 const v=smartCondValue(cond.type,ctx);if(v==null)return null;
 const t=parseFloat(cond.value);if(isNaN(t))return null;
 return cond.op==='>'?v>t:cond.op==='<'?v<t:cond.op==='>='?v>=t:cond.op==='<='?v<=t:false}
function combineConds(results,logic){
 const known=results.filter(r=>r!=null);
 if(!known.length)return null;
 return logic==='OR'?known.some(Boolean):known.every(Boolean)}
function maxDrawdown(equity){
 let peak=-Infinity,dd=0;
 for(const v of equity){if(v>peak)peak=v;if(peak>0)dd=Math.max(dd,(peak-v)/peak*100)}
 return dd}
function dcaSim(closes,capital,step){
 if(!closes||closes.length<2||!(capital>0)||!(step>0))return null;
 const buys=[];for(let i=0;i<closes.length;i+=step)buys.push(i);
 const slice=capital/buys.length;let units=0,spent=0;const equity=[];
 let bi=0;
 for(let i=0;i<closes.length;i++){
  if(bi<buys.length&&buys[bi]===i){units+=slice/closes[i];spent+=slice;bi++}
  equity.push(units*closes[i]+(capital-spent))}
 const final=equity[equity.length-1];
 const bh=capital/closes[0]*closes[closes.length-1];
 return{final,pl:final-capital,plPct:(final/capital-1)*100,buys:buys.length,units,avgEntry:spent/units,
  maxDD:maxDrawdown(equity),buyHold:bh,buyHoldPct:(bh/capital-1)*100}}
function gridSim(closes,capital,low,high,grids){
 if(!closes||closes.length<2||!(capital>0)||!(low>0)||!(high>low)||!(grids>=2))return null;
 const step=(high-low)/grids,per=capital/grids;
 let cash=capital,units=0,trades=0;const equity=[];
 const holding=new Array(grids).fill(0);
 let prev=closes[0];
 for(let i=0;i<closes.length;i++){
  const p=closes[i];
  for(let g=0;g<grids;g++){
   const lvl=low+step*g,sellLvl=lvl+step;
   if(holding[g]>0&&prev<sellLvl&&p>=sellLvl){cash+=holding[g]*sellLvl*0.999;units-=holding[g];holding[g]=0;trades++}
   else if(holding[g]===0&&prev>lvl&&p<=lvl&&cash>=per){const u=per*0.999/lvl;holding[g]=u;units+=u;cash-=per;trades++}}
  equity.push(cash+units*p);prev=p}
 const final=equity[equity.length-1];
 const bh=capital/closes[0]*closes[closes.length-1];
 return{final,pl:final-capital,plPct:(final/capital-1)*100,trades,cash,units,
  maxDD:maxDrawdown(equity),buyHold:bh,buyHoldPct:(bh/capital-1)*100,step}}
function taxCalc(o){
 const buyCost=o.buy*o.amt,sellGross=o.sell*o.amt;
 const feeBuy=buyCost*(o.feeBuyPct||0)/100,feeSell=sellGross*(o.feeSellPct||0)/100;
 const profitBeforeTax=sellGross-feeSell-buyCost-feeBuy;
 const tax=profitBeforeTax>0?profitBeforeTax*(o.taxPct||0)/100:0;
 const net=profitBeforeTax-tax;
 return{buyCost,sellGross,feeBuy,feeSell,totalFees:feeBuy+feeSell,profitBeforeTax,tax,net,
  netPct:buyCost?net/buyCost*100:0,breakEven:o.amt?(buyCost+feeBuy)/(o.amt*(1-(o.feeSellPct||0)/100)):0}}
function miningCalc(o){
 if(!(o.hash>0)||!(o.networkEH>0))return null;
 const share=(o.hash/1e6)/o.networkEH;
 const coinPerDay=share*(o.reward||0)*144*(1-(o.poolFeePct||0)/100);
 const revenue=coinPerDay*(o.price||0);
 const kwh=o.watt/1000*24,cost=kwh*(o.elecPrice||0);
 return{share,coinPerDay,revenue,cost,kwh,profitDay:revenue-cost,profitMonth:(revenue-cost)*30,
  breakEvenElec:kwh?revenue/kwh:0}}
function stakeCalc(amount,apyPct,days){
 const reward=amount*(Math.pow(1+(apyPct||0)/100,(days||0)/365)-1);
 return{reward,total:amount+reward}}
const SHORTENERS=['bit.ly','t.co','tinyurl.com','goo.gl','rb.gy','cutt.ly','shorturl.at','is.gd','v.gd','rebrand.ly','bl.ink','trib.al','lnkd.in','ow.ly','buff.ly','short.io','s.id','qps.ru','clck.ru'];
const BRAND_WORDS=['binance','bybit','okx','kucoin','mexc','bitget','htx','coinbase','kraken','nobitex','wallex','bitpin','tabdeal','ramzinex','uniswap','pancakeswap','metamask','trustwallet','ledger','trezor','airdrops','galxe','layer3'];
function linkCheckPure(raw,officialDomains){
 const reasons=[];let score=100;
 const txt=String(raw||'').trim();
 if(!txt)return{ok:false,score:0,verdict:'لینکی وارد نشده است',reasons:['اول لینک را بچسبان.'],host:''};
 let u;try{u=new URL(txt)}catch(e){return{ok:false,score:0,verdict:'این متن لینک معتبر نیست',reasons:['ساختار لینک درست نیست؛ رویش نزن.'],host:''}}
 const host=u.hostname.toLowerCase();
 const official=(officialDomains||[]).some(d=>host===d||host.endsWith('.'+d));
 if(u.protocol!=='https:'){score-=45;reasons.push('❌ پروتکل امن https نیست؛ سایت‌های معتبر کریپتو همیشه https دارند.')}
 else reasons.push('✅ پروتکل https است.');
 if(host.includes('xn--')){score-=50;reasons.push('❌ دامنه پانی‌کد (xn--) دارد؛ روش رایج جعل دامنه با حرف‌های شبیه‌ساز است.')}
 if(/[^\x00-\x7F]/.test(host)){score-=50;reasons.push('❌ در دامنه حرف غیرانگلیسی/شبیه‌ساز هست (هوموگراف).')}
 if(/^\d+\.\d+\.\d+\.\d+$/.test(host)){score-=45;reasons.push('❌ مقصد به‌جای دامنه، آی‌پی خام است؛ صرافی معتبر این‌طور لینک نمی‌دهد.')}
 if(u.username||u.password){score-=40;reasons.push('❌ لینک نام کاربری/رمز جاسازی‌شده دارد؛ ترفند فیشینگ است.')}
 if(SHORTENERS.some(d=>host===d||host.endsWith('.'+d))){score-=35;reasons.push('⚠️ لینک کوتاه‌شده است و مقصد واقعی دیده نمی‌شود؛ بدون بررسی بازش نکن.')}
 if(official)reasons.push('✅ دامنه «'+host+'» در فهرست دامنه‌های رسمی شناخته‌شده برنامه هست.');
 else{
  const brand=BRAND_WORDS.find(b=>host.replace(/[^a-z0-9]/g,'').includes(b));
  if(brand){score-=55;reasons.push('❌ اسم برند «'+brand+'» در دامنه هست ولی دامنه رسمی آن برند نیست؛ به احتمال زیاد جعلی است.')}
  else{score-=15;reasons.push('⚠️ دامنه «'+host+'» در فهرست دامنه‌های رسمی برنامه نیست؛ ناشناخته است و باید خودت از منبع رسمی پروژه تأییدش کنی.')}}
 if(host.split('.').length>=5){score-=10;reasons.push('⚠️ زیردامنه‌های زیادی دارد؛ گاهی برای پنهان کردن دامنه اصلی استفاده می‌شود.')}
 if(/\.(zip|mov|top|xyz|click|loan|work|gq|tk|ml|cf|ga)$/.test(host)){score-=15;reasons.push('⚠️ پسوند دامنه از پسوندهای پرکاربرد در فیشینگ است.')}
 if(/(claim|airdrop|bonus|free|gift|verify|secure|login|wallet|support|reward)/i.test(host)&&!official){score-=15;reasons.push('⚠️ کلمه‌های طعمه مثل claim/free/verify در دامنه هست.')}
 score=Math.max(0,Math.min(100,score));
 const verdict=official&&score>=80?'✅ به نظر رسمی و امن می‌رسد':score>=60?'⚠️ نیاز به بررسی دقیق دارد':score>=35?'🚩 مشکوک است؛ بازش نکن':'❌ به احتمال زیاد فیشینگ است؛ اصلاً بازش نکن';
 return{ok:official&&score>=80,score,verdict,reasons,host,official}}
function marketRiskScore(o){
 let s=50;const parts=[];
 if(o.fear!=null){const v=(o.fear-50)*0.5;s+=v;parts.push({name:'ترس و طمع ('+o.fear+')',v:Math.round(v)})}
 if(o.btcChg24!=null){const v=Math.max(-18,Math.min(18,-o.btcChg24*2.2));s+=v;parts.push({name:'تغییر روزانه بیت‌کوین',v:Math.round(v)})}
 if(o.btcChg7d!=null){const v=Math.max(-12,Math.min(12,-o.btcChg7d*0.8));s+=v;parts.push({name:'تغییر هفتگی بیت‌کوین',v:Math.round(v)})}
 if(o.usdtDomChg!=null){const v=Math.max(-12,Math.min(12,o.usdtDomChg*30));s+=v;parts.push({name:'تغییر دامیننس تتر',v:Math.round(v)})}
 if(o.btcDom!=null){const v=o.btcDom>58?6:o.btcDom<45?-4:0;s+=v;parts.push({name:'دامیننس بیت‌کوین '+o.btcDom.toFixed(1)+'٪',v})}
 if(o.avgSignal!=null){const v=Math.max(-10,Math.min(10,-o.avgSignal*0.35));s+=v;parts.push({name:'میانگین سیگنال بازار',v:Math.round(v)})}
 s=Math.max(0,Math.min(100,Math.round(s)));
 const label=s>=75?'🔴 ریسک خیلی بالا':s>=60?'🟠 ریسک بالا':s>=45?'🟡 ریسک متوسط':s>=30?'🟢 ریسک کم':'🟢🟢 ریسک خیلی کم';
 return{score:s,label,parts}}
function positionSuggest(profile,riskScore,capital){
 const base={conservative:{pos:5,lev:2,riskTrade:0.5},balanced:{pos:10,lev:3,riskTrade:1},aggressive:{pos:20,lev:5,riskTrade:2}}[profile]||{pos:10,lev:3,riskTrade:1};
 const factor=riskScore>=75?0.4:riskScore>=60?0.6:riskScore>=45?0.85:riskScore>=30?1:1.15;
 const posPct=Math.round(base.pos*factor*10)/10;
 return{posPct,posUsd:capital*posPct/100,maxLev:Math.max(1,Math.round(base.lev*factor)),
  riskPerTradePct:base.riskTrade,riskPerTradeUsd:capital*base.riskTrade/100,factor}}
function chatIntent(text){
 const t=String(text||'').trim().toLowerCase();
 if(!t)return'empty';
 if(/ریسک پورتفوی|پورتفوی من|دارایی من/.test(t))return'portfolioRisk';
 if(/ریسک بازار|امتیاز ریسک/.test(t))return'marketRisk';
 if(/چرا.*(پامپ|رشد|بالا)|دلیل.*(پامپ|رشد)/.test(t))return'whyPump';
 if(/چرا.*(دامپ|ریزش|پایین|افت)|دلیل.*(دامپ|ریزش)/.test(t))return'whyDump';
 if(/بهترین سیگنال|چی بخرم/.test(t))return'bestSignal';
 if(/بدترین|سیگنال فروش/.test(t))return'worstSignal';
 if(/rsi|آر اس آی|مکدی|macd|ema|ایچیموکو|بولینگر|استوکاستیک|اندیکاتور/.test(t))return'indicator';
 if(/خلاصه|وضعیت بازار|بازار چطور/.test(t))return'summary';
 if(/ترس و طمع/.test(t))return'fear';
 if(/دامیننس/.test(t))return'dominance';
 if(/نرخ تتر|قیمت تتر/.test(t))return'tether';
 if(/ایردراپ/.test(t))return'airdrop';
 if(/سیگنال/.test(t))return'signal';
 if(/قیمت|چنده|چقدره/.test(t))return'price';
 return'unknown'}
// V25PURE-END

// ===== 🧠 موتور سیگنال اجماعی چندمنبعی (نسخه ۲٫۷) =====
// هیچ سیگنالی سود را تضمین نمی‌کند؛ هدف، کم کردن سیگنال‌های ضعیف و معامله در بازار خنثی/کم‌نقدینگی است.
function consensusFromFactors(factors,ctx){
 ctx=ctx||{};
 const avail=(factors||[]).filter(f=>f&&f.dir!=null&&isFinite(f.dir)&&f.w>0);
 const totalW=(factors||[]).reduce((a,f)=>a+(f.w||0),0)||1;
 const availW=avail.reduce((a,f)=>a+f.w,0);
 const coverage=availW/totalW;
 let raw=availW?avail.reduce((a,f)=>a+f.w*clamp(f.dir,-1,1),0)/availW:0;
 // وزن‌دهی بر اساس عملکرد تاریخی: استراتژی ضعیف اخیر کم‌وزن می‌شود (ضد بیش‌برازش: فقط با نمونه کافی و اثر محدود)
 let histFactor=1;
 if(ctx.histSamples>=10&&ctx.histWinRate!=null)histFactor=clamp(0.65+ctx.histWinRate/100,0.72,1.12);
 const score=Math.round(clamp(raw*histFactor,-1,1)*100);
 const dirSign=score>0?1:score<0?-1:0;
 const agreeW=availW?avail.filter(f=>Math.sign(f.dir)===dirSign&&Math.abs(f.dir)>.08).reduce((a,f)=>a+f.w,0)/availW:0;
 const price=ctx.price||0;
 const volRatio=ctx.marketCap?((ctx.volume||0)/ctx.marketCap):null;
 const liquidityOk=(ctx.volume||0)>=5e6||(volRatio!=null&&volRatio>=0.01);
 const align=ctx.tfAlign==null?null:clamp(ctx.tfAlign,-1,1);
 const alignOk=align==null?null:(dirSign!==0&&align*dirSign>=0.34);
 const choppy=Math.abs(score)<35||(align!=null&&Math.abs(align)<0.2&&Math.abs(score)<55);
 let confidence=Math.round(clamp(18+Math.abs(score)*0.55+coverage*22+agreeW*14
   -(liquidityOk?0:18)-(alignOk===false?14:0)-(choppy?10:0)
   -((ctx.spreadPct||0)>0.15?8:0)-((ctx.funding!=null&&Math.abs(ctx.funding)>0.0008)?6:0),5,97));
 if(typeof window!=='undefined'&&window.__dataQuality!=null&&window.__dataQuality<70)confidence=Math.max(5,confidence-Math.round((70-window.__dataQuality)/3));
 if(!avail.length)confidence=5;
 const gates={liquidity:liquidityOk,alignment:alignOk,coverage:coverage>=0.45,choppy};
 let verdict,label;
 if(!liquidityOk){verdict='wait';label='⏸️ صبر کن / بدون سیگنال (نقدینگی کم)'}
 else if(score>=55&&confidence>=70&&alignOk&&gates.coverage){verdict='strong-buy';label='🟢 سیگنال خرید قوی'}
 else if(score<=-55&&confidence>=70&&alignOk&&gates.coverage){verdict='strong-sell';label='🔴 سیگنال فروش قوی'}
 else if(score>=35&&!choppy){verdict='buy';label='🟢 تمایل خرید (متوسط)'}
 else if(score<=-35&&!choppy){verdict='sell';label='🔴 تمایل فروش (متوسط)'}
 else{verdict='wait';label='⏸️ صبر کن / بدون سیگنال (بازار خنثی یا عوامل ناهم‌جهت)'}
 const dir=verdict.includes('buy')?1:verdict.includes('sell')?-1:dirSign;
 const stopPct=clamp(ctx.atrPct?ctx.atrPct*1.6:3,1.5,6);
 const entryZone=price?[price*(1-0.004),price*(1+0.004)]:null;
 const stop=price&&dir?price*(1-dir*stopPct/100):null;
 const target1=price&&dir?price*(1+dir*stopPct*2/100):null;
 const target2=price&&dir?price*(1+dir*stopPct*3/100):null;
 const target3=price&&dir?price*(1+dir*stopPct*4/100):null;
 const profile=ctx.riskProfile||'balanced';
 const riskPct={conservative:0.5,balanced:1,aggressive:1.5}[profile]||1;
 const posCap={conservative:20,balanced:35,aggressive:50}[profile]||35;
 const posPct=verdict==='wait'?0:Math.round(clamp(riskPct*(confidence/70)/stopPct*100,1,posCap));
 const maxLev=verdict==='wait'?1:Math.max(1,Math.min({conservative:2,balanced:3,aggressive:5}[profile]||3,
   confidence>=85?5:confidence>=75?3:2,(ctx.atrPct||0)>3?2:5));
 const warnings=[];
 if(ctx.funding!=null&&Math.abs(ctx.funding)>0.0005)warnings.push(ctx.funding>0
   ?'⚠️ فاندینگ مثبت بالا: لانگ‌ها شلوغ‌اند؛ خطر لانگ‌اسکوییز/ریزش ناگهانی، اهرم را کم کن.'
   :'⚠️ فاندینگ منفی بالا: شورت‌ها شلوغ‌اند؛ خطر شورت‌اسکوییز/جهش ناگهانی.');
 if(ctx.whaleNetRatio!=null&&ctx.whaleNetRatio<-0.25)warnings.push('⚠️ فشار فروش نهنگی دیده می‌شود؛ خرید را پله‌ای و کوچک انجام بده.');
 if(ctx.whaleNetRatio!=null&&ctx.whaleNetRatio>0.25&&dir<0)warnings.push('⚠️ خرید نهنگی در برابر سیگنال فروش است؛ شورت پرریسک است.');
 if((ctx.spreadPct||0)>0.15)warnings.push('⚠️ اسپرد دفتر سفارش بالاست ('+ctx.spreadPct.toFixed(2)+'٪)؛ اسلیپیج می‌تواند سود را بخورد، سفارش محدود بگذار.');
 if(coverage<0.45)warnings.push('⚠️ پوشش منابع کامل نیست ('+Math.round(coverage*100)+'٪ عوامل داده دارند)؛ اطمینان کمتر است.');
 if(ctx.histSamples>=10&&ctx.histWinRate!=null&&ctx.histWinRate<45)warnings.push('⚠️ عملکرد اخیر این الگو ضعیف بوده (نرخ برد تاریخی '+Math.round(ctx.histWinRate)+'٪ از '+ctx.histSamples+' نمونه)؛ وزن سیگنال کم شد.');
 if(ctx.newsRisk)warnings.push('⚠️ خبر/رویداد پرریسک نزدیک است؛ حجم را کم کن و حد ضرر را حتماً فعال نگه دار.');
 warnings.push('🛑 قاعده خروج: اگر قیمت به حد ضرر/ناحیه بی‌اعتباری رسید، بدون میانگین‌گیری اضافه خارج شو. بعد از رسیدن به هدف اول، حد ضرر را به نقطه ورود منتقل کن (تریلینگ).');
 return{score,rawScore:Math.round(raw*100),confidence,verdict,label,dir,gates,coverage,agree:agreeW,
  entryZone,stop,target1,target2,target3,rr:2,stopPct,invalidation:stop,posPct,riskPct,maxLev,warnings,
  availCount:avail.length,totalCount:(factors||[]).length,factors:factors||[]};
}
function signalHistEval(closes){
 // ارزیابی ساده و شفاف الگوی مومنتوم روی کندل‌های اخیر؛ گذشته آینده را تضمین نمی‌کند.
 if(!closes||closes.length<80)return{samples:0,winRate:null};
 let wins=0,samples=0,i=30;
 const ret=(a,b)=>closes[b]/closes[a]-1;
 while(i<closes.length-25){
  const mom=ret(i-24,i)*400+ret(i-6,i)*800;
  if(Math.abs(mom)>=55){
   const dir=mom>0?1:-1,entry=closes[i];samples++;
   let outcome=0;
   for(let j=i+1;j<=Math.min(i+24,closes.length-1);j++){
    const ch=(closes[j]/entry-1)*100*dir;
    if(ch>=6){outcome=1;break}
    if(ch<=-3){outcome=-1;break}
    if(j===Math.min(i+24,closes.length-1))outcome=ch>0?1:-1;
   }
   if(outcome>0)wins++;
   i+=24;
  }else i++;
 }
 return{samples,winRate:samples?Math.round(wins/samples*100):null};
}
const consCache={ob:{},mtf:{},hist:{},atr:{}};
function consensusSignal(c){
 const sym=c.symbol.toUpperCase();
 const factors=pdFactors(c).map(f=>({...f}));
 const ob=consCache.ob[sym];
 if(ob&&Date.now()-ob.t<10*60000)factors.push({name:'دفتر سفارش (توازن خرید/فروش)',w:10,
  dir:clamp((ob.imbalance-50)/35,-1,1),
  detail:'خرید '+ob.imbalance+'٪ در برابر فروش '+(100-ob.imbalance)+'٪'+(ob.spread!=null?' · اسپرد '+ob.spread.toFixed(3)+'٪':''),
  src:ob.src+' · '+Math.max(0,Math.round((Date.now()-ob.t)/60000))+' دقیقه پیش'});
 else factors.push({name:'دفتر سفارش (توازن خرید/فروش)',w:10,dir:null,detail:'در صفحه ارز دریافت می‌شود',src:'—'});
 const mtf=consCache.mtf[sym];
 if(mtf&&mtf.scores&&mtf.scores.length){
  const avg=mtf.scores.reduce((a,x)=>a+x.s,0)/mtf.scores.length;
  factors.push({name:'تکنیکال چندتایم‌فریمی ('+mtf.scores.map(x=>x.label).join('/')+')',w:18,
   dir:clamp(avg/100,-1,1),
   detail:mtf.scores.map(x=>x.label+' '+(x.s>0?'+':'')+x.s).join(' · '),src:mtf.scores[0].src});
 }else factors.push({name:'تکنیکال چندتایم‌فریمی (۱۵د/۱س/۴س/روزانه/هفتگی)',w:18,dir:null,detail:'در صفحه ارز محاسبه می‌شود',src:'—'});
 const signs=[c.price_change_percentage_1h_in_currency,c.price_change_percentage_24h_in_currency,c.price_change_percentage_7d_in_currency]
  .map(v=>v==null?0:Math.sign(v));
 let tfAlign=signs.reduce((a,b)=>a+b,0)/3;
 if(mtf&&mtf.scores&&mtf.scores.length>=3){
  const ss=mtf.scores.map(x=>Math.sign(x.s));
  tfAlign=ss.reduce((a,b)=>a+b,0)/ss.length;
 }
 const f=futures[sym+'USDT'],wh=pdCache.whale[sym],hist=consCache.hist[sym];
 return consensusFromFactors(factors,{price:c.current_price,volume:c.total_volume,marketCap:c.market_cap,
  spreadPct:ob?ob.spread:null,funding:f?f.funding:null,
  whaleNetRatio:wh?wh.netRatio:null,tfAlign,
  atrPct:consCache.atr[sym]||null,
  histWinRate:hist?hist.winRate:null,histSamples:hist?hist.samples:0,
  riskProfile:(typeof riskProfile!=='undefined'?riskProfile:'balanced')});
}
function consBadge(cons){
 const clsName=cons.verdict.includes('buy')?'buy':cons.verdict.includes('sell')?'sell':'hold';
 return '<span class="badge '+clsName+'">'+cons.label+' · اطمینان '+cons.confidence+'٪</span>';
}
async function enrichConsensus(c){
 const sym=c.symbol.toUpperCase();
 const jobs=[
  (async()=>{try{const ob=await fetchOrderBook(sym);consCache.ob[sym]={...ob,t:Date.now()}}catch(e){}})(),
  (async()=>{try{
   const defs=[['۱۵د','15m'],['۱س','1h'],['۴س','4h'],['روزانه','1d'],['هفتگی','1w']];
   const rs=await Promise.allSettled(defs.map(d=>getKlines(sym,d[1],d[1]==='1h'?300:150)));
   const scores=[];
   rs.forEach((r,i)=>{if(r.status==='fulfilled')scores.push({label:defs[i][0],s:tfScore(r.value.closes),src:r.value.src})});
   if(scores.length)consCache.mtf[sym]={scores,t:Date.now()};
   const h1=rs[1].status==='fulfilled'?rs[1].value:null;
   if(h1){consCache.hist[sym]=signalHistEval(h1.closes);
    const trs=[];for(let i=Math.max(1,h1.closes.length-14);i<h1.closes.length;i++)
     trs.push(Math.max(h1.highs[i]-h1.lows[i],Math.abs(h1.highs[i]-h1.closes[i-1]),Math.abs(h1.lows[i]-h1.closes[i-1])));
    if(trs.length&&c.current_price)consCache.atr[sym]=(trs.reduce((a,b)=>a+b,0)/trs.length)/c.current_price*100;}
  }catch(e){}})()
 ];
 await Promise.allSettled(jobs);
}
function consensusBoxHTML(c,cons){
 const sym=c.symbol.toUpperCase(),hist=consCache.hist[sym];
 const moneyT=v=>v==null?'—':money(v)+(usdtToman?' ('+fmt(v*usdtToman,0)+' تومان)':'');
 return '<h4 style="margin:2px 0 6px">🧠 سیگنال اجماعی چندمنبعی '+sym+'</h4>'+
 '<div class="row"><span>نتیجه</span><b>'+cons.label+'</b></div>'+
 '<div class="row"><span>امتیاز اجماع / اطمینان</span><b class="'+cls(cons.score)+'">'+(cons.score>0?'+':'')+cons.score+' از ۱۰۰ · اطمینان '+cons.confidence+'٪</b></div>'+
 '<div class="meter"><i class="'+(cons.score>=0?'mp':'md')+'" style="width:'+cons.confidence+'%"></i></div>'+
 '<div class="row"><span>دروازه‌های کیفیت</span><b>'+(cons.gates.liquidity?'✅ نقدینگی':'❌ نقدینگی کم')+' · '+
  (cons.gates.alignment==null?'⚪ هم‌جهتی تایم‌فریم نامشخص':cons.gates.alignment?'✅ هم‌جهتی تایم‌فریم':'❌ ناهم‌جهتی تایم‌فریم')+' · '+
  (cons.gates.coverage?'✅ پوشش منابع':'⚠️ پوشش منابع ناقص')+' ('+Math.round(cons.coverage*100)+'٪)</b></div>'+
 (cons.verdict!=='wait'
  ?'<div class="row"><span>ناحیه ورود (نه یک قیمت)</span><b>'+moneyT(cons.entryZone[0])+' تا '+moneyT(cons.entryZone[1])+'</b></div>'+
   '<div class="row"><span>حد ضرر / بی‌اعتباری سیگنال</span><b class="down">'+moneyT(cons.stop)+' ('+(cons.dir>0?'-':'+')+cons.stopPct.toFixed(1)+'٪)</b></div>'+
   '<div class="row"><span>هدف اول / دوم (R/R = ۱ به ۲ و ۱ به ۳)</span><b class="up">'+moneyT(cons.target1)+' / '+moneyT(cons.target2)+'</b></div>'+
   '<div class="row"><span>حجم پیشنهادی بر اساس ریسک‌پذیری تو</span><b>حداکثر '+cons.posPct+'٪ سرمایه در این موقعیت · ریسک هر معامله '+cons.riskPct+'٪ · اهرم حداکثر '+cons.maxLev+'×</b></div>'
  :'<p class="small">⏸️ الان معامله نکن؛ یا بازار خنثی است یا عوامل هم‌جهت نیستند یا نقدینگی کافی نیست. صبر کردن هم یک تصمیم معاملاتی است و جلوی ضررهای بی‌دلیل را می‌گیرد.</p>')+
 (hist&&hist.samples?'<div class="row"><span>عملکرد تاریخی الگو (کندل ۱ساعته اخیر)</span><b>نرخ برد '+hist.winRate+'٪ از '+hist.samples+' نمونه</b></div>'+
  '<p class="small">گذشته آینده را تضمین نمی‌کند؛ نمونه کم یا بازار متفاوت می‌تواند نتیجه را عوض کند (خطر بیش‌برازش).</p>':'')+
 cons.warnings.map(w=>'<p class="small">'+w+'</p>').join('')+
 '<details class="pdDet"><summary>جزئیات عوامل، وزن و منبع هر کدام</summary>'+
 cons.factors.map(f=>'<div class="factor"><span>'+(f.dir==null?'⚪':f.dir>.12?'🟢':f.dir<-.12?'🔴':'🟡')+
  ' <b style="direction:rtl">'+f.name+'</b> (وزن '+f.w+')<br><span class="small">'+
  (f.dir==null?'داده ناموجود — در امتیاز حساب نشده و وزن بقیه دوباره نرمال شد':f.detail+' · منبع: '+f.src)+
  '</span></span><b class="'+(f.dir==null?'':cls(f.dir))+'">'+(f.dir==null?'ناموجود':(f.dir>0?'+':'')+Math.round(f.dir*100))+'</b></div>').join('')+
 '</details><p class="small">منابع: تکنیکال چندتایم‌فریمی، حجم و نهنگ، دفتر سفارش، فاندینگ/OI/لانگ‌وشورت فیوچرز، نقدینگی DEX و آربیتراژ، احساسات اجتماعی و اخبار، دامیننس بیت‌کوین/تتر، اقتصاد آمریکا و ترس و طمع. هیچ سیگنالی سود را تضمین نمی‌کند؛ این سیستم فقط سیگنال‌های ضعیف را فیلتر می‌کند تا کمتر دچار ضرر شوی. مشاوره مالی نیست.</p>';
}

// ----- 🎯 ریسک‌پذیری و امتیاز ریسک بازار -----
let riskProfile='balanced';try{riskProfile=localStorage.getItem('riskProfile')||'balanced'}catch(e){}
function currentMarketRisk(){
 const btc=coins.find(c=>c.id==='bitcoin'),t=totals(),ud=usdtDomData();
 const top=coins.slice(0,30);
 const avgSignal=top.length?top.reduce((a,c)=>a+score(c),0)/top.length:null;
 return marketRiskScore({fear:fearVal,btcChg24:btc?btc.price_change_percentage_24h_in_currency:null,
  btcChg7d:btc?btc.price_change_percentage_7d_in_currency:null,
  usdtDomChg:ud?ud.chg24:null,btcDom:t?t.dom:null,avgSignal})}
function riskBoxHtml(){
 const r=currentMarketRisk();
 const cap=parseFloat(($('riskCapital')||{}).value)||1000;
 const p=positionSuggest(riskProfile,r.score,cap);
 const profName={conservative:'🛡️ محافظه‌کار',balanced:'⚖️ متعادل',aggressive:'🔥 جسور'}[riskProfile];
 return '<div class="row"><span>🎯 امتیاز ریسک کلی بازار</span><b>'+r.score+' از ۱۰۰ · '+r.label+'</b></div>'+
 '<div class="meter"><i style="width:'+r.score+'%;background:linear-gradient(90deg,#16c784,#f5b50a,#ea3943)"></i></div>'+
 r.parts.map(x=>'<div class="row"><span class="small">'+x.name+'</span><b class="'+cls(-x.v)+'">'+(x.v>0?'+':'')+x.v+'</b></div>').join('')+
 '<div class="row"><span>پیشنهاد برای '+profName+' با سرمایه '+fmt(cap,0)+' تتر</span><b>هر موقعیت حداکثر '+p.posPct+'٪ ('+fmt(p.posUsd,0)+' تتر)</b></div>'+
 '<div class="row"><span>ریسک هر معامله (فاصله تا حد ضرر)</span><b>'+p.riskPerTradePct+'٪ سرمایه ('+fmt(p.riskPerTradeUsd,0)+' تتر)</b></div>'+
 '<div class="row"><span>حداکثر اهرم پیشنهادی فیوچرز</span><b>'+p.maxLev+'×</b></div>'}
function renderRiskBox(){
 document.querySelectorAll('#riskSeg button').forEach(b=>b.classList.toggle('on',b.dataset.risk===riskProfile));
 const box=$('marketRiskBox');if(box)box.innerHTML=coins.length?riskBoxHtml():'<p class="small">در حال دریافت داده بازار…</p>';
 const cb=$('chatRiskBox');if(cb&&coins.length){const r=currentMarketRisk();
  cb.innerHTML='<div class="row"><span>🎯 ریسک کلی بازار الان</span><b>'+r.score+' از ۱۰۰ · '+r.label+'</b></div>'}
 const hint=$('riskHint');
 if(hint)hint.textContent='پروفایل فعلی: '+({conservative:'محافظه‌کار — موقعیت کوچک، اهرم کم',balanced:'متعادل — موقعیت متوسط، اهرم محدود',aggressive:'جسور — موقعیت بزرگ‌تر، فقط با حد ضرر قطعی'}[riskProfile]);
 const fp=$('fpLev');
 if(fp&&coins.length){const p=positionSuggest(riskProfile,currentMarketRisk().score,1000);
  if(!fp.dataset.userSet)fp.value=p.maxLev}}
function setRiskProfile(p){riskProfile=p;try{localStorage.setItem('riskProfile',p)}catch(e){}
 renderRiskBox();toast('🎯 ریسک‌پذیری: '+({conservative:'محافظه‌کار 🛡️',balanced:'متعادل ⚖️',aggressive:'جسور 🔥'}[p]))}

// ----- 🤖 ربات تلگرام کریپتوپالس (نسخه ۷٫۹) -----
// توکن/Chat ID فقط در localStorage همین گوشی می‌مانند، در BACKUP_KEYS نیستند و
// فقط به api.telegram.org فرستاده می‌شوند (پل بومی اندروید یا fetch جایگزین).
let tgSettings=Object.assign({on:false,token:'',chatId:'',botUsername:'',detail:'summary',priority:true},lsJSON('tgSettings',{}));
function tgFull(){return tgSettings.detail==='full'}
function setTelegramDetail(v){tgSettings.detail=v==='full'?'full':'summary';persistTelegram();refreshTelegramUI();toast(tgSettings.detail==='full'?'📨 پیام تلگرام: کامل شد':'📨 پیام تلگرام: خلاصه و خلوت شد')}
function setTelegramPriority(on){tgSettings.priority=!!on;persistTelegram();refreshTelegramUI();toast(on?'⚡ اولویت سرعت تلگرام روشن شد؛ تأخیر کم‌مصرف اعمال نمی‌شود':'⚡ اولویت سرعت تلگرام خاموش شد')}
function normalizeBotUsername(v){
 let s=String(v||'').trim();
 s=s.replace(/^https?:\/\/(t\.me|telegram\.me)\//i,'').replace(/^@/,'');
 s=s.split(/[/?#\s]/)[0].replace(/^@/,'');
 return s}
function validBotUsername(u){return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(u||'')}
function validBotToken(tok){return /^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(tok||'')}
function persistTelegram(){lsSet('tgSettings',tgSettings);
 try{if(window.Android&&Android.syncTelegramConfig)Android.syncTelegramConfig(JSON.stringify(Object.assign({},tgSettings,{dirState:(typeof tgDirStateLoad==='function'?tgDirStateLoad():{})})))}catch(e){}
 try{if(typeof syncBgConfig==='function')syncBgConfig()}catch(e){}}
function telegramGuideText(){return '🤖 راهنمای اتصال ربات تلگرام کریپتوپالس\n'+
 '۱) در تلگرام @BotFather را باز کن، Start بزن و /newbot را بفرست؛ اول نام نمایشی (مثلاً CryptoPulse Alerts) و بعد یوزرنیم یکتا که به bot ختم شود (مثلاً saeid_cryptopulse_bot) بده.\n'+
 '۲) توکنی که BotFather می‌دهد (شبیه 123456789:AA…) را کپی کن و در کریپتوپالس ← تنظیمات ← اعلان و آلارم ← «🤖 ربات تلگرام کریپتوپالس» در کادر توکن بچسبان؛ یوزرنیم ربات را هم بدون @ وارد کن.\n'+
 '۳) دکمه «✈️ باز کردن ربات من در تلگرام» را بزن (لینک مستقیم ربات: https://t.me/یوزرنیم‌ربات)، Start را بزن و یک پیام مثل «سلام» به رباتت بفرست.\n'+
 '۴) به برنامه برگرد و «🔎 دریافت خودکار Chat ID» را بزن تا شناسه چت ذخیره شود. دستی هم می‌شود: https://api.telegram.org/bot<توکن>/getUpdates را در مرورگر باز کن و عدد جلوی "chat":{"id":…} همان Chat ID است.\n'+
 '۵) کلید «📬 ارسال آلارم به تلگرام من» را روشن کن و «📬 ارسال پیام تست به تلگرام» را بزن؛ پیام تست باید در چت ربات بیاید.\n'+
 '⚠️ هشدار امنیتی: توکن ربات مثل رمز عبور است؛ به هیچ‌کس نده و اسکرین‌شات نفرست. توکن فقط روی گوشی خودت ذخیره می‌شود و فقط به api.telegram.org می‌رود. اگر لو رفت در BotFather دستور /revoke را بزن.\n'+
 '— برنامه کریپتوپالس، سازنده: سعید اسعدی'}
async function copyTelegramGuide(){await copyText(telegramGuideText());
 const st=$('tgStatus');if(st)st.textContent='📋 راهنمای اتصال ربات تلگرام کپی شد؛ می‌توانی هرجا بچسبانی.'}
function openTelegramLink(url){try{if(window.Android&&Android.openUrl){Android.openUrl(url);return}}catch(e){}
 try{window.open(url,'_blank')}catch(e){toast('⚠️ باز کردن تلگرام ممکن نشد؛ لینک: '+url)}}
function openBotFather(){openTelegramLink('https://t.me/BotFather')}
function openTelegramBot(){
 const u=normalizeBotUsername(($('tgBotUsername')||{}).value||tgSettings.botUsername);
 if(!u)return toast('⚠️ اول یوزرنیم رباتت را وارد کن (مثلاً saeid_cryptopulse_bot) تا لینک مستقیم ربات باز شود');
 if(!validBotUsername(u))return toast('⚠️ یوزرنیم ربات معتبر نیست؛ فقط حروف انگلیسی، عدد و _ و بدون @ وارد کن');
 tgSettings.botUsername=u;persistTelegram();refreshTelegramUI();
 openTelegramLink('https://t.me/'+u)}
function refreshTelegramUI(){
 const tgl=$('tgToggle');if(tgl)tgl.checked=!!tgSettings.on;
 const td=$('tgDetail');if(td)td.value=tgFull()?'full':'summary';
 const un=$('tgBotUsername');if(un&&document.activeElement!==un)un.value=tgSettings.botUsername||'';
 const tok=$('tgToken');if(tok)tok.placeholder=tgSettings.token?'•••••••• (توکن ذخیره شده؛ برای عوض کردن، توکن تازه را بچسبان)':'123456789:AA…';
 const ch=$('tgChat');if(ch&&document.activeElement!==ch)ch.value=tgSettings.chatId||'';
 const ob=$('tgOpenBotBtn');
 if(ob)ob.textContent=tgSettings.botUsername?('✈️ باز کردن ربات من: t.me/'+tgSettings.botUsername):'✈️ باز کردن ربات من در تلگرام';
 const pr=$('tgPriority');if(pr)pr.checked=tgSettings.priority!==false;
 const dg=$('tgDiag');if(dg){const d=lsJSON('tgLastSend',null);let native=null;try{if(window.Android&&Android.backgroundStatus)native=JSON.parse(Android.backgroundStatus())}catch(e){}const nd=native&&native.lastTgAttempt?{sent:native.lastTgAttempt,delay:native.lastTgDelay,ok:native.lastTgOk,src:'پس‌زمینه',msg:native.lastTgError||''}:null;const show=nd&&(!d||nd.sent>(d.sent||0))?nd:d;const outbox=lsJSON('tgOutbox',[]);const skip=lsJSON('tgLastSkip',null);
   dg.innerHTML='🧪 تشخیص تلگرام: کلید ارسال '+(tgSettings.on?'✅ روشن':'❌ خاموش')+' · توکن '+(tgSettings.token?'✅ ذخیره شده':'❌ نیست')+' · Chat ID '+(tgSettings.chatId?'✅ ذخیره شده':'❌ نیست')+(native?(' · همگام‌سازی پس‌زمینه '+(native.tgCfgSynced?'✅ انجام شده':'⚠️ هنوز تأیید نشده')+' · صف پس‌زمینه: '+(native.tgQueueCount||0)):'')+' · صف داخل برنامه: '+(Array.isArray(outbox)?outbox.length:0)
   +'<br>'+(show?('آخرین تلاش ('+(show.src||'برنامه')+'): '+new Date(show.sent).toLocaleString('fa-IR')+' · '+(show.ok?'✅ موفق':'❌ ناموفق'+(show.msg?': '+tgEsc(show.msg):''))):'هنوز تلاشی برای ارسال ثبت نشده؛ دکمه «آلارم تست سیگنال» را بزن.')
   +(skip&&(!show||skip.t>show.sent)?'<br>آخرین آلارم ارسال‌نشده: '+tgEsc(skip.reason||'')+' · '+new Date(skip.t).toLocaleString('fa-IR'):'')
   +'<br>توجه: آلارم واقعی فقط وقتی شرط سیگنال قوی/قیمت برقرار شود می‌آید؛ ضد اسپم فعلی هر ارز '+(typeof sigAlarm!=='undefined'?sigAlarm.cooldown:30)+' دقیقه و دامنه '+(typeof sigAlarm!=='undefined'&&sigAlarm.scope==='watch'?'فقط دیده‌بان':'همه ارزهای برتر')+' است'+(typeof inQuietHours==='function'&&inQuietHours()?' و الان ساعات سکوت فعال است':'')+'.'}
 const st=$('tgStatus');
 if(st&&!st.dataset.keep)st.textContent=(tgSettings.token&&tgSettings.chatId)
  ?('وضعیت: '+(tgSettings.on?'📬 روشن — آلارم‌ها به تلگرام تو هم می‌رود':'⏸ خاموش — کلید ارسال آلارم را روشن کن')+(tgSettings.botUsername?' · ربات: @'+tgSettings.botUsername:'')+' · توکن فقط روی همین گوشی است و در پشتیبان‌گیری نمی‌آید.')
  :'هنوز اتصال کامل نشده: راهنمای قدم‌به‌قدم بالا را انجام بده، بعد پیام تست بفرست.'}
function readTelegramInputs(){
 const tok=(($('tgToken')||{}).value||'').trim();
 const chat=(($('tgChat')||{}).value||'').trim();
 const un=normalizeBotUsername(($('tgBotUsername')||{}).value||'');
 if(tok)tgSettings.token=tok;
 if(chat)tgSettings.chatId=chat;
 if(un)tgSettings.botUsername=un;
 return{tok,chat,un}}
function telegramInputError(){
 if(tgSettings.botUsername&&!validBotUsername(tgSettings.botUsername))
  return '⚠️ یوزرنیم ربات معتبر نیست؛ فقط حروف انگلیسی، عدد و _ و بدون @ وارد کن (مثلاً saeid_cryptopulse_bot)';
 if(tgSettings.botUsername&&!/bot$/i.test(tgSettings.botUsername))
  return '⚠️ یوزرنیم ربات تلگرام باید به bot ختم شود (مثلاً saeid_cryptopulse_bot)؛ یوزرنیمی که BotFather داده را دقیق وارد کن';
 if(tgSettings.token&&!validBotToken(tgSettings.token))
  return '⚠️ قالب توکن ربات درست نیست؛ توکن کامل BotFather را بچسبان (شبیه 123456789:AA…) و چیزی از آن کم یا زیاد نکن';
 if(tgSettings.chatId&&!/^-?\d+$/.test(tgSettings.chatId))
  return '⚠️ Chat ID باید فقط عدد باشد (مثلاً 123456789)؛ با دکمه «دریافت خودکار Chat ID» خودش پر می‌شود';
 return ''}
function saveTelegram(){
 readTelegramInputs();
 const err=telegramInputError();if(err)return toast(err);
 if(!tgSettings.token&&!tgSettings.chatId&&!tgSettings.botUsername)
  return toast('⚠️ اول یوزرنیم و توکن ربات را از BotFather بگیر و وارد کن (راهنمای بالا)');
 persistTelegram();if($('tgToken'))$('tgToken').value='';refreshTelegramUI();
 toast(tgSettings.token&&tgSettings.chatId
  ?'💾 تنظیمات ربات تلگرام ذخیره شد (فقط روی همین گوشی)؛ حالا پیام تست بفرست'
  :'💾 ذخیره شد؛ قدم بعدی: ربات را باز کن، Start بزن و پیام بفرست، بعد Chat ID را خودکار بگیر')}
function saveTelegramSilent(){
 readTelegramInputs();
 const err=telegramInputError();if(err){toast(err);return false}
 persistTelegram();return true}
function setTelegramOn(on){
 if(on){if(!saveTelegramSilent()){refreshTelegramUI();return}
  if(!tgSettings.token||!tgSettings.chatId){tgSettings.on=false;persistTelegram();refreshTelegramUI();
   return toast('⚠️ برای روشن کردن ارسال آلارم، اول توکن و Chat ID را کامل کن (راهنمای قدم‌به‌قدم بالا) و پیام تست بفرست')}}
 tgSettings.on=!!on;persistTelegram();refreshTelegramUI();
 toast(on?'📬 ارسال آلارم به تلگرام روشن شد':'📬 ارسال آلارم به تلگرام خاموش شد')}
function clearTelegram(){tgSettings={on:false,token:'',chatId:'',botUsername:'',detail:'summary',priority:true};persistTelegram();
 if($('tgToken'))$('tgToken').value='';if($('tgChat'))$('tgChat').value='';if($('tgBotUsername'))$('tgBotUsername').value='';
 const st=$('tgStatus');if(st)delete st.dataset.keep;
 refreshTelegramUI();toast('🗑️ توکن و تنظیمات ربات تلگرام از گوشی حذف شد')}
// پل بومی: درخواست فقط به api.telegram.org می‌رود؛ اگر پل نبود fetch جایگزین است.
window.__telegramCbs={};
window.__telegramDone=function(id,status,b64){
 const cb=window.__telegramCbs[id];if(!cb)return;delete window.__telegramCbs[id];
 let text='';try{const bin=atob(b64||'');const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  text=new TextDecoder('utf-8').decode(bytes)}catch(e){}
 cb(status,text)};
function telegramApiNative(method,payload,timeoutMs){
 return new Promise((resolve,reject)=>{
  const id='tg'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  const timer=setTimeout(()=>{delete window.__telegramCbs[id];reject(new Error('native-timeout'))},timeoutMs||8000);
  window.__telegramCbs[id]=(status,text)=>{clearTimeout(timer);resolve({status,text})};
  try{Android.telegramApiAsync(tgSettings.token,method,JSON.stringify(payload||{}),id)}
  catch(e){clearTimeout(timer);delete window.__telegramCbs[id];reject(e)}})}
async function telegramApi(method,payload,timeoutMs){
 let status=0,text='';
 try{
  if(window.Android&&Android.telegramApiAsync){
   const r=await telegramApiNative(method,payload,timeoutMs);status=r.status;text=r.text;
  }else{
   const c=new AbortController();const timer=setTimeout(()=>c.abort(),timeoutMs||8000);
   try{const r=await fetch('https://api.telegram.org/bot'+tgSettings.token+'/'+method,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload||{}),signal:c.signal});
    status=r.status;text=await r.text()}finally{clearTimeout(timer)}
  }
 }catch(e){return{ok:false,status:0,description:'',network:true}}
 let d={};try{d=JSON.parse(text||'{}')}catch(e){}
 if(d&&d.ok)return{ok:true,status:status||200,result:d.result};
 return{ok:false,status:(d&&d.error_code)||status||0,
  description:String((d&&d.description)||text||'').slice(0,200),
  retryAfter:(d&&d.parameters&&d.parameters.retry_after)||0}}
function telegramErrorFa(r){
 const desc=String((r&&r.description)||'').toLowerCase();
 if(r&&r.network)return 'اتصال به تلگرام برقرار نشد؛ اینترنت یا VPN را بررسی کن و دوباره بزن (api.telegram.org باید در دسترس باشد)';
 if(r&&r.status===401||desc.includes('unauthorized'))
  return 'توکن ربات اشتباه یا باطل شده است؛ توکن تازه را از BotFather بگیر و دوباره بچسبان';
 if(desc.includes('chat not found'))
  return 'Chat ID پیدا نشد؛ یا عدد اشتباه است یا هنوز به رباتت پیام نداده‌ای — اول ربات را باز کن، Start بزن و یک پیام بفرست، بعد Chat ID را دوباره خودکار بگیر';
 if(desc.includes('bot was blocked'))
  return 'ربات را در تلگرام بلاک کرده‌ای؛ در چت ربات آنبلاکش کن و Start بزن';
 if(desc.includes("can't initiate conversation")||desc.includes('bot can\'t send messages'))
  return 'ربات نمی‌تواند اولین پیام را بفرستد؛ اول خودت ربات را باز کن و Start بزن و یک پیام بفرست';
 if(desc.includes('webhook'))
  return 'برای این ربات وبهوک فعال است و getUpdates کار نمی‌کند؛ در BotFather وبهوک را حذف کن یا Chat ID را دستی وارد کن';
 if(r&&r.status===429)return 'تلگرام موقتاً محدودیت گذاشته است؛ '+(r.retryAfter?('حدود '+r.retryAfter+' ثانیه صبر کن و دوباره بزن'):'کمی صبر کن و دوباره بزن');
 if(r&&r.status>=500)return 'سرور تلگرام موقتاً پاسخ نمی‌دهد (خطای '+r.status+')؛ چند دقیقه بعد دوباره بزن';
 return 'تلگرام درخواست را قبول نکرد'+(r&&r.status?' (خطای '+r.status+')':'')+(r&&r.description?': '+r.description:'')+'; توکن، Chat ID و Start زدن ربات را بررسی کن'}
function tgEsc(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
// نسخه ۷٫۰: کانترکت ارزها همراه پیام تلگرام (شبکه + آدرس قابل کپی با یک لمس)
const TG_NET_ORDER=['ethereum','binance-smart-chain','solana','tron','polygon-pos','arbitrum-one','base','optimistic-ethereum','avalanche','the-open-network','ton','sui','aptos','near-protocol','fantom','cronos','gnosis','linea','scroll','zksync','blast','mantle','celo','kava','harmony-shard-0'];
function tgSortContracts(list){const seen=new Set(),out=[];
 (list||[]).forEach(x=>{if(!x||!x.address)return;const net=String(x.network||'').trim(),addr=String(x.address).trim();
  const k=net.toLowerCase()+'|'+addr.toLowerCase();if(!addr||seen.has(k))return;seen.add(k);out.push({network:net,address:addr})});
 out.sort((a,b)=>{const ia=TG_NET_ORDER.indexOf(a.network.toLowerCase()),ib=TG_NET_ORDER.indexOf(b.network.toLowerCase());
  return (ia<0?99:ia)-(ib<0?99:ib)||a.network.localeCompare(b.network)});
 return out}
function cachedCoinContracts(coin){if(!coin)return null;try{const c=JSON.parse(localStorage.getItem('tgContracts:'+coin.id)||'null');if(c&&Date.now()-c.ts<7*86400000&&Array.isArray(c.list))return c.list}catch(e){}return null}
async function fetchCoinContracts(coin){
 if(!coin)return[];
 const cacheKey='tgContracts:'+coin.id;
 try{const c=JSON.parse(localStorage.getItem(cacheKey)||'null');
  if(c&&Date.now()-c.ts<7*86400000&&Array.isArray(c.list))return c.list}catch(e){}
 let list=[];
 try{const d=await fj('https://api.coingecko.com/api/v3/coins/'+encodeURIComponent(coin.id)+'?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false',12000);
  list=Object.entries((d&&d.platforms)||{}).filter(([,v])=>v).map(([n,a])=>({network:n,address:a}))}catch(e){}
 if(!list.length){try{const sym=String(coin.symbol||'').toUpperCase();
  const d=await fj('https://api.dexscreener.com/latest/dex/search?q='+encodeURIComponent(sym),12000);
  list=(d.pairs||[]).filter(p=>p.baseToken&&String(p.baseToken.symbol||'').toUpperCase()===sym&&p.baseToken.address)
   .sort((a,b)=>((b.liquidity&&b.liquidity.usd)||0)-((a.liquidity&&a.liquidity.usd)||0))
   .map(p=>({network:p.chainId,address:p.baseToken.address}))}catch(e){}}
 list=tgSortContracts(list);
 try{localStorage.setItem(cacheKey,JSON.stringify({ts:Date.now(),list}))}catch(e){}
 return list}
function tgContractsHtml(coin,list){
 if(!coin)return'';
 if(!list||!list.length)return '\n🧾 کانترکت '+tgEsc(String(coin.symbol||'').toUpperCase())+': کانترکت در منبع عمومی ثبت نشده';
 const show=list.slice(0,12);
 return '\n🧾 کانترکت‌های '+tgEsc(String(coin.symbol||'').toUpperCase())+' روی شبکه‌های مختلف (برای کپی روی آدرس بزن):\n'+
  show.map(x=>'• '+tgEsc(x.network)+': <code>'+tgEsc(x.address)+'</code>').join('\n')+
  (list.length>show.length?'\n• و '+(list.length-show.length)+' شبکه دیگر داخل برنامه کریپتوپالس':'')+
  '\n⚠️ قبل از خرید، شبکه و کانترکت را با منبع رسمی پروژه چک کن.'}
function tgCoinForAlarm(a){
 const sym=String((a&&a.symbol)||'').toUpperCase().replace(/USDT$/,'');
 if(a&&a.coinId){const c=coins.find(x=>x.id===a.coinId);if(c)return c;
  return{id:a.coinId,symbol:sym||a.coinId}}
 if(sym&&sym!=='USDT.D'){const c=coins.find(x=>x.symbol.toUpperCase()===sym);if(c)return c}
 if(sym==='USDT.D')return coins.find(x=>x.id==='tether')||{id:'tether',symbol:'USDT'};
 return null}

// نسخه ۷٫۹: قالب شیک پیام تلگرام با آیکون ارز و اعداد فارسی
function tgFaNum(v,dec){if(v==null||!isFinite(v))return'—';
 const d=dec!=null?dec:(Math.abs(v)>=1000?0:Math.abs(v)>=1?2:6);
 let t=Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
 return t.replace(/,/g,'٬').replace(/\./g,'٫').replace(/\d/g,x=>'۰۱۲۳۴۵۶۷۸۹'[x])}
function tgUsd(v){return v==null||!isFinite(v)?'—':'💵 '+tgFaNum(v)+' دلار'}
function tgToman(v){return v==null||!isFinite(v)?'—':'🇮🇷 '+tgFaNum(v,0)+' تومان'}
function tgPct(v){if(v==null||!isFinite(v))return'➖ —';
 const a=v>0?'🟢 ▲':v<0?'🔴 ▼':'⚪ ■';
 return a+' '+tgFaNum(Math.abs(v),2)+'٪ '+(v>0?'(صعودی 🚀)':v<0?'(نزولی 📉)':'(بدون تغییر)')}
function tgCompact(v){if(v==null||!isFinite(v))return'—';
 const u=[[1e12,'تریلیون'],[1e9,'میلیارد'],[1e6,'میلیون'],[1e3,'هزار']];
 for(const[sc,w]of u)if(Math.abs(v)>=sc)return tgFaNum(v/sc,2)+' '+w+' دلار';
 return tgUsd(v)}
function tgScoreBar(score){if(score==null||!isFinite(score))return'';
 const pctv=Math.max(0,Math.min(100,Math.round((score+100)/2)));
 const filled=Math.round(pctv/10),icon=score>=0?'🟩':'🟥';
 return '\n🎯 قدرت سیگنال: '+icon.repeat(filled)+'⬜'.repeat(10-filled)+' '+tgFaNum(pctv,0)+'٪'}
function tgTehran(){try{return new Date().toLocaleString('fa-IR',{timeZone:'Asia/Tehran',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}catch(e){return new Date().toLocaleString('fa-IR')}}
function tgCoinCard(coin){
 if(!coin||coin.current_price==null)return'';
 const sym=String(coin.symbol||'').toUpperCase();
 let sc=null;try{sc=score(coin)}catch(e){}
 if(!tgFull()){
  return '\n🪙 <b>'+tgEsc(coin.name||sym)+' ('+tgEsc(sym)+')</b>'+
   '\n💰 <b>'+tgUsd(coin.current_price)+'</b>'+(usdtToman?' · '+tgToman(coin.current_price*usdtToman):'')+
   '\n📊 ۲۴ ساعته: '+tgPct(coin.price_change_percentage_24h_in_currency)+tgScoreBar(sc)}
 return '\n━━━━━━━━━━━━━━\n🪙 <b>'+tgEsc(coin.name||sym)+' ('+tgEsc(sym)+')</b>'+
  (coin.market_cap_rank?' · رتبه '+tgFaNum(coin.market_cap_rank,0):'')+
  '\n💰 قیمت: <b>'+tgUsd(coin.current_price)+'</b>'+
  (usdtToman?'\n'+tgToman(coin.current_price*usdtToman):'')+
  '\n📊 تغییر ۲۴ ساعته: '+tgPct(coin.price_change_percentage_24h_in_currency)+
  (coin.market_cap?'\n🏦 ارزش بازار: '+tgCompact(coin.market_cap):'')+
  (coin.total_volume?'\n🔥 حجم ۲۴ ساعته: '+tgCompact(coin.total_volume):'')+
  tgScoreBar(sc)+'\n🕐 '+tgTehran()+' (تهران)'}
function tgPlanLine(body){
 const lines=String(body||'').replace(/\\n/g,'\n').split('\n')
  .filter(l=>/^(🎯 ورود|🛑 حد ضرر|✅ TP)/.test(l.trim()));
 return lines.length?'\n'+lines.map(l=>tgEsc(l.trim())).join('\n'):''}
// نسخه ۷٫۶: قالب سیگنال معاملاتی نمونه کاربر (برنامه + پس‌زمینه + ربات)
function tgParsePlan(body){
 const t=String(body||'').replace(/\\n/g,'\n');
 const num=re=>{const m=t.match(re);return m?m[1].trim():''};
 const entry=num(/🎯 ورود:\s*([^\n]+)/),sl=num(/🛑 حد ضرر \(SL\):\s*([^\n(]+)/);
 const tp=num(/✅\s*(TP1[^\n]+)/);
 return{entry,sl,tp}}
function tgSignalDir(a){
 // نسخه ۷٫۸: جهت فقط از نوع آلارم (kind) و در نبود آن از عنوان گرفته می‌شود؛
 // هرگز از متن توضیحات، چون هشدارهایی مثل «سیگنال فروش» داخل متن یک
 // سیگنال خرید، جهت را برعکس می‌کرد و SL/TP وارونه دیده می‌شد.
 const k=String((a&&a.kind)||'').toLowerCase();
 if(['sell','short','dump'].includes(k))return -1;
 if(['buy','long','pump'].includes(k))return 1;
 const t=String((a&&a.title)||'');
 if(/آلارم فروش|آلارم شورت|هشدار دامپ|فروش قوی|تست فروش/.test(t))return -1;
 if(/آلارم خرید|آلارم لانگ|هشدار پامپ|خرید قوی|تست خرید/.test(t))return 1;
 return 1}
function tgNum(t){const m=String(t||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?parseFloat(m[0]):NaN}
function validLevels(dir,entry,sl,tp1,tp2,tp3){
 // دروازه اعتبارسنجی: LONG => SL<entry<TP1<TP2<TP3 ؛ SHORT => TP3<TP2<TP1<entry<SL
 const v=[entry,sl,tp1,tp2,tp3];if(v.some(x=>!isFinite(x)||x<=0))return false;
 return dir>0?(sl<entry&&entry<tp1&&tp1<tp2&&tp2<tp3):(tp3<tp2&&tp2<tp1&&tp1<entry&&entry<sl)}
function tgPlanLevelsOk(dir,price,plan){
 if(!price||!plan||!plan.sl||!plan.tp)return false;
 const sl=tgNum(plan.sl),tps=[...String(plan.tp).matchAll(/TP[123]\s*\$?([\d.,]+)/g)].map(m=>tgNum(m[1]));
 return tps.length===3&&validLevels(dir,price,sl,tps[0],tps[1],tps[2])}
function tgIsSignalAlarm(a){
 if(!a)return false;
 if(['buy','sell','long','short','pump','dump'].includes(a.kind))return !!tgPlanLine(a.body)||['long','short'].includes(a.kind);
 return !!tgPlanLine(a.body)}
// نسخه ۷٫۷: هرگز LONG و SHORT یک ارز هم‌زمان به تلگرام نمی‌رود.
// برای هر ارز فقط قوی‌ترین جهت ارسال می‌شود؛ جهت مخالف در بازه ضد اسپم
// سرکوب است و فقط با چرخش قاطع (قدرت ≥۱۵ واحد بیشتر) برمی‌گردد.
function tgDirStateLoad(){const o=lsJSON('tgDirState',{});return o&&typeof o==='object'?o:{}}
function tgDirStateMerged(){
 const st=tgDirStateLoad();
 try{if(window.Android&&Android.backgroundStatus){
  const nat=JSON.parse(Android.backgroundStatus()).tgDirState||{};
  Object.keys(nat).forEach(k=>{const n=nat[k];
   if(n&&(!st[k]||(n.t||0)>(st[k].t||0)))st[k]=n})}}catch(e){}
 return st}
function tgAlarmStrength(a){
 const t=String((a&&a.title)||'')+' '+String((a&&a.body)||'')
  .replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
 let m=t.match(/اطمینان\s*(\d{1,3})\s*[٪%]/);if(m)return Math.min(100,+m[1]);
 m=t.match(/امتیاز\s*(?:پامپ|دامپ|سیگنال)?\s*[:]?\s*(-?\d{1,3})/);
 if(m)return Math.min(100,Math.abs(+m[1]));
 return ['long','short'].includes(a&&a.kind)?80:['buy','sell'].includes(a&&a.kind)?75:65}
function tgDirectionGate(a,coin){
 // خروجی: {ok:true,dir,strength,key} یا {ok:false,reason}
 if(!tgIsSignalAlarm(a))return{ok:true,dir:0};
 const sym=String((coin&&coin.symbol)||a.symbol||'').toUpperCase().replace(/USDT$/,'');
 const key=sym||String(a.coinId||'');if(!key)return{ok:true,dir:0};
 const dir=tgSignalDir(a),strength=tgAlarmStrength(a),now=Date.now();
 const windowMs=Math.max(30,(typeof sigAlarm!=='undefined'&&sigAlarm.cooldown)||30)*60000;
 const st=tgDirStateMerged(),prev=st[key];
 // پاک‌سازی رکوردهای خیلی قدیمی
 Object.keys(st).forEach(k=>{if(now-(st[k].t||0)>windowMs*4)delete st[k]});
 if(prev&&prev.dir&&now-(prev.t||0)<windowMs){
  const prevDir=prev.dir>0?1:-1,prevStr=prev.strength||0;
  if(prevDir!==dir&&strength<prevStr+15){
   lsSet('tgDirState',st);
   return{ok:false,dir,strength,key,reason:'جهت مخالف '+key+' به تلگرام فرستاده نشد: جهت قبلی '+(prevDir>0?'خرید/LONG':'فروش/SHORT')+' با قدرت '+prevStr+' هنوز فعال است و این جهت قدرت '+strength+' دارد؛ چرخش قاطع نیست (صبر کن).'}}
  if(prevDir===dir&&strength<prevStr+15){
   lsSet('tgDirState',st);
   return{ok:false,dir,strength,key,reason:'پیام تکراری '+key+' ('+(dir>0?'خرید/LONG':'فروش/SHORT')+') در بازه ضد اسپم به تلگرام فرستاده نشد.'}}
 }
 st[key]={dir,strength,t:now,kind:a.kind||''};
 lsSet('tgDirState',st);
 try{persistTelegram()}catch(e){}
 return{ok:true,dir,strength,key}}
function tgSignalSample(a,coin,contracts){
 if(!coin)return '';
 const sym=String(coin.symbol||(a&&a.symbol)||'').toUpperCase().replace(/USDT$/,'');
 const name=coin.name||sym,price=coin.current_price!=null?coin.current_price:(a&&a.price);
 const dir=tgSignalDir(a),plan=tgParsePlan(a&&a.body);
 const _pctFa=v=>(v>0?'+':'')+String(v.toFixed(1)).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]).replace('.', '٫')+'٪';
 const _ok=tgPlanLevelsOk(dir,price,plan);
 const entry=(_ok&&plan.entry)||(price?money(price*.996)+' – '+money(price*1.004):'—');
 const sl=(_ok&&plan.sl)||(price?money(price*(1-dir*.03)):'—');
 const tp=(_ok&&plan.tp)||(price?('TP1 '+money(price*(1+dir*.06))+' ('+_pctFa(dir*6)+') | TP2 '+money(price*(1+dir*.09))+' ('+_pctFa(dir*9)+') | TP3 '+money(price*(1+dir*.12))+' ('+_pctFa(dir*12)+')'):'—');
 const bodyLines=String((a&&a.body)||'').replace(/\\n/g,'\n').split('\n').map(x=>x.trim()).filter(Boolean)
  .filter(l=>!/^(🎯 ورود|🛑 حد ضرر|✅ TP|حجم پیشنهادی|سیگنال سود|اگر داری|⚠️ فیوچرز|تعقیب قیمت|اهرم را کم)/.test(l));
 const reasons=bodyLines.filter(l=>/مومنتوم|حجم|اجماع|اطمینان|امتیاز|پامپ|دامپ|نهنگ|شکست|حمایت|مقاومت/.test(l)).slice(0,2);
 const scenario=reasons.length?reasons.join('\n'):(dir>0
  ?'قیمت در محدوده حمایتی واکنش صعودی نشان داده و هم‌جهتی عوامل سیگنال، ادامه حرکت به سمت اهداف را محتمل می‌کند.'
  :'قیمت زیر محدوده مقاومتی تحت فشار فروش است و هم‌جهتی عوامل سیگنال، ادامه حرکت نزولی به سمت اهداف را محتمل می‌کند.');
 let sc=null;try{sc=score(coin)}catch(e){}
 return '<b>سیگنال معاملاتی '+tgEsc(name)+' ('+tgEsc(sym)+'/USDT)</b>'+
  (price!=null?'\n💰 قیمت فعلی: <b>'+tgUsd(price)+'</b>'+(usdtToman?' · '+tgToman(price*usdtToman):''):'')+
  '\n📊 تغییر ۲۴ ساعته: '+tgPct(coin.price_change_percentage_24h_in_currency)+tgScoreBar(sc)+
  '\n\n⏱ تایم‌فریم: چندتایم‌فریمی'+
  '\n\n'+(dir>0?'🟢 نوع معامله: خرید (BUY / LONG)':'🔴 نوع معامله: فروش (SELL / SHORT)')+
  '\n\nمحدوده ورود (ENTRY): '+tgEsc(entry)+
  '\n\n🛑 حد ضرر (STOP LOSS): '+tgEsc(sl)+
  '\n\n🎯 اهداف قیمتی (TAKE PROFIT):'+
  '\n- '+tgEsc(tp)+
  '\n\n📈 سناریوی معامله:\n'+tgEsc(scenario)+
  '\n\n⚠️ ابطال سناریو: '+(dir>0?'شکست محدوده ':'عبور از محدوده ')+tgEsc(sl)+'.'+
  '\n\nمدیریت سرمایه: رعایت حد ضرر و مدیریت حجم معامله الزامی است'+
  (contracts||'')+'\n🕐 '+tgTehran()}
function tgAlarmText(a,coin,contracts){
 const title='🔔 <b>'+tgEsc(a.title)+'</b>';
 if(coin&&tgIsSignalAlarm(a)){
  const sample=tgSignalSample(a,coin,contracts);
  if(tgFull())return sample+'\n━━━━━━━━━━━━━━\n'+tgEsc(String(a.body||'').replace(/\\n/g,'\n'))+tgEsc('\n💓 کریپتوپالس · سازنده: سعید اسعدی');
  return sample}
 if(tgFull())return title+'\n'+tgEsc(String(a.body||'').replace(/\\n/g,'\n'))+tgCoinCard(coin)+contracts+tgEsc('\n━━━━━━━━━━━━━━\n💓 کریپتوپالس · سازنده: سعید اسعدی');
 if(coin&&coin.current_price!=null)return title+tgCoinCard(coin)+tgPlanLine(a.body)+contracts+'\n🕐 '+tgTehran();
 const lines=String(a.body||'').replace(/\\n/g,'\n').split('\n').filter(Boolean).slice(0,2);
 return title+(lines.length?'\n'+tgEsc(lines.join('\n')):'')+'\n🕐 '+tgTehran()}
let tgQueue=Promise.resolve(),tgOutboxTimer=null;
function tgPlain(t){return String(t||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'')
 .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&')}
function tgOutboxLoad(){const a=lsJSON('tgOutbox',[]);return Array.isArray(a)?a:[]}
function tgOutboxSave(a){try{lsSet('tgOutbox',a.slice(-30))}catch(e){}}
function tgRecord(queued,ok,msg,src){try{lsSet('tgLastSend',{queued,sent:Date.now(),delay:Date.now()-queued,ok:!!ok,msg:msg||'',src:src||'برنامه'})}catch(e){}try{refreshTelegramUI()}catch(e){}}
function tgSkip(reason){try{lsSet('tgLastSkip',{t:Date.now(),reason})}catch(e){}try{refreshTelegramUI()}catch(e){}}
async function telegramSendNow(text,force,photoUrl){
 if(!force&&!tgSettings.on)return{ok:false,msg:'ارسال آلارم به تلگرام خاموش است',permanent:true};
 if(!tgSettings.token||!tgSettings.chatId)return{ok:false,msg:'توکن یا Chat ID کامل نیست؛ راهنمای اتصال ربات را انجام بده',permanent:true};
 const body=String(text||'').slice(0,4000);
 const preview=(photoUrl&&/^https:\/\//.test(photoUrl))?{link_preview_options:{url:photoUrl,prefer_small_media:true,show_above_text:false}}:{disable_web_page_preview:true};
 let r=await telegramApi('sendMessage',Object.assign({chat_id:tgSettings.chatId,text:body,parse_mode:'HTML'},preview),12000);
 if(r.ok)return{ok:true};
 const plain=tgPlain(body).slice(0,4000);
 let r2=await telegramApi('sendMessage',Object.assign({chat_id:tgSettings.chatId,text:plain},preview),12000);
 if(r2.ok)return{ok:true,plain:true};
 if(r.network||r2.network){
  await new Promise(res=>setTimeout(res,1500));
  r2=await telegramApi('sendMessage',Object.assign({chat_id:tgSettings.chatId,text:plain},preview),12000);
  if(r2.ok)return{ok:true,plain:true};
 }
 const bad=r2&&r2.description?r2:r;
 return{ok:false,msg:telegramErrorFa(bad),status:bad&&bad.status,network:!!(bad&&bad.network),
  permanent:!!(bad&&[400,401,403].includes(bad.status)&&!String(bad.description||'').toLowerCase().includes('parse'))}}
async function tgProcessOutbox(){
 const box=tgOutboxLoad();let changed=false,last=null;
 for(const item of box){
  if(item.done||(item.nextRetry&&item.nextRetry>Date.now()))continue;
  const r=await telegramSendNow(item.text,item.force,item.photoUrl);last=r;
  tgRecord(item.queued,r.ok,r.msg||'',item.src||'برنامه');
  if(r.ok){item.done=true;changed=true;
  }else{item.attempts=(item.attempts||0)+1;item.lastError=r.msg||'';changed=true;
   if(r.permanent||item.attempts>=8)item.done=true;
   else item.nextRetry=Date.now()+Math.min(15*60000,30000*Math.pow(2,item.attempts-1));}
 }
 const remain=box.filter(x=>!x.done);
 if(changed)tgOutboxSave(remain);
 if(remain.length){clearTimeout(tgOutboxTimer);
  const wait=Math.max(5000,Math.min(...remain.map(x=>Math.max(0,(x.nextRetry||0)-Date.now()))));
  tgOutboxTimer=setTimeout(()=>telegramEnqueue(()=>tgProcessOutbox()),wait)}
 try{refreshTelegramUI()}catch(e){}
 return last||{ok:true,msg:'صف تلگرام خالی است'}}
function telegramEnqueue(fn){const run=tgQueue.then(fn);tgQueue=run.catch(()=>{});return run}
async function telegramSendRich(text,photoUrl,force,src,meta){
 const item={id:'tg'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),
  text:String(text||''),photoUrl:photoUrl||'',force:!!force,src:src||'برنامه',queued:Date.now(),attempts:0,
  coinKey:(meta&&meta.key)||'',dir:(meta&&meta.dir)||0};
 let box=tgOutboxLoad();
 if(item.coinKey&&item.dir){
  // تکراری‌زدایی صف بر اساس ارز+جهت: پیام جهت مخالفِ در صف حذف و
  // پیام هم‌جهتِ تکراریِ در صف دوباره اضافه نمی‌شود.
  box=box.filter(x=>!(x.coinKey===item.coinKey&&x.dir&&x.dir!==item.dir));
  if(box.some(x=>x.coinKey===item.coinKey&&x.dir===item.dir)){
   tgOutboxSave(box);return{ok:true,deduped:true}}}
 box.push(item);tgOutboxSave(box);
 return telegramEnqueue(async()=>{
  const r=await tgProcessOutbox();
  const still=tgOutboxLoad().some(x=>x.id===item.id);
  return still?{ok:false,msg:(r&&r.msg)||'پیام در صف تلاش دوباره تلگرام ماند'}:{ok:true}})}
async function retryTelegramQueue(btn){
 if(!saveTelegramSilent())return;
 const box=tgOutboxLoad();box.forEach(x=>{x.nextRetry=0});tgOutboxSave(box);
 setBtnLoading(btn,true,'در حال تلاش دوباره…');
 const r=await telegramEnqueue(()=>tgProcessOutbox());setBtnLoading(btn,false);
 toast(r.ok?'✅ صف تلگرام بررسی شد':'❌ ارسال تلگرام ناموفق بود: '+(r.msg||'خطای نامشخص'))}
async function testTelegram(btn){
 if(!saveTelegramSilent())return;
 if(!tgSettings.token)return toast('⚠️ اول توکن ربات را از BotFather بگیر و در کادر توکن بچسبان');
 if(!tgSettings.chatId)return toast('⚠️ هنوز Chat ID نداری؛ اول به رباتت پیام بفرست و دکمه «🔎 دریافت خودکار Chat ID» را بزن');
 setBtnLoading(btn,true,'در حال ارسال پیام تست…');
 const _btc=coins.find(x=>x.id==='bitcoin');const r=await telegramSendRich(tgFull()?'🔔 <b>پیام تست ربات تلگرام کریپتوپالس</b> 💓\nاگر این پیام را می‌بینی، اتصال ربات درست است و آلارم‌ها با آیکون ارز و قالب کامل به همین چت می‌آیند.'+tgCoinCard(_btc)+'\n— کریپتوپالس، سازنده: سعید اسعدی':'🔔 <b>پیام تست کریپتوپالس</b> 💓 اتصال درست است.'+tgCoinCard(_btc)+'\n🕐 '+tgTehran(),_btc&&_btc.image,true);
 setBtnLoading(btn,false);
 const st=$('tgStatus');
 if(r.ok){if(st){st.dataset.keep='1';st.textContent='✅ پیام تست با موفقیت به تلگرام ارسال شد؛ چت رباتت را بررسی کن.'}
  toast('✅ پیام تست با موفقیت به تلگرام ارسال شد؛ چت ربات را بررسی کن')}
 else{if(st){st.dataset.keep='1';st.textContent='❌ ارسال پیام تست ناموفق بود: '+r.msg}
  toast('❌ ارسال پیام تست ناموفق بود: '+r.msg)}}
async function testTelegramAlarm(btn){
 if(!saveTelegramSilent())return;
 if(!tgSettings.token)return toast('⚠️ اول توکن ربات را وارد کن');
 if(!tgSettings.chatId)return toast('⚠️ اول Chat ID را دریافت کن');
 setBtnLoading(btn,true,'در حال ارسال آلارم تست…');
 const c=coins.find(x=>x.id==='bitcoin')||{id:'bitcoin',name:'Bitcoin',symbol:'BTC',current_price:100000,price_change_percentage_24h_in_currency:0,image:''};
 const p=c.current_price||100000;
 let contracts='';try{const cached=cachedCoinContracts(c);if(cached)contracts=tgContractsHtml(c,cached)}catch(e){}
 const _plan=dir=>'🎯 ورود: '+money(p*.996)+' تا '+money(p*1.004)+'\n🛑 حد ضرر (SL): '+money(p*(1-dir*.03))+'\n✅ TP1 '+money(p*(1+dir*.06))+' | TP2 '+money(p*(1+dir*.09))+' | TP3 '+money(p*(1+dir*.12));
 // تست فقط یک جهت می‌فرستد: جهت قوی‌تر فعلی بیت‌کوین (هرگز LONG و SHORT با هم)
 let _dir=1;try{const _cons=consensusSignal(c);_dir=_cons.score<0?-1:1}catch(e){}
 const msg='🚨 <b>آلارم تست سیگنال کریپتوپالس</b>\n\n'+
  tgSignalSample({kind:_dir>0?'buy':'sell',title:_dir>0?'تست خرید':'تست فروش',
   body:(_dir>0?'سیگنال خرید قوی اجماعی چندمنبعی':'سیگنال فروش قوی اجماعی چندمنبعی')+'\n'+_plan(_dir),price:p},c,contracts)+
  '\n\nاین فقط تست اتصال و نمونه یک جهت است، سیگنال واقعی نیست.';
 const r=await telegramSendRich(msg,c.image,true,'تست آلارم');
 setBtnLoading(btn,false);
 const st=$('tgStatus');if(st){st.dataset.keep='1';st.textContent=r.ok?'✅ آلارم تست سیگنال به تلگرام ارسال شد؛ چت ربات را بررسی کن.':'❌ آلارم تست ارسال نشد: '+r.msg}
 toast(r.ok?'✅ آلارم تست سیگنال به تلگرام ارسال شد':'❌ آلارم تست ارسال نشد: '+r.msg)}
async function fetchTelegramChatId(btn){
 if(!saveTelegramSilent())return;
 if(!tgSettings.token)return toast('⚠️ اول توکن ربات را از BotFather بگیر و در کادر توکن بچسبان');
 setBtnLoading(btn,true,'در حال خواندن پیام‌های ربات…');
 const me=await telegramApi('getMe',{});
 if(!me.ok){setBtnLoading(btn,false);
  const msg='❌ بررسی توکن ناموفق بود: '+telegramErrorFa(me);
  const st=$('tgStatus');if(st){st.dataset.keep='1';st.textContent=msg}
  return toast(msg)}
 if(me.result&&me.result.username)tgSettings.botUsername=me.result.username;
 const up=await telegramApi('getUpdates',{limit:50,timeout:0,allowed_updates:['message']});
 setBtnLoading(btn,false);
 if(!up.ok){const msg='❌ گرفتن Chat ID ناموفق بود: '+telegramErrorFa(up);
  const st=$('tgStatus');if(st){st.dataset.keep='1';st.textContent=msg}
  return toast(msg)}
 const updates=Array.isArray(up.result)?up.result:[];
 let found=null;
 for(let pass=0;pass<2&&!found;pass++)
  for(let i=updates.length-1;i>=0;i--){
   const chat=updates[i]&&updates[i].message&&updates[i].message.chat;
   if(chat&&chat.id!=null&&(pass===1||chat.type==='private')){found=chat;break}}
 if(!found){persistTelegram();refreshTelegramUI();
  const msg='⚠️ پیامی از تو برای ربات پیدا نشد؛ اول دکمه «✈️ باز کردن ربات من» را بزن، Start را بزن و یک پیام مثل «سلام» بفرست، بعد دوباره «دریافت خودکار Chat ID» را بزن.';
  const st=$('tgStatus');if(st){st.dataset.keep='1';st.textContent=msg}
  return toast(msg)}
 tgSettings.chatId=String(found.id);persistTelegram();
 const st=$('tgStatus');if(st)delete st.dataset.keep;
 refreshTelegramUI();
 toast('✅ Chat ID پیدا و ذخیره شد: '+tgSettings.chatId+' — حالا «📬 ارسال پیام تست» را بزن')}
const _deliverAlarmV25=deliverAlarm;
deliverAlarm=function(a){
 _deliverAlarmV25(a);
 if(a.kind!=='test'){
  if(!tgSettings.on){tgSkip('کلید «ارسال آلارم به تلگرام من» خاموش است');return}
  if(!tgSettings.token||!tgSettings.chatId){tgSkip('توکن یا Chat ID کامل نیست');return}
  if(inQuietHours()){tgSkip('ساعات سکوت آلارم فعال است');return}
  const _coin0=tgCoinForAlarm(a);
  const _gate=tgDirectionGate(a,_coin0);
  if(!_gate.ok){tgSkip(_gate.reason);return}
  (async()=>{let contracts='',coin=_coin0;
   try{coin=coin||tgCoinForAlarm(a);
    if(coin){const cached=cachedCoinContracts(coin);
     if(cached)contracts=tgContractsHtml(coin,cached);
     else{const list=await Promise.race([fetchCoinContracts(coin),new Promise(r=>setTimeout(()=>r(null),2500))]);
      if(list)contracts=tgContractsHtml(coin,list)}}}catch(e){}
   const msg=tgAlarmText(a,coin,contracts);
   const r=await telegramSendRich(msg,coin&&coin.image,false,'آلارم برنامه',{key:_gate.key||'',dir:_gate.dir||0});if(!r.ok)tgSkip(r.msg||'ارسال تلگرام ناموفق بود و در صف ماند')})().catch(e=>tgSkip('خطای داخلی ارسال تلگرام: '+((e&&e.message)||e)))}}

try{persistTelegram();setTimeout(()=>{if(tgOutboxLoad().length)telegramEnqueue(()=>tgProcessOutbox())},2500)}catch(e){}
// ----- 🤖 دستیار متنی هوشمند (از داده برنامه) -----
function findCoinInText(text){
 const t=String(text||'').toLowerCase();
 for(const[fa,sym]of Object.entries(FA_COIN_NAMES))if(t.includes(fa)){
  const c=coins.find(x=>x.symbol.toUpperCase()===sym);if(c)return c}
 const words=t.match(/[a-z]{2,12}/g)||[];
 for(const w of words){
  const c=coins.find(x=>x.symbol.toLowerCase()===w||x.name.toLowerCase()===w||x.id===w);
  if(c)return c}
 for(const c of coins)if(c.name.length>3&&t.includes(c.name.toLowerCase()))return c;
 return null}
const IND_EXPLAIN={
 rsi:'RSI قدرت خریداران و فروشندگان را بین ۰ تا ۱۰۰ نشان می‌دهد. زیر ۳۰ یعنی فروش افراطی (احتمال برگشت بالا)، بالای ۷۰ یعنی خرید افراطی (احتمال اصلاح). به‌تنهایی سیگنال قطعی نیست و در روند قوی می‌تواند مدت‌ها در ناحیه افراطی بماند.',
 macd:'MACD اختلاف دو میانگین متحرک نمایی است؛ عبور خط MACD از خط سیگنال به سمت بالا نشانه شروع مومنتوم صعودی و عبور به سمت پایین نشانه مومنتوم نزولی است. هیستوگرام مثبت یعنی خریداران قوی‌ترند.',
 ema:'EMA میانگین متحرک نمایی است و به قیمت‌های تازه وزن بیشتری می‌دهد. EMA20 بالای EMA50 یعنی روند کوتاه‌مدت صعودی؛ قیمت بالای EMA200 یعنی روند بلندمدت صعودی است.',
 ichimoku:'ایچیموکو یک سیستم کامل روند است: قیمت بالای ابر کومو یعنی روند صعودی، زیر ابر یعنی نزولی و داخل ابر یعنی بازار بی‌تصمیم.',
 bollinger:'باندهای بولینگر نوسان قیمت را نشان می‌دهند؛ باریک شدن باندها یعنی آرامش قبل از حرکت بزرگ و برخورد قیمت به باند بالا/پایین یعنی کشیدگی بیش از حد قیمت.',
 stochastic:'استوکاستیک جای قیمت فعلی را نسبت به سقف و کف دوره اخیر نشان می‌دهد؛ زیر ۲۰ اشباع فروش و بالای ۸۰ اشباع خرید است.'};
function chatAnswer(q){
 const intent=chatIntent(q),c=findCoinInText(q);
 const toman=p=>usdtToman?' ('+fmt(p*usdtToman,0)+' تومان)':'';
 if(!coins.length)return'داده بازار هنوز دریافت نشده؛ چند لحظه صبر کن و دوباره بپرس.';
 if(intent==='summary'||intent==='fear'||intent==='dominance'||intent==='tether'){
  const t=totals(),btc=coins.find(x=>x.id==='bitcoin'),ud=usdtDomData(),r=currentMarketRisk();
  if(intent==='tether')return usdtToman?'💵 تتر الان حدود '+fmt(usdtToman,0)+' تومان است. نرخ چند صرافی ایرانی را در بخش «نرخ تتر بازار ایران» کنار هم ببین.':'نرخ تتر هنوز دریافت نشده است.';
  if(intent==='fear')return fearVal!=null?'😱 شاخص ترس و طمع الان '+fearVal+' از ۱۰۰ است ('+(fearVal>=75?'طمع شدید — مراقب اصلاح باش':fearVal>=55?'طمع':fearVal>=45?'خنثی':fearVal>=25?'ترس':'ترس شدید — معمولاً فرصت خرید پله‌ای')+').':'شاخص ترس و طمع هنوز دریافت نشده است.';
  if(intent==='dominance')return t?'👑 دامیننس بیت‌کوین '+t.dom.toFixed(2)+'٪ است'+(ud?' و دامیننس تتر '+ud.dom.toFixed(2)+'٪':'')+'. دامیننس بیت‌کوین بالا یعنی پول بیشتر سمت بیت‌کوین است و آلت‌کوین‌ها ضعیف‌ترند؛ دامیننس تتر بالا یعنی پول‌ها نقد شده و منتظرند.':'داده دامیننس هنوز آماده نیست.';
  return'📰 خلاصه بازار:\n• بیت‌کوین '+money(btc.current_price)+toman(btc.current_price)+' · روزانه '+pct(btc.price_change_percentage_24h_in_currency)+'\n• ارزش کل بازار '+(t?money(t.TOTAL):'—')+' · دامیننس بیت‌کوین '+(t?t.dom.toFixed(1)+'٪':'—')+(ud?' · دامیننس تتر '+ud.dom.toFixed(2)+'٪':'')+'\n• ترس و طمع: '+(fearVal!=null?fearVal:'—')+' · ریسک کلی بازار: '+r.score+' از ۱۰۰ ('+r.label+')'+(usdtToman?'\n• تتر: '+fmt(usdtToman,0)+' تومان':'')}
 if(intent==='marketRisk'){
  const r=currentMarketRisk();
  const p=positionSuggest(riskProfile,r.score,parseFloat(($('riskCapital')||{}).value)||1000);
  return'🎯 امتیاز ریسک کلی بازار: '+r.score+' از ۱۰۰ — '+r.label+'\n'+
   r.parts.map(x=>'• '+x.name+': '+(x.v>0?'ریسک +'+x.v:x.v<0?'ریسک '+x.v:'خنثی')).join('\n')+
   '\nبا پروفایل ریسک‌پذیری تو، هر موقعیت حداکثر '+p.posPct+'٪ سرمایه و اهرم حداکثر '+p.maxLev+'× پیشنهاد می‌شود.'}
 if(intent==='portfolioRisk'){
  if(!holdings.length)return'💼 پورتفوی تو خالی است؛ در بخش پورتفوی دارایی‌ات را ثبت کن تا ریسکش را حساب کنم.';
  let total=0,cost=0,noStop=0;const rows=[];
  holdings.forEach(h=>{const coin=coins.find(x=>x.symbol.toUpperCase()===h.sym);
   const price=coin?coin.current_price:h.buy;const val=price*h.amt;
   total+=val;cost+=h.buy*h.amt;if(!h.sl)noStop++;
   rows.push({sym:h.sym,val,pl:(price-h.buy)*h.amt,sl:h.sl,price})});
  rows.sort((a,b)=>b.val-a.val);
  const top=rows[0],conc=total?top.val/total*100:0;
  const riskToStop=rows.reduce((a,r)=>a+(r.sl&&r.price>r.sl?(r.price-r.sl)*(r.val/r.price):0),0);
  return'💼 ریسک پورتفوی تو:\n• ارزش فعلی: '+money(total)+toman(total)+' · سود/ضرر: '+money(total-cost)+' ('+pct(cost?(total-cost)/cost*100:0)+')\n• بزرگ‌ترین دارایی: '+top.sym+' با '+conc.toFixed(0)+'٪ پورتفوی'+(conc>50?' ⚠️ تمرکز بالاست؛ تنوع‌بخشی را بیشتر کن':'')+'\n• دارایی بدون حد ضرر: '+noStop+' از '+rows.length+(noStop?' ⚠️ برایشان حد ضرر بگذار':' ✅')+'\n• اگر همه حد ضررها بخورد، حدود '+money(riskToStop)+' از دست می‌دهی ('+(total?(riskToStop/total*100).toFixed(1):0)+'٪ پورتفوی).'}
 if(intent==='bestSignal'||intent==='worstSignal'){
  const sorted=[...coins].filter(x=>(x.market_cap||0)>1e8).map(x=>({c:x,s:score(x)}))
   .sort((a,b)=>intent==='bestSignal'?b.s-a.s:a.s-b.s).slice(0,5);
  return(intent==='bestSignal'?'🟢 قوی‌ترین سیگنال‌های خرید الان:\n':'🔴 قوی‌ترین سیگنال‌های فروش الان:\n')+
   sorted.map(({c:x,s},i)=>(i+1)+'. '+x.name+' ('+x.symbol.toUpperCase()+') — امتیاز '+s+' · '+money(x.current_price)+' · روزانه '+pct(x.price_change_percentage_24h_in_currency)).join('\n')+
   '\nقبل از معامله، صفحه ارز، اندیکاتورها و چک‌لیست امنیت را ببین؛ سیگنال قطعی نیست.'}
 if(intent==='indicator'){
  const t=String(q).toLowerCase();
  const key=t.includes('macd')||t.includes('مکدی')?'macd':t.includes('ema')?'ema':
   t.includes('ایچیموکو')?'ichimoku':t.includes('بولینگر')?'bollinger':
   t.includes('استوکاستیک')?'stochastic':'rsi';
  let extra='';
  if(c&&scrRsiMap[c.symbol.toUpperCase()]!=null&&key==='rsi')
   extra='\nRSI روزانه '+c.name+' الان '+scrRsiMap[c.symbol.toUpperCase()].toFixed(0)+' است.';
  return'📈 '+IND_EXPLAIN[key]+extra+'\nدر صفحه هر ارز، بخش اندیکاتورها مقدار زنده همه این‌ها را با تایم‌فریم‌های مختلف نشان می‌دهد.'}
 if(intent==='airdrop')return'🎁 جدیدترین ایردراپ‌های معتبر با آموزش فارسی و لینک رسمی در بخش «ایردراپ‌های معتبر» هست؛ از همه بخش‌ها بازش کن. یادت باشد: سید نده، برای گرفتن پاداش پول نده و با کیف پول جدا کار کن.';
 if((intent==='whyPump'||intent==='whyDump')&&c){
  const r=pdScoreCoin(c),type=intent==='whyPump'?'pump':'dump';
  const reasons=type==='pump'?r.pumpReasons:r.dumpReasons;
  return(type==='pump'?'🚀 چرا '+c.name+' ممکن است پامپ کند؟':'📉 چرا '+c.name+' ممکن است دامپ کند؟')+
   '\nامتیاز '+(type==='pump'?'پامپ':'دامپ')+': '+(type==='pump'?r.pump:r.dump)+' از ۱۰۰ · قیمت '+money(c.current_price)+' · روزانه '+pct(c.price_change_percentage_24h_in_currency)+'\n'+
   (reasons.length?reasons.map(x=>'• '+x).join('\n'):'عامل قوی هم‌جهتی فعلاً دیده نمی‌شود.')+
   '\nاین هشدار احتمالی از '+r.availCount+' عامل داده‌دار است، نه پیش‌بینی قطعی.'}
 if(c&&(intent==='price'||intent==='signal'||intent==='whyPump'||intent==='whyDump'||intent==='unknown')){
  const s=score(c);
  return'🪙 '+c.name+' ('+c.symbol.toUpperCase()+')\n• قیمت: '+money(c.current_price)+toman(c.current_price)+'\n• تغییر: ۱ساعته '+pct(c.price_change_percentage_1h_in_currency)+' · روزانه '+pct(c.price_change_percentage_24h_in_currency)+' · هفتگی '+pct(c.price_change_percentage_7d_in_currency)+'\n• امتیاز سیگنال: '+s+' ('+(s>=45?'خرید قوی 🟢':s>=18?'خرید 🟢':s<=-45?'فروش قوی 🔴':s<=-18?'فروش 🔴':'خنثی 🟡')+')\n• رتبه بازار: #'+(c.market_cap_rank||'—')+' · حجم روزانه '+money(c.total_volume)+(c.ath_change_percentage!=null?'\n• از سقف تاریخی: '+pct(c.ath_change_percentage):'')+'\nبرای جزئیات کامل روی ارز در لیست بازار بزن.'}
 return'🤖 متوجه سؤالت نشدم. این‌ها را می‌توانم جواب بدهم:\n• «قیمت بیت کوین چنده؟»\n• «چرا سولانا پامپ می‌کنه؟»\n• «بهترین سیگنال خرید»\n• «RSI یعنی چی؟»\n• «ریسک پورتفوی من» · «امتیاز ریسک بازار»\n• «خلاصه بازار» · «نرخ تتر» · «ترس و طمع»'}
function askChat(preset){
 const inp=$('chatInput');
 const q=(preset||(inp?inp.value:'')||'').trim();
 if(!q)return toast('سؤالت را بنویس');
 if(inp&&preset)inp.value=preset;
 const log=$('chatLog');
 if(log)log.innerHTML='<div class="alertItem"><span>🗣️ تو: '+escHtml(q)+'</span></div>'+log.innerHTML;
 const ans=chatAnswer(q);
 if(log)log.innerHTML='<div class="toolOut">🤖 '+escHtml(ans).replace(/\n/g,'<br>')+'</div>'+log.innerHTML;
 renderRiskBox()}
const _runAssistantV25=runAssistantCommand;
runAssistantCommand=function(raw){
 const intent=chatIntent(raw);
 if(['whyPump','whyDump','bestSignal','worstSignal','indicator','portfolioRisk','marketRisk','fear','dominance','airdrop'].includes(intent)){
  const log=$('assistantLog');
  if(log&&raw)log.innerHTML='<div class="alertItem"><span>🗣️ تو: '+escHtml(raw)+'</span></div>'+log.innerHTML;
  if(intent==='airdrop')gotoTab('airdrops');
  return assistantReply(chatAnswer(raw))}
 return _runAssistantV25(raw)};

// ----- ⚡ آلارم هوشمند اگر ـ آنگاه -----
const SMART_TYPES={price:'قیمت (دلار)',chg24:'تغییر ۲۴ساعته (٪)',volRatio:'حجم/ارزش بازار (٪)',
 signal:'امتیاز سیگنال',pump:'امتیاز پامپ',dump:'امتیاز دامپ',funding:'فاندینگ (٪)',btcDom:'دامیننس بیت‌کوین (٪)',rsi:'RSI روزانه'};
let smartAlerts=lsJSON('smartAlerts',[]);
function saveSmartAlerts(){lsSet('smartAlerts',smartAlerts)}
function smartCondRowHtml(){
 return '<div class="sa2Row" style="display:flex;gap:6px;margin:6px 0">'+
 '<select class="sa2Type" style="flex:2">'+Object.entries(SMART_TYPES).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>'+
 '<select class="sa2Op" style="flex:1"><option value=">">بیشتر از</option><option value="<">کمتر از</option><option value=">=">≥</option><option value="<=">≤</option></select>'+
 '<input class="sa2Val" type="number" inputmode="decimal" placeholder="مقدار" style="flex:1">'+
 '<button class="miniBtn" onclick="this.parentElement.remove()">✕</button></div>'}
function addSmartCondRow(){
 const box=$('sa2Conds');if(!box)return;
 if(box.children.length>=4)return toast('حداکثر ۴ شرط');
 box.insertAdjacentHTML('beforeend',smartCondRowHtml())}
function smartCtx(c){
 const sym=c.symbol.toUpperCase(),f=futures[sym+'USDT'],t=totals();
 let pump=null,dump=null;
 try{const r=pdScoreCoin(c);pump=r.pump;dump=r.dump}catch(e){}
 return{price:c.current_price,chg24:c.price_change_percentage_24h_in_currency,
  volRatio:c.market_cap?c.total_volume/c.market_cap*100:null,signal:score(c),
  pump,dump,funding:f&&f.funding!=null?f.funding*100:null,
  btcDom:t?t.dom:null,rsi:scrRsiMap[sym]!=null?scrRsiMap[sym]:null}}
function smartAlertText(a){
 return a.sym+' — '+a.conds.map(cd=>SMART_TYPES[cd.type]+' '+({'>':'بیشتر از','<':'کمتر از','>=':'≥','<=':'≤'}[cd.op])+' '+cd.value)
  .join(a.logic==='OR'?' یا ':' و ')}
function saveSmartAlert(){
 const sym=($('sa2Sym').value||'').trim().toUpperCase();
 if(!sym)return toast('نماد ارز را وارد کن (یا FAV برای علاقه‌مندی‌ها)');
 const conds=[...document.querySelectorAll('.sa2Row')].map(r=>({
  type:r.querySelector('.sa2Type').value,op:r.querySelector('.sa2Op').value,
  value:parseFloat(r.querySelector('.sa2Val').value)})).filter(cd=>!isNaN(cd.value));
 if(!conds.length)return toast('حداقل یک شرط با مقدار وارد کن');
 smartAlerts.push({id:Date.now(),sym,logic:$('sa2Logic').value,conds,enabled:true,lastState:false,lastFired:0});
 saveSmartAlerts();renderSmartAlerts();
 toast('⚡ آلارم هوشمند ثبت شد');
 if(window.Android&&Android.requestNotify)Android.requestNotify()}
function renderSmartAlerts(){
 const box=$('sa2Conds');
 if(box&&!box.children.length){box.innerHTML=smartCondRowHtml()+smartCondRowHtml()}
 const el=$('smartAlertList');if(!el)return;
 el.innerHTML=smartAlerts.length?smartAlerts.map((a,i)=>
  '<div class="alertItem"><span>⚡ '+escHtml(smartAlertText(a))+(a.enabled?'':' (خاموش)')+'</span>'+
  '<span><button class="miniBtn" onclick="testSmartAlert('+i+')">تست</button> '+
  '<button class="miniBtn" onclick="toggleSmartAlert('+i+')">'+(a.enabled?'خاموش':'روشن')+'</button> '+
  '<button class="miniBtn" onclick="smartAlerts.splice('+i+',1);saveSmartAlerts();renderSmartAlerts()">حذف</button></span></div>').join('')
  :'<p class="small">هنوز آلارم هوشمندی ثبت نشده است.</p>'}
function toggleSmartAlert(i){smartAlerts[i].enabled=!smartAlerts[i].enabled;
 smartAlerts[i].lastState=false;saveSmartAlerts();renderSmartAlerts()}
function evalSmartAlert(a){
 const pool=a.sym==='FAV'?coins.filter(c=>isFav(c.id))
  :coins.filter(c=>c.symbol.toUpperCase()===a.sym);
 if(!pool.length)return{state:null,coin:null,detail:'ارز در فهرست پیدا نشد'};
 for(const c of pool){
  const ctx=smartCtx(c);
  const results=a.conds.map(cd=>evalSmartCond(cd,ctx));
  const state=combineConds(results,a.logic);
  if(state)return{state:true,coin:c,detail:results.map((r,j)=>SMART_TYPES[a.conds[j].type]+': '+(r==null?'داده نیست':r?'✅ برقرار':'❌ برقرار نیست')).join(' · ')}}
 const c=pool[0],ctx=smartCtx(c);
 const results=a.conds.map(cd=>evalSmartCond(cd,ctx));
 return{state:combineConds(results,a.logic),coin:c,
  detail:results.map((r,j)=>SMART_TYPES[a.conds[j].type]+' (الان: '+(smartCondValue(a.conds[j].type,ctx)!=null?fmt(smartCondValue(a.conds[j].type,ctx),2):'داده نیست')+') '+(r==null?'⚪':r?'✅':'❌')).join(' · ')}}
function testSmartAlert(i){
 const a=smartAlerts[i],r=evalSmartAlert(a);
 toast(r.state?'⚡ شرط‌ها همین حالا برقرارند!':'شرط‌ها هنوز برقرار نیستند');
 deliverAlarm({kind:'test',title:'⚡ تست آلارم هوشمند',coinId:r.coin?r.coin.id:null,
  body:smartAlertText(a)+'\nوضعیت الان: '+(r.state==null?'داده کافی نیست':r.state?'✅ همه شرط‌های لازم برقرار است':'❌ هنوز برقرار نیست')+'\n'+r.detail})}
function checkSmartAlerts(){
 if(!coins.length||!smartAlerts.length)return;
 let changed=false;
 smartAlerts.forEach(a=>{
  if(!a.enabled)return;
  const r=evalSmartAlert(a);
  if(r.state&&!a.lastState&&Date.now()-(a.lastFired||0)>10*60000){
   a.lastFired=Date.now();
   deliverAlarm({kind:'manual',symbol:r.coin?r.coin.symbol.toUpperCase():a.sym,
    coinId:r.coin?r.coin.id:null,price:r.coin?r.coin.current_price:null,
    title:'⚡ آلارم هوشمند: '+(r.coin?r.coin.name+' ('+r.coin.symbol.toUpperCase()+')':a.sym),
    body:'شرط‌های تو برقرار شد:\n'+smartAlertText(a)+'\n'+r.detail+
     (r.coin?'\nقیمت: '+money(r.coin.current_price)+(usdtToman?' ('+fmt(r.coin.current_price*usdtToman,0)+' تومان)':''):'')+
     '\nقبل از معامله چک‌لیست امنیت و حد ضرر را فراموش نکن.'})}
  if(r.state!=null&&r.state!==a.lastState){a.lastState=r.state;changed=true}});
 if(changed)saveSmartAlerts()}
const _checkAlertsV25=checkAlerts;
checkAlerts=function(){_checkAlertsV25();try{checkSmartAlerts()}catch(e){}
 try{checkWatchGroupAlarms()}catch(e){}try{checkAirdropReminders()}catch(e){}};

// ----- 🤖 شبیه‌ساز ربات DCA و گرید -----
let savedBots=lsJSON('savedBots',[]);
function botResultHtml(title,r,capital,extra){
 return '<div class="toolOut"><b>'+title+'</b><br>'+extra+
 '<div class="row"><span>ارزش نهایی</span><b>'+money(r.final)+(usdtToman?' ('+fmt(r.final*usdtToman,0)+' تومان)':'')+'</b></div>'+
 '<div class="row"><span>سود/ضرر شبیه‌سازی</span><b class="'+cls(r.pl)+'">'+money(r.pl)+' ('+pct(r.plPct)+')</b></div>'+
 '<div class="row"><span>بیشترین افت سرمایه در مسیر</span><b class="down">'+r.maxDD.toFixed(1)+'٪</b></div>'+
 '<div class="row"><span>مقایسه با خرید و نگهداری</span><b class="'+cls(r.buyHoldPct)+'">'+money(r.buyHold)+' ('+pct(r.buyHoldPct)+')</b></div>'+
 '<p class="small">شبیه‌سازی روی گذشته است و کارمزد/اسلیپیج واقعی کامل حساب نشده؛ سود آینده تضمینی نیست.</p></div>'}
async function botCloses(sym){
 const k=await getKlines(sym,'1d',365);return k}
async function runDcaBot(btn){
 const sym=$('botCoin').value,capital=parseFloat($('botCapital').value),step=parseInt($('dcaStep').value,10);
 if(!sym||!(capital>0))return toast('ارز و سرمایه مجازی را وارد کن');
 setBtnLoading(btn,true,'در حال شبیه‌سازی…');
 try{
  const k=await botCloses(sym),r=dcaSim(k.closes,capital,step);
  if(!r)throw new Error('bad');
  $('botOut').innerHTML=botResultHtml('📅 ربات DCA روی '+sym+' ('+k.closes.length+' روز، منبع '+k.src+')',r,capital,
   'خریدها: '+r.buys+' پله · میانگین قیمت خرید: '+money(r.avgEntry)+' · مقدار جمع‌شده: '+fmt(r.units,6)+' '+sym)+
   '<button class="btn" onclick="saveBot(\'DCA\',\''+sym+'\','+capital+',\''+step+' روزه\','+r.plPct.toFixed(2)+')">💾 ذخیره این ربات</button>';
 }catch(e){$('botOut').innerHTML='<p class="small">کندل روزانه این ارز دریافت نشد؛ اینترنت/VPN را بررسی کن. عدد ساختگی نمایش داده نمی‌شود.</p>'}
 setBtnLoading(btn,false)}
async function runGridBot(btn){
 const sym=$('botCoin').value,capital=parseFloat($('botCapital').value);
 const lowPct=parseFloat($('gridLowPct').value),highPct=parseFloat($('gridHighPct').value);
 const grids=parseInt($('gridCount').value,10);
 if(!sym||!(capital>0)||isNaN(lowPct)||isNaN(highPct)||!(grids>=2))return toast('همه ورودی‌های گرید را کامل کن');
 if(highPct<=lowPct)return toast('سقف بازه باید از کف بزرگ‌تر باشد');
 setBtnLoading(btn,true,'در حال شبیه‌سازی…');
 try{
  const k=await botCloses(sym),start=k.closes[0];
  const low=start*(1+lowPct/100),high=start*(1+highPct/100);
  const r=gridSim(k.closes,capital,low,high,grids);
  if(!r)throw new Error('bad');
  $('botOut').innerHTML=botResultHtml('🕸️ ربات گرید روی '+sym+' ('+k.closes.length+' روز، منبع '+k.src+')',r,capital,
   'بازه: '+money(low)+' تا '+money(high)+' · '+grids+' پله · معامله‌های انجام‌شده: '+r.trades+' · نقد باقی‌مانده: '+money(r.cash))+
   '<button class="btn" onclick="saveBot(\'گرید\',\''+sym+'\','+capital+',\''+grids+' پله\','+r.plPct.toFixed(2)+')">💾 ذخیره این ربات</button>';
 }catch(e){$('botOut').innerHTML='<p class="small">کندل روزانه این ارز دریافت نشد؛ اینترنت/VPN را بررسی کن. عدد ساختگی نمایش داده نمی‌شود.</p>'}
 setBtnLoading(btn,false)}
function saveBot(type,sym,capital,desc,plPct){
 savedBots.unshift({type,sym,capital,desc,plPct,t:Date.now()});
 savedBots=savedBots.slice(0,20);lsSet('savedBots',savedBots);renderSavedBots();
 toast('🤖 ربات ذخیره شد')}
function renderSavedBots(){
 const el=$('botSaved');if(!el)return;
 el.innerHTML=savedBots.length?savedBots.map((b,i)=>
  '<div class="alertItem"><span>🤖 '+b.type+' · '+b.sym+' · سرمایه '+fmt(b.capital,0)+' تتر · '+escHtml(b.desc)+
  ' · نتیجه شبیه‌سازی <b class="'+cls(b.plPct)+'">'+pct(b.plPct)+'</b> · '+new Date(b.t).toLocaleDateString('fa-IR')+'</span>'+
  '<button class="miniBtn" onclick="savedBots.splice('+i+',1);lsSet(\'savedBots\',savedBots);renderSavedBots()">حذف</button></div>').join('')
  :'<p class="small">هنوز رباتی ذخیره نکرده‌ای؛ اول شبیه‌سازی کن، بعد ذخیره‌اش کن.</p>'}

// ----- 👥 گروه‌بندی دیده‌بان -----
let watchGroups=lsJSON('watchGroups',null);
if(!watchGroups||!Array.isArray(watchGroups)||!watchGroups.length){
 watchGroups=[{name:'اصلی',syms:[...watchlist],alarm:false},
  {name:'میم‌کوین',syms:['DOGE','SHIB','PEPE'],alarm:false},
  {name:'هوش مصنوعی',syms:['TAO','NEAR','RENDER'],alarm:false}];
 lsSet('watchGroups',watchGroups)}
let wgAlarmState=lsJSON('wgAlarmState',{});
function saveWatchGroups(){lsSet('watchGroups',watchGroups)}
function addWatchGroup(){
 const name=($('wgName').value||'').trim();
 if(!name)return toast('نام گروه را بنویس');
 if(watchGroups.some(g=>g.name===name))return toast('گروهی با این نام هست');
 watchGroups.push({name,syms:[],alarm:false});saveWatchGroups();
 $('wgName').value='';renderWatchGroups();toast('👥 گروه «'+name+'» ساخته شد')}
function wgAddSym(gi){
 const inp=$('wgSym'+gi),sym=(inp.value||'').trim().toUpperCase();
 if(!sym)return toast('نماد ارز را بنویس');
 if(!watchGroups[gi].syms.includes(sym))watchGroups[gi].syms.push(sym);
 saveWatchGroups();renderWatchGroups()}
function wgMoveSym(gi,sym,targetName){
 const target=watchGroups.find(g=>g.name===targetName);if(!target)return;
 watchGroups[gi].syms=watchGroups[gi].syms.filter(x=>x!==sym);
 if(!target.syms.includes(sym))target.syms.push(sym);
 saveWatchGroups();renderWatchGroups();toast(sym+' به گروه «'+targetName+'» منتقل شد')}
function renderWatchGroups(){
 const el=$('wgList');if(!el)return;
 el.innerHTML=watchGroups.map((g,gi)=>{
  const list=g.syms.map(sym=>coins.find(c=>c.symbol.toUpperCase()===sym)).filter(Boolean);
  const avgChg=list.length?list.reduce((a,c)=>a+(c.price_change_percentage_24h_in_currency||0),0)/list.length:null;
  const avgSig=list.length?Math.round(list.reduce((a,c)=>a+score(c),0)/list.length):null;
  const others=watchGroups.filter((x,i)=>i!==gi).map(x=>x.name);
  return '<div class="card" style="margin:8px 0"><h4>👥 '+escHtml(g.name)+' ('+g.syms.length+' ارز)</h4>'+
  '<div class="row"><span>میانگین تغییر روزانه گروه</span><b class="'+cls(avgChg||0)+'">'+(avgChg!=null?pct(avgChg):'—')+'</b></div>'+
  '<div class="row"><span>میانگین امتیاز سیگنال گروه</span><b>'+(avgSig!=null?avgSig:'—')+'</b></div>'+
  '<div class="chkRow"><span>🔔 آلارم سیگنال قوی این گروه</span><input type="checkbox" '+(g.alarm?'checked':'')+
   ' onchange="watchGroups['+gi+'].alarm=this.checked;saveWatchGroups();toast(this.checked?\'🔔 آلارم گروه روشن شد\':\'🔇 آلارم گروه خاموش شد\')"></div>'+
  g.syms.map(sym=>{
   const c=coins.find(x=>x.symbol.toUpperCase()===sym);
   return '<div class="alertItem"><span>'+(c?'<b style="direction:ltr;display:inline-block">'+c.name+'</b> ('+sym+') · '+money(c.current_price)+' · <b class="'+cls(c.price_change_percentage_24h_in_currency)+'">'+pct(c.price_change_percentage_24h_in_currency)+'</b> · امتیاز '+score(c):sym+' — در فهرست ۲۵۰ ارز نیست')+'</span>'+
   '<span>'+(others.length?'<select onchange="if(this.value)wgMoveSym('+gi+',\''+sym+'\',this.value)"><option value="">انتقال به…</option>'+others.map(n=>'<option value="'+escHtml(n)+'">'+escHtml(n)+'</option>').join('')+'</select> ':'')+
   '<button class="miniBtn" onclick="watchGroups['+gi+'].syms=watchGroups['+gi+'].syms.filter(x=>x!==\''+sym+'\');saveWatchGroups();renderWatchGroups()">حذف</button></span></div>'}).join('')+
  '<div style="display:flex;gap:6px;margin-top:6px"><input id="wgSym'+gi+'" placeholder="نماد ارز، مثلاً SOL" style="flex:1;direction:ltr;text-align:left">'+
  '<button class="miniBtn" onclick="wgAddSym('+gi+')">➕ افزودن</button></div>'+
  '<div style="display:flex;gap:6px;margin-top:6px"><input id="wgRename'+gi+'" placeholder="نام جدید گروه" style="flex:1">'+
  '<button class="miniBtn" onclick="wgRename('+gi+')">✏️ تغییر نام</button>'+
  '<button class="miniBtn" onclick="if(confirm(\'گروه حذف شود؟\')){watchGroups.splice('+gi+',1);saveWatchGroups();renderWatchGroups()}">🗑️ حذف گروه</button></div></div>'}).join('')}
function wgRename(gi){
 const name=($('wgRename'+gi).value||'').trim();
 if(!name)return toast('نام جدید را بنویس');
 watchGroups[gi].name=name;saveWatchGroups();renderWatchGroups();toast('✏️ نام گروه عوض شد')}
function checkWatchGroupAlarms(){
 if(!coins.length)return;
 watchGroups.forEach(g=>{
  if(!g.alarm)return;
  g.syms.forEach(sym=>{
   const c=coins.find(x=>x.symbol.toUpperCase()===sym);if(!c)return;
   const s=score(c),key=g.name+'|'+sym;
   const state=s>=45?'buy':s<=-45?'sell':'';
   if(state&&wgAlarmState[key]!==state){
    deliverAlarm({kind:state,symbol:sym,coinId:c.id,price:c.current_price,
     title:(state==='buy'?'🟢 سیگنال خرید قوی در گروه «':'🔴 سیگنال فروش قوی در گروه «')+g.name+'»: '+c.name,
     body:c.name+' ('+sym+') امتیاز سیگنالش '+s+' شد.\nقیمت: '+money(c.current_price)+(usdtToman?' ('+fmt(c.current_price*usdtToman,0)+' تومان)':'')+' · روزانه '+pct(c.price_change_percentage_24h_in_currency)+'\nسیگنال قطعی نیست؛ حد ضرر را فراموش نکن.'})}
   if(wgAlarmState[key]!==state){wgAlarmState[key]=state;lsSet('wgAlarmState',wgAlarmState)}})})}

// ----- 🧮 مالیات و کارمزد -----
function applyTaxPreset(){
 const v=$('taxPreset').value;
 if(parseFloat(v)>0){$('taxFeeBuy').value=v;$('taxFeeSell').value=v}}
function runTaxCalc(){
 const o={buy:parseFloat($('taxBuy').value),sell:parseFloat($('taxSell').value),
  amt:parseFloat($('taxAmt').value),feeBuyPct:parseFloat($('taxFeeBuy').value)||0,
  feeSellPct:parseFloat($('taxFeeSell').value)||0,taxPct:parseFloat($('taxRate').value)||0};
 if(!(o.buy>0)||!(o.sell>0)||!(o.amt>0))return toast('قیمت خرید، فروش و مقدار را کامل وارد کن');
 const r=taxCalc(o);
 const toman=v=>usdtToman?' ('+fmt(v*usdtToman,0)+' تومان)':'';
 $('taxOut').innerHTML='<div class="toolOut">'+
 '<div class="row"><span>هزینه خرید</span><b>'+money(r.buyCost)+toman(r.buyCost)+'</b></div>'+
 '<div class="row"><span>مبلغ فروش</span><b>'+money(r.sellGross)+toman(r.sellGross)+'</b></div>'+
 '<div class="row"><span>کارمزد خرید + فروش</span><b>'+money(r.totalFees)+'</b></div>'+
 '<div class="row"><span>سود قبل از مالیات</span><b class="'+cls(r.profitBeforeTax)+'">'+money(r.profitBeforeTax)+'</b></div>'+
 '<div class="row"><span>مالیات برآوردی ('+o.taxPct+'٪ سود)</span><b>'+money(r.tax)+'</b></div>'+
 '<div class="row"><span>سود خالص نهایی</span><b class="'+cls(r.net)+'">'+money(r.net)+toman(r.net)+' ('+pct(r.netPct)+')</b></div>'+
 '<div class="row"><span>قیمت سر به سر فروش</span><b>'+money(r.breakEven)+'</b></div>'+
 '<p class="small">⚠️ برآورد آموزشی با نرخ‌های واردشده توسط خودت است؛ قانون قطعی مالیات کریپتو در ایران روشن نیست و این مشاوره مالیاتی نیست.</p>'+
 '<button class="btn" onclick="shareText(decodeURIComponent(\''+enc('🧮 محاسبه کارمزد و مالیات — برنامه کریپتوپالس\nخرید: '+money(o.buy)+' × '+o.amt+'\nفروش: '+money(o.sell)+'\nکارمزدها: '+money(r.totalFees)+'\nمالیات برآوردی: '+money(r.tax)+'\nسود خالص: '+money(r.net)+' ('+pct(r.netPct)+')\nبرآورد آموزشی است، مشاوره مالیاتی نیست.')+'\'))">↗ اشتراک نتیجه</button></div>'}

// ----- ⛏️ ماینینگ و استیکینگ -----
function runMiningCalc(){
 const btc=coins.find(c=>c.id==='bitcoin');
 const price=parseFloat($('minePrice').value)||(btc?btc.current_price:0);
 const o={hash:parseFloat($('mineHash').value),networkEH:parseFloat($('mineNet').value),
  reward:parseFloat($('mineReward').value),price,watt:parseFloat($('mineWatt').value)||0,
  elecPrice:parseFloat($('mineElec').value)||0,poolFeePct:parseFloat($('minePool').value)||0};
 const r=miningCalc(o);
 if(!r||!price)return toast('هش‌ریت، هش‌ریت شبکه و قیمت را کامل وارد کن');
 const toman=v=>usdtToman?' ('+fmt(v*usdtToman,0)+' تومان)':'';
 $('mineOut').innerHTML='<div class="toolOut">'+
 '<div class="row"><span>سهم تو از شبکه</span><b>'+(r.share*100).toExponential(2)+'٪</b></div>'+
 '<div class="row"><span>استخراج روزانه</span><b>'+r.coinPerDay.toFixed(8)+' BTC</b></div>'+
 '<div class="row"><span>درآمد روزانه</span><b>'+money(r.revenue)+toman(r.revenue)+'</b></div>'+
 '<div class="row"><span>هزینه برق روزانه ('+r.kwh.toFixed(1)+' kWh)</span><b>'+money(r.cost)+'</b></div>'+
 '<div class="row"><span>سود روزانه</span><b class="'+cls(r.profitDay)+'">'+money(r.profitDay)+toman(r.profitDay)+'</b></div>'+
 '<div class="row"><span>سود ماهانه تقریبی</span><b class="'+cls(r.profitMonth)+'">'+money(r.profitMonth)+toman(r.profitMonth)+'</b></div>'+
 '<div class="row"><span>حداکثر قیمت برق سر به سر</span><b>'+money(r.breakEvenElec)+' /kWh</b></div>'+
 '<p class="small">با قیمت بیت‌کوین '+money(price)+' حساب شده؛ سختی شبکه و قیمت مدام عوض می‌شود و هزینه دستگاه/تعمیر در آن نیست.</p></div>'}
function runStakeCalc(){
 const amt=parseFloat($('stakeAmt').value),apy=parseFloat($('stakeApy').value),days=parseInt($('stakeDays').value,10);
 if(!(amt>0)||isNaN(apy)||!(days>0))return toast('مبلغ، APY و مدت را کامل وارد کن');
 const r=stakeCalc(amt,apy,days);
 $('stakeOut').innerHTML='<div class="toolOut">'+
 '<div class="row"><span>سود تقریبی '+days+' روز</span><b class="up">'+money(r.reward)+(usdtToman?' ('+fmt(r.reward*usdtToman,0)+' تومان)':'')+'</b></div>'+
 '<div class="row"><span>مبلغ نهایی</span><b>'+money(r.total)+'</b></div>'+
 '<p class="small">با فرض ثابت ماندن APY و قیمت ارز؛ در واقعیت هر دو عوض می‌شوند.</p></div>'}
async function loadStakePools(btn){
 const el=$('stakePools');
 setBtnLoading(btn,true,'در حال دریافت…');
 try{
  if(!yieldPools)await loadYield(true);
  if(!yieldPools)throw new Error('no');
  const top=yieldPools.filter(p=>(p.tvlUsd||0)>=1e7&&!p.outlier&&(p.apy||0)>0&&(p.apy||0)<=60)
   .sort((a,b)=>b.apy-a.apy).slice(0,8);
  el.innerHTML=top.length?top.map(p=>'<div class="pool"><div class="t">'+escHtml(p.symbol||'')+' · '+escHtml(p.project||'')+'</div>'+
   '<div class="small">شبکه: '+escHtml(p.chain||'—')+' · APY: <b class="up">'+(p.apy).toFixed(2)+'٪</b> · نقدینگی: '+money(p.tvlUsd)+'</div></div>').join('')
   :'<p class="small">سود مناسبی با فیلتر امنیت پیدا نشد.</p>';
 }catch(e){el.innerHTML='<p class="small">داده سود دریافت نشد؛ اینترنت/VPN را بررسی کن.</p>'}
 setBtnLoading(btn,false)}

// ----- 🖼️ کف قیمت NFT -----
const NFT_COLLECTIONS=[['cryptopunks','CryptoPunks'],['bored-ape-yacht-club','Bored Ape Yacht Club'],
 ['mutant-ape-yacht-club','Mutant Ape Yacht Club'],['pudgy-penguins','Pudgy Penguins'],
 ['azuki','Azuki'],['milady-maker','Milady Maker'],['doodles-official','Doodles'],
 ['clonex','Clone X'],['moonbirds','Moonbirds'],['degods','DeGods']];
async function loadNftFloors(manual,btn){
 const el=$('nftOut');if(!el)return;
 const cache=lsJSON('nftCache',null);
 if(!manual&&cache&&Date.now()-cache.t<30*60000){renderNftFloors(cache.rows,cache.t);return}
 setBtnLoading(btn,true,'در حال دریافت…');
 el.innerHTML='<div class="loading">در حال دریافت کف قیمت کالکشن‌های معروف از CoinGecko…</div>';
 const rows=[];
 for(const[id,name]of NFT_COLLECTIONS){
  try{
   const d=await fj('https://api.coingecko.com/api/v3/nfts/'+id,12000);
   if(d&&d.floor_price)rows.push({id,name:d.name||name,
    floorNative:d.floor_price.native_currency,floorUsd:d.floor_price.usd,
    chg:d.floor_price_in_usd_24h_percentage_change,vol:d.volume_24h?d.volume_24h.usd:null,
    owners:d.number_of_unique_addresses,supply:d.total_supply,
    contract:d.contract_address,platform:d.asset_platform_id,
    img:d.image?d.image.small:null});
  }catch(e){}
 }
 setBtnLoading(btn,false);
 if(!rows.length){
  el.innerHTML=cache?'<p class="small">⚠️ بروزرسانی ناموفق بود؛ آخرین داده ذخیره‌شده نمایش داده می‌شود.</p>':'<p class="small">داده NFT دریافت نشد؛ اینترنت/VPN را بررسی کن. عدد ساختگی نمایش داده نمی‌شود.</p>';
  if(cache)renderNftFloors(cache.rows,cache.t,true);
  return}
 rows.sort((a,b)=>(b.floorUsd||0)-(a.floorUsd||0));
 lsSet('nftCache',{t:Date.now(),rows});
 renderNftFloors(rows,Date.now())}
function renderNftFloors(rows,t,append){
 const el=$('nftOut');if(!el)return;
 const html='<p class="small">منبع: CoinGecko · '+new Date(t).toLocaleString('fa-IR')+'</p>'+rows.map(r=>
  '<div class="pool"><div class="t">'+(r.img?'<img src="'+r.img+'" style="width:26px;height:26px;border-radius:6px;vertical-align:middle"> ':'')+
  '<b style="direction:ltr;display:inline-block">'+escHtml(r.name)+'</b></div>'+
  '<div class="small">کف قیمت: <b>'+fmt(r.floorNative,3)+' ETH</b> · <b>'+money(r.floorUsd)+'</b>'+
  (usdtToman&&r.floorUsd?' ('+fmt(r.floorUsd*usdtToman,0)+' تومان)':'')+
  (r.chg!=null?' · تغییر روزانه <b class="'+cls(r.chg)+'">'+pct(r.chg)+'</b>':'')+'<br>'+
  'حجم ۲۴ساعته: '+(r.vol!=null?money(r.vol):'—')+' · مالک‌ها: '+(r.owners!=null?fmt(r.owners,0):'—')+
  ' · کل عرضه: '+(r.supply!=null?fmt(r.supply,0):'—')+' · شبکه: '+escHtml(r.platform||'—')+'<br>'+
  (r.contract?'کانترکت: <span style="direction:ltr;display:inline-block">'+escHtml(r.contract)+'</span> '+copyBtns(r.contract)+'<br>':'')+
  tradeBtn('https://www.coingecko.com/en/nft/'+r.id,'دیدن در CoinGecko')+'</div></div>').join('');
 el.innerHTML=append?el.innerHTML+html:html}

// ----- 🛡️ بررسی لینک مشکوک -----
const EXTRA_OFFICIAL=['airdrops.io','coinmarketcap.com','galxe.com','app.galxe.com','layer3.xyz','zealy.io','arzdigital.com','mihanblockchain.com','opensea.io','blur.io','magiceden.io','api.telegram.org','telegram.org'];
function runLinkCheck(){
 const raw=($('linkInput').value||'').trim();
 const r=linkCheckPure(raw,OFFICIAL_DOMAINS.concat(EXTRA_OFFICIAL));
 $('linkOut').innerHTML='<div class="toolOut"><b>'+r.verdict+'</b>'+
 '<div class="row"><span>امتیاز امنیت لینک</span><b>'+r.score+' از ۱۰۰</b></div>'+
 '<div class="meter"><i style="width:'+r.score+'%;background:'+(r.score>=80?'#16c784':r.score>=50?'#f5b50a':'#ea3943')+'"></i></div>'+
 (r.host?'<div class="row"><span>دامنه مقصد</span><b style="direction:ltr">'+escHtml(r.host)+'</b></div>':'')+
 r.reasons.map(x=>'<div class="small">'+escHtml(x)+'</div>').join('')+
 '<p class="small">این بررسی بدون باز کردن لینک انجام شد. حتی اگر لینک رسمی بود، رمز و کد تأیید را فقط در سایت رسمی وارد کن و سید را هرگز هیچ‌جا نزن.</p></div>'}

// ----- 🎁 ایردراپ‌های معتبر -----
let airdropItems=[],adFilter='all',adLoaded=false;
let adSaved=lsJSON('adSaved',[]); // {link,title,remindAt,fired}
const AD_SOURCES=[
 ['Airdrops.io — راهنماهای ایردراپ','https://airdrops.io/latest-airdrops/'],
 ['CoinMarketCap — ایردراپ‌ها','https://coinmarketcap.com/airdrop/'],
 ['Galxe — کمپین‌های رسمی','https://app.galxe.com/'],
 ['Layer3 — تسک‌های رسمی','https://layer3.xyz/'],
 ['Zealy — کمپین‌های پروژه‌ها','https://zealy.io/'],
 ['ارزدیجیتال — جست‌وجوی ایردراپ','https://arzdigital.com/?s='+encodeURIComponent('ایردراپ')],
 ['میهن بلاکچین — جست‌وجوی ایردراپ','https://mihanblockchain.com/?s='+encodeURIComponent('ایردراپ')]];
function renderAdSources(){
 const el=$('adSources');if(!el)return;
 el.innerHTML=AD_SOURCES.map(([name,url])=>{
  const v=safeTradeUrl(url)||(EXTRA_OFFICIAL.some(d=>{try{const h=new URL(url).hostname;return h===d||h.endsWith('.'+d)}catch(e){return false}})
   ?{url,domain:new URL(url).hostname}:null);
  return '<div class="buyRow"><b>'+escHtml(name)+'</b><br>'+
   (v?'<button class="tradeBtn" onclick="openExternal(decodeURIComponent(\''+enc(v.url)+'\'))">🔗 باز کردن منبع رسمی</button> <span class="dom">'+escHtml(v.domain)+'</span>'
     :'<span class="small">⚠️ لینک تأیید نشده</span>')+'</div>'}).join('')}
function adStripHtml(s){
 const d=document.createElement('div');d.innerHTML=String(s||'');
 return (d.textContent||'').replace(/\s+/g,' ').trim()}
function adIsFree(it){
 return /free|no cost|zero cost|testnet|رایگان|بدون هزینه/i.test(it.title+' '+(it.desc||''))}
function adNetwork(it){
 const m=(it.title+' '+(it.desc||'')).match(/\b(Ethereum|Solana|Base|Arbitrum|Optimism|Polygon|BNB|Avalanche|Starknet|zkSync|Linea|Scroll|Ton|Tron|Sui|Aptos|Berachain|Monad)\b/i);
 return m?m[1]:null}
async function loadAirdrops(manual,btn){
 const el=$('adOut');if(!el)return;
 const lastAd=parseInt(localStorage.getItem('adLastUpdate')||'0',10);
 if(adLoaded&&!manual&&Date.now()-lastAd<6*3600000){renderAirdrops();return}
 setBtnLoading(btn,true,'در حال دریافت…');
 el.innerHTML='<div class="loading">در حال دریافت از Airdrops.io و سایت‌های ایرانی…</div>';
 const feeds=[['Airdrops.io','https://airdrops.io/feed/','guide'],
  ['ارزدیجیتال','https://arzdigital.com/feed/','news'],
  ['میهن بلاکچین','https://mihanblockchain.com/feed/','news']];
 const items=[];
 for(const[source,url,kind]of feeds){
  try{
   const d=await fj('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),15000);
   if(d&&d.items)d.items.forEach(it=>{
    const title=adStripHtml(it.title),desc=adStripHtml(it.description||it.content||'').slice(0,320);
    if(kind==='news'&&!/ایردراپ|airdrop/i.test(title+' '+desc))return;
    items.push({title,desc,link:it.link,source,kind,
     date:it.pubDate?new Date(it.pubDate.replace(' ','T')).getTime():null})});
  }catch(e){}
 }
 setBtnLoading(btn,false);
 if(!items.length){
  el.innerHTML='<p class="small">⚠️ فید ایردراپ دریافت نشد؛ اینترنت/VPN را بررسی کن. پایین همین صفحه لینک منابع رسمی هست تا مستقیم خودت ببینی؛ ایردراپ ساختگی نمایش داده نمی‌شود.</p>';
  return}
 const seen=new Set();
 airdropItems=items.filter(it=>{if(seen.has(it.link))return false;seen.add(it.link);return true})
  .sort((a,b)=>(b.date||0)-(a.date||0));
 adLoaded=true;try{localStorage.setItem('adLastUpdate',String(Date.now()))}catch(e){}renderAirdrops()}
function setAdFilter(f){adFilter=f;
 document.querySelectorAll('#adFilterSeg button').forEach(b=>b.classList.toggle('on',b.dataset.adf===f));
 renderAirdrops()}
function adSavedItem(link){return adSaved.find(x=>x.link===link)}
function toggleAdSave(idx){
 const it=airdropItems[idx];if(!it)return;
 if(adSavedItem(it.link))adSaved=adSaved.filter(x=>x.link!==it.link);
 else adSaved.push({link:it.link,title:it.title,remindAt:null,fired:false});
 lsSet('adSaved',adSaved);renderAirdrops();
 toast(adSavedItem(it.link)?'🔖 ایردراپ ذخیره شد':'از ذخیره‌ها حذف شد')}
function setAdReminder(idx){
 const it=airdropItems[idx];if(!it)return;
 const inp=$('adRemind'+idx);if(!inp||!inp.value)return toast('تاریخ یادآوری را انتخاب کن');
 let s=adSavedItem(it.link);
 if(!s){s={link:it.link,title:it.title,remindAt:null,fired:false};adSaved.push(s)}
 s.remindAt=new Date(inp.value).getTime();s.fired=false;
 lsSet('adSaved',adSaved);renderAirdrops();
 toast('⏰ یادآوری ایردراپ ثبت شد');
 if(window.Android&&Android.requestNotify)Android.requestNotify()}
function checkAirdropReminders(){
 let changed=false;
 adSaved.forEach(s=>{
  if(s.remindAt&&!s.fired&&Date.now()>=s.remindAt){s.fired=true;changed=true;
   deliverAlarm({kind:'manual',title:'🎁 یادآوری ایردراپ',coinId:null,
    body:'وقت بررسی این ایردراپ ذخیره‌شده است:\n'+s.title+'\nفقط از لینک رسمی داخل برنامه وارد شو؛ سید نده و برای گرفتن پاداش پول نده.'})}});
 if(changed)lsSet('adSaved',adSaved)}
function adTutorial(it){
 const net=adNetwork(it);
 return '<details class="pdDet"><summary>📚 آموزش قدم‌به‌قدم شرکت</summary><div class="small">'+
 '۱) اول راهنمای کامل را در منبع رسمی پایین همین کارت باز کن و شرایط و مهلت را از خود منبع بخوان.<br>'+
 '۲) یک کیف پول جدا (burner) بساز'+(net?' و شبکه '+net+' را به آن اضافه کن':'')+'؛ کیف پول اصلی و دارایی زیاد را وصل نکن.<br>'+
 '۳) فقط از لینک رسمی پروژه که در راهنمای منبع آمده وارد شو و دامنه را با سایت رسمی پروژه مقایسه کن.<br>'+
 '۴) تسک‌ها را انجام بده: معمولاً دنبال کردن توییتر/دیسکورد پروژه، تست شبکه آزمایشی یا چند تراکنش کوچک'+(adIsFree(it)?' (این مورد رایگان/کم‌هزینه به نظر می‌رسد)':' (ممکن است کارمزد تراکنش لازم باشد؛ اول هزینه را بسنج)')+'.<br>'+
 '۵) سید/کلید خصوصی را هرگز وارد نکن و برای «گرفتن» پاداش پول نده؛ ایردراپ معتبر این‌ها را نمی‌خواهد.<br>'+
 '۶) بعد از انجام تسک، این کارت را ذخیره کن و برای مهلت اعلامی منبع، یادآوری بگذار.</div></details>'}
function renderAirdrops(){
 renderAdSources();
 const upd=$('adUpdated');
 if(upd){const lt=parseInt(localStorage.getItem('adLastUpdate')||'0',10);
  upd.textContent='آخرین بروزرسانی: '+(lt?new Date(lt).toLocaleString('fa-IR'):'هنوز دریافت نشده')}
 document.querySelectorAll('#adFilterSeg button').forEach(b=>b.classList.toggle('on',b.dataset.adf===adFilter));
 const el=$('adOut');if(!el)return;
 if(!airdropItems.length)return;
 const q=(($('adSearch')||{}).value||'').trim().toLowerCase();
 let list=airdropItems.map((it,i)=>({...it,idx:i}));
 if(adFilter==='free')list=list.filter(adIsFree);
 if(adFilter==='new')list=list.slice(0,10);
 if(adFilter==='saved')list=list.filter(it=>adSavedItem(it.link));
 if(q)list=list.filter(it=>(it.title+' '+it.desc+' '+(adNetwork(it)||'')).toLowerCase().includes(q));
 el.innerHTML=list.length?list.map(it=>{
  const saved=adSavedItem(it.link),net=adNetwork(it);
  const v=safeTradeUrl(it.link)||(EXTRA_OFFICIAL.some(d=>{try{const h=new URL(it.link).hostname;return h===d||h.endsWith('.'+d)}catch(e){return false}})
   ?{url:it.link,domain:new URL(it.link).hostname}:null);
  return '<div class="pool"><div class="t"><b style="direction:ltr;display:inline-block;text-align:right">'+escHtml(it.title)+'</b></div>'+
  '<div class="small">منبع: <b>'+escHtml(it.source)+'</b>'+(it.date?' · '+new Date(it.date).toLocaleDateString('fa-IR'):'')+
  (net?' · شبکه: '+net:'')+' · '+(adIsFree(it)?'🆓 رایگان/کم‌هزینه':'💸 ممکن است هزینه تراکنش داشته باشد')+'<br>'+
  'اعتبار: '+(it.kind==='guide'?'🟡 منبع معتبر ایردراپ — قبل از شرکت، در سایت رسمی پروژه هم تأیید کن':'🟡 خبر سایت ایرانی — نیاز به بررسی در منبع رسمی پروژه')+'<br>'+
  'مهلت و پاداش: در فید منبع ذکر نشده؛ داخل راهنمای منبع بخوان.<br>'+
  (it.desc?'<span style="direction:ltr;display:block;text-align:left">'+escHtml(it.desc.slice(0,220))+'…</span>':'')+
  '</div>'+adTutorial(it)+
  '<div style="margin-top:6px">'+(v?'<button class="tradeBtn" onclick="openExternal(decodeURIComponent(\''+enc(v.url)+'\'))">🔗 راهنمای کامل در '+escHtml(it.source)+'</button> <span class="dom">'+escHtml(v.domain)+'</span>'
   :'<span class="small">⚠️ لینک تأیید نشده — قابل کلیک نیست</span>')+'</div>'+
  '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center">'+
  '<button class="miniBtn" onclick="toggleAdSave('+it.idx+')">'+(saved?'🔖 ذخیره شده':'🔖 ذخیره کن')+'</button>'+
  '<input type="datetime-local" id="adRemind'+it.idx+'" style="flex:1;min-width:170px">'+
  '<button class="miniBtn" onclick="setAdReminder('+it.idx+')">⏰ یادآوری قبل از پایان</button></div>'+
  (saved&&saved.remindAt?'<p class="small">⏰ یادآوری: '+new Date(saved.remindAt).toLocaleString('fa-IR')+'</p>':'')+
  '</div>'}).join('')
  :'<p class="small">موردی با این فیلتر پیدا نشد.</p>'}

// ----- اتصال بخش‌های نسخه ۲٫۵ -----
const _gotoTabV25=gotoTab;
gotoTab=function(name){
 _gotoTabV25(name);
 if(name==='chat')renderRiskBox();
 if(name==='bots'){coinOptions('botCoin',120);renderSavedBots()}
 if(name==='watchgroups')renderWatchGroups();
 if(name==='settings'){renderRiskBox();refreshTelegramUI()}
 if(name==='alerts')renderSmartAlerts();
 if(name==='nft')loadNftFloors(false,null);
 if(name==='airdrops'){renderAdSources();loadAirdrops(false,null)}};
BACKUP_KEYS.push('smartAlerts','savedBots','watchGroups','adSaved','riskProfile');
renderSmartAlerts();renderRiskBox();refreshTelegramUI();renderAdSources();


// ===== بررسی خودکار آپدیت داخل برنامه =====
const APP_VERSION_NAME='9.4',APP_VERSION_CODE=85;
const DEFAULT_UPDATE_MANIFEST_URL='https://raw.githubusercontent.com/saeidlord/cryptopulse/main/update.json';
const OLD_UPDATE_MANIFEST_URL='https://raw.githubusercontent.com/saeidlord/signal-app/main/update.json';
let pendingUpdate=null;
function updateManifestUrl(){try{const v=localStorage.getItem('updateManifestUrl');if(!v||v===OLD_UPDATE_MANIFEST_URL)return DEFAULT_UPDATE_MANIFEST_URL;return v}catch(e){return DEFAULT_UPDATE_MANIFEST_URL}}
function updateAutoOn(){try{return localStorage.getItem('updateAuto')!=='0'}catch(e){return true}}
function setUpdateAuto(on){try{localStorage.setItem('updateAuto',on?'1':'0')}catch(e){}toast(on?'🔔 بررسی خودکار آپدیت روشن شد':'🔇 بررسی خودکار آپدیت خاموش شد')}
function lastUpdateManifest(){try{return parseUpdateManifest(JSON.parse(localStorage.getItem('updateLastManifest')||'null'))}catch(e){return null}}
function faDateTime(ts){return ts?new Date(ts).toLocaleString('fa-IR'):'—'}
function refreshUpdateUI(){
 const t=$('updAutoToggle');if(t)t.checked=updateAutoOn();
 const u=$('updManifestUrl');if(u&&document.activeElement!==u)u.value=updateManifestUrl();
 const cur=$('updCurrent');if(cur)cur.textContent=APP_VERSION_NAME.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])+' ('+APP_VERSION_CODE+')';
 const m=lastUpdateManifest();
 const pp=$('playProtectSha');if(pp&&m&&m.sha256)pp.textContent=m.sha256;
 const lat=$('updLatest');
 if(lat)lat.textContent=m?(m.versionName+(m.publishedAt?' · '+m.publishedAt:'')):'هنوز بررسی نشده';
 const lc=$('updLastCheck');
 if(lc){const ts=parseInt(localStorage.getItem('updateLastCheck')||'0',10);lc.textContent=ts?faDateTime(ts):'—'}
 const dl=$('updDownloadBtn'),nt=$('updNotes');
 if(m&&(m.apkUrlB64||m.apkUrl)){
  pendingUpdate=m;
  if(dl){let dom='';try{dom=new URL(m.apkUrlB64||m.apkUrl).hostname}catch(e){}
   dl.style.display=(m.apkUrlB64||m.apkUrl)?'':'none';
   dl.textContent=(isUpdateAvailable(m)?'⬇️ دانلود و نصب آپدیت نسخه ':'⬇️ دانلود و نصب مجدد آخرین نسخه ')+m.versionName+(dom?' از '+dom:'')}
  if(nt)nt.textContent=manifestNotesText(m)?('📝 تغییرات نسخه '+m.versionName+':\n'+manifestNotesText(m)):'';
 }else{
  if(dl)dl.style.display='none';
  if(nt)nt.textContent='';
 }}
function saveUpdateManifestUrl(){const v=($('updManifestUrl').value||'').trim();
 let ok=false;try{const u=new URL(v);ok=u.protocol==='https:'}catch(e){}
 if(!ok)return toast('⚠️ آدرس آپدیت باید لینک https معتبر باشد');
 try{localStorage.setItem('updateManifestUrl',v)}catch(e){}
 toast('💾 آدرس آپدیت ذخیره شد');checkForUpdate(true,null)}
function resetUpdateManifestUrl(){try{localStorage.removeItem('updateManifestUrl')}catch(e){}refreshUpdateUI();toast('↩️ آدرس پیش‌فرض آپدیت برگشت')}
function parseUpdateManifest(j){
 if(!j||typeof j!=='object')return null;
 const code=parseInt(j.versionCode,10);
 if(!isFinite(code)||code<=0)return null;
 let apk='';try{const u=new URL(String(j.apkUrl||''));if(u.protocol==='https:')apk=u.href}catch(e){}
 let apkB64='';try{const u=new URL(String(j.apkUrlB64||''));if(u.protocol==='https:')apkB64=u.href}catch(e){}
 const sha=/^[0-9a-f]{64}$/i.test(String(j.sha256||''))?String(j.sha256).toLowerCase():'';
 const size=parseInt(j.sizeBytes||j.apkSize||j.size,10);
 return{versionName:String(j.versionName||code),versionCode:code,apkUrl:apk,apkUrlB64:apkB64,sha256:String(j.sha256||''),
  sha256:sha,sizeBytes:isFinite(size)&&size>0?size:0,
  notesFa:String(j.notesFa||''),addedFa:Array.isArray(j.addedFa)?j.addedFa.map(String):[],fixedFa:Array.isArray(j.fixedFa)?j.fixedFa.map(String):[],publishedAt:String(j.publishedAt||'')};}
function isUpdateAvailable(m,cur){return !!m&&m.versionCode>(cur||APP_VERSION_CODE)}
function showUpdateBanner(m){
 pendingUpdate=m;const b=$('updateBanner');if(!b)return;
 let dom='';try{dom=new URL(m.apkUrlB64||m.apkUrl).hostname}catch(e){}
 $('updTitle').textContent='⬆️ آپدیت جدید در دسترس است: نسخه '+m.versionName;
 $('updBody').textContent='نسخه فعلی تو: '+APP_VERSION_NAME+' · نسخه جدید: '+m.versionName+(m.publishedAt?'\nتاریخ انتشار: '+m.publishedAt:'')
  +(manifestNotesText(m)?'\nتغییرات:\n'+manifestNotesText(m):'')
  +'\n⚠️ فقط از همین لینک رسمی دانلود کن؛ دامنه دانلود: '+(dom||'نامشخص')
  +'\nبرنامه قبلی را حذف نکن؛ آپدیت روی همان نصب می‌شود و داده‌هایت می‌ماند.';
 b.style.display='block';}
function hideUpdateBanner(){const b=$('updateBanner');if(b)b.style.display='none'}
function snoozeUpdate(){try{localStorage.setItem('updateSnoozeUntil',String(Date.now()+86400000))}catch(e){}hideUpdateBanner();toast('⏰ یادآوری آپدیت تا ۲۴ ساعت دیگر عقب افتاد')}
function resetUpdateSnooze(){try{localStorage.removeItem('updateSnoozeUntil')}catch(e){}
 toast('⏰ تعویق یادآوری آپدیت لغو شد؛ اگر آپدیت جدیدی باشد همین حالا نشان داده می‌شود');
 const m=lastUpdateManifest();if(m&&isUpdateAvailable(m))showUpdateBanner(m);else checkForUpdate(true,null)}
let updateDownloading=false;
window.onUpdateProgress=function(pct,msg){
 const dl=$('updDownloadBtn');if(dl)setBtnLoading(dl,true,'⬇️ در حال دانلود آپدیت… '+pct+'٪');
 const st=$('updStatus');if(st)st.textContent=msg||('⬇️ در حال دانلود آپدیت… '+pct+'٪');};
window.onUpdateDownloadResult=function(status,msg){
 updateDownloading=false;
 const dl=$('updDownloadBtn');if(dl)setBtnLoading(dl,false);
 const st=$('updStatus');if(st&&msg)st.textContent=msg;
 if(msg)toast(msg);
};
async function downloadUpdate(){
 let m=pendingUpdate||lastUpdateManifest();
 if(!m){toast('🔄 اول آخرین نسخه را بررسی می‌کنم…');await checkForUpdate(true,null);m=pendingUpdate||lastUpdateManifest()}
 if(!m||(!m.apkUrlB64&&!m.apkUrl))return toast('⚠️ لینک دانلود آپدیت معتبر نیست؛ اول «بررسی بروزرسانی» را بزن');
 let dom='';try{dom=new URL(m.apkUrlB64||m.apkUrl).hostname}catch(e){}
 if(!dom)return toast('⚠️ دامنه دانلود آپدیت معتبر نیست');
 pendingUpdate=m;hideUpdateBanner();
 if(m.apkUrlB64&&window.Android&&Android.downloadUpdateApk){
  if(updateDownloading)return toast('⏳ دانلود آپدیت در حال انجام است…');
  updateDownloading=true;
  const dl=$('updDownloadBtn');if(dl)setBtnLoading(dl,true,'در حال دانلود آپدیت از '+dom+'…');
  const st=$('updStatus');if(st)st.textContent='⬇️ در حال دانلود آپدیت نسخه '+m.versionName+' از دامنه رسمی '+dom+' و بررسی صحت فایل…';
  toast('⬇️ دانلود آپدیت نسخه '+m.versionName+' از دامنه رسمی '+dom);
  try{const fb=m.apkUrlB64.replace('https://raw.githubusercontent.com/saeidlord/cryptopulse/main/','https://cdn.jsdelivr.net/gh/saeidlord/cryptopulse@main/');
  if(Android.downloadUpdateApk2)Android.downloadUpdateApk2(m.apkUrlB64,fb,m.sha256||'',m.sizeBytes||0);
  else Android.downloadUpdateApk(m.apkUrlB64,m.sha256||'',m.sizeBytes||0)}
  catch(e){updateDownloading=false;if(dl)setBtnLoading(dl,false);toast('⚠️ دانلود داخل برنامه ممکن نشد؛ مرورگر باز می‌شود');if(m.apkUrl)openExternal(m.apkUrl)}
  return;
 }
 toast('⬇️ دانلود آپدیت نسخه '+m.versionName+' از دامنه رسمی '+dom);
 openExternal(m.apkUrl)}
async function checkForUpdate(manual,btn){
 const st=$('updStatus');
 if(!manual&&!updateAutoOn())return;
 const checkBtn=btn||$('updCheckBtn');
 if(checkBtn)setBtnLoading(checkBtn,true,'در حال بررسی بروزرسانی…');
 if(st&&manual)st.textContent='🔄 در حال بررسی آخرین نسخه از سرور آپدیت…';
 try{
  const bust='?t='+Date.now();
  const urls=[updateManifestUrl()+bust,
   'https://cdn.jsdelivr.net/gh/saeidlord/cryptopulse@main/update.json'+bust];
  let mf=null,lastErr=null;
  for(const u of urls){
   try{mf=parseUpdateManifest(await fjRetry(u,15000,2));if(mf)break;
    lastErr=new Error('مانیفست نامعتبر');lastErr.badManifest=true}
   catch(e){lastErr=e;if(e&&/^\d{3}$/.test(e.message)){e.httpStatus=parseInt(e.message,10)}}}
  if(!mf)throw lastErr||new Error('مانیفست نامعتبر');
  if(!mf){const e=new Error('مانیفست نامعتبر');e.badManifest=true;throw e}
  try{localStorage.setItem('updateLastCheck',String(Date.now()));
      localStorage.setItem('updateLastManifest',JSON.stringify(mf))}catch(e){}
  refreshUpdateUI();
  if(isUpdateAvailable(mf)){
   if(st)st.textContent='⬆️ آپدیت جدید هست: نسخه '+mf.versionName+' (نسخه فعلی تو '+APP_VERSION_NAME+'). برای نصب، دکمه «دانلود و نصب آپدیت» را بزن؛ برنامه قبلی را حذف نکن.';
   if(manual)toast('⬆️ آپدیت جدید نسخه '+mf.versionName+' در دسترس است');
   const snoozed=parseInt(localStorage.getItem('updateSnoozeUntil')||'0',10)>Date.now();
   if(manual||!snoozed){
    showUpdateBanner(mf);
    const lastNotified=parseInt(localStorage.getItem('updateNotifiedCode')||'0',10);
    if(manual||lastNotified<mf.versionCode){
     try{localStorage.setItem('updateNotifiedCode',String(mf.versionCode))}catch(e){}
     deliverAlarm({kind:'econ',title:'⬆️ آپدیت جدید کریپتوپالس در دسترس است',
      body:'نسخه '+mf.versionName+' آماده است؛ نسخه فعلی تو '+APP_VERSION_NAME+' است.'+(manifestNotesText(mf)?'\n'+manifestNotesText(mf):'')+'\nبرای دانلود روی بنر آپدیت بزن. برنامه قبلی را حذف نکن.',coinId:null});
    }
   }
  }else{
   if(st)st.textContent='✅ به‌روز هستی؛ نسخه فعلی '+APP_VERSION_NAME+' آخرین نسخه منتشرشده است. آخرین بررسی: '+new Date().toLocaleString('fa-IR');
   if(manual)toast('✅ به‌روز هستی؛ آخرین نسخه را داری');
  }
 }catch(e){
  let reason;
  if(e&&e.httpStatus===404)reason='سرور آپدیت هنوز در دسترس نیست؛ فایل آپدیت روی سرور منتشر نشده است (خطای ۴۰۴). این یعنی فعلاً نسخه‌ای از این راه قابل دانلود نیست، نه اینکه برنامه‌ات خراب باشد.';
  else if(e&&e.httpStatus)reason='سرور آپدیت پاسخ خطا داد (HTTP '+e.httpStatus+')؛ کمی بعد دوباره امتحان کن.';
  else if(e&&e.badManifest)reason='فایل آپدیت روی سرور معتبر نیست؛ آدرس آپدیت در تنظیم پیشرفته را چک کن.';
  else reason='به سرور آپدیت وصل نشد؛ اینترنت یا VPN را بررسی کن و دوباره بزن.';
  const lastTs=parseInt(localStorage.getItem('updateLastCheck')||'0',10);
  if(st)st.textContent='⚠️ بررسی بروزرسانی ناموفق بود: '+reason+' آخرین بررسی موفق: '+(lastTs?faDateTime(lastTs):'هنوز بررسی موفقی انجام نشده')+'. نسخه فعلی تو '+APP_VERSION_NAME+' است.';
  refreshUpdateUI();
  if(manual)toast('⚠️ بررسی بروزرسانی ناموفق بود');
 }finally{if(checkBtn)setBtnLoading(checkBtn,false)}}

// ===== تغییرات نسخه‌ها (Changelog) =====
const CHANGELOG=[
  {versionName:'9.4',versionCode:85,date:'2026-12-30',added:[],fixed:['خطای داخلی پورتفوی هنگام شروع برنامه رفع شد؛ تنظیمات دسته‌بندی آیکونی است.']},
  {versionName:'9.3',versionCode:84,date:'2026-12-30',added:[],fixed:['دسته‌بندی تنظیمات مستقل شد تا حتی با خطای داخلی برنامه هم هر قسمت داخل آیکون خودش باشد.']},
  {versionName:'9.2',versionCode:83,date:'2026-12-30',added:[],fixed:['تنظیمات دسته‌بندی آیکونی و قطع کش قدیمی؛ شماره نسخه بالای تنظیمات دیده می‌شود.']},
  {versionName:'9.1',versionCode:82,date:'2026-12-30',added:[],fixed:['کش قدیمی صفحه برنامه قطع شد تا بعد از هر آپدیت، نسخه جدید حتماً دیده شود؛ تنظیمات دسته‌بندی آیکونی است.']},
  {versionName:'9.0',versionCode:81,date:'2026-12-30',added:[],fixed:['دکمه بروزرسانی اسکنر سرور درست شد: فقط اسکنر را فوری بروزرسانی می‌کند و ساعت آخرین بروزرسانی را نشان می‌دهد.']},
  {versionName:'8.9',versionCode:80,date:'2026-12-30',added:[],fixed:['توضیحات ریز حذف شد؛ تنظیمات با آیکون دسته‌ها مرتب شد و هر قسمت داخل آیکون خودش است.']},
  {versionName:'8.8',versionCode:79,date:'2026-12-30',added:[],fixed:['توضیحات ریز حذف و تنظیمات مرتب و خلوت شد.']},
  {versionName:'8.7',versionCode:78,date:'2026-12-30',added:[],fixed:['آیکون تنظیمات اصلاح شد و مستقیم صفحه تنظیمات را باز می‌کند.']},
  {versionName:'8.6',versionCode:77,date:'2026-12-30',added:['نتیجه سیگنال‌ها و نرخ برد، خلاصه صبحگاهی/شبانه، نهنگ، فیوچرز، خبر، ایردراپ و دلیل اطمینان.'],fixed:[]},
  {versionName:'8.5',versionCode:76,date:'2026-12-30',added:['پیام تلگرام با عکس گرافیکی کوچک چسبیده به همان پیام و کانترکت شبکه‌های مختلف.'],fixed:[]},
  {versionName:'8.4',versionCode:75,date:'2026-12-30',added:['بخش‌های سروری بازار، فیوچرز، نهنگ، خبر، ایردراپ و طلا/نقره؛ فیلتر اطمینان سیگنال و پامپ.'],fixed:[]},
  {versionName:'8.3',versionCode:74,date:'2026-12-30',added:['انتخاب تعداد نتایج اسکنر پامپ: ۵، ۱۰، ۲۰، ۳۰ یا ۵۰ ارز.'],fixed:[]},
  {versionName:'8.2',versionCode:73,date:'2026-12-30',added:['اسکنر پامپ سرور در تب پامپ/دامپ.'],fixed:['خطای دکمه بروزرسانی رفع شد؛ قطع یک منبع دیگر کل بروزرسانی را ناموفق نشان نمی‌دهد.']},
 {versionName:'8.1',versionCode:72,date:'2026-12-30',added:['سیگنال و خلاصه سرور برای همان ۱۴ ارز.'],fixed:[]},
 {versionName:'8.0',versionCode:71,date:'2026-12-30',added:['سرور کریپتوپالس: ۱۴ ارز، همگام‌سازی آلارم‌ها و آلارم‌های ازدست‌رفته.'],fixed:[]},
 {versionName:'7.9',versionCode:70,date:'2026-12-30',added:['اتصال به سرور کریپتوپالس و نمایش وضعیت آن در تنظیمات ← داده‌ها؛ در صورت قطع سرور، آخرین داده ذخیره‌شده با زمانش نمایش داده می‌شود.'],fixed:[]},
 {versionName:'7.8',versionCode:69,date:'2026-12-29',added:[],fixed:['باگ وارونگی حد ضرر و هدف‌های سیگنال فروش (SHORT) رفع شد: قبلاً جهت معامله از متن توضیحات حدس زده می‌شد و واژه «فروش» در هشدارهای داخل متن یک سیگنال خرید، آن را فروش برچسب می‌زد و SL زیر ورود و TPها بالای ورود دیده می‌شدند. حالا جهت فقط از نوع آلارم گرفته می‌شود و قبل از ارسال، سطوح اعتبارسنجی می‌شوند: در خرید SL زیر ورود و TP1 تا TP3 بالای ورود، در فروش TP1 تا TP3 زیر ورود و SL بالای ورود؛ سطح وارونه خودکار اصلاح و درصدها با علامت درست فرستاده می‌شود. در برنامه، پس‌زمینه و ربات تلگرام اعمال شد.']},
 {versionName:'7.7',versionCode:68,date:'2026-12-29',added:[],fixed:['باگ ارسال هم‌زمان LONG و SHORT یک ارز به تلگرام رفع شد: برای هر ارز فقط قوی‌ترین جهت (بر اساس امتیاز اجماع/اطمینان) ارسال می‌شود؛ جهت مخالف در بازه ضد اسپم سرکوب می‌شود و فقط وقتی برمی‌گردد که چرخش جهت قاطع باشد (قدرت آن دست‌کم ۱۵ واحد بیشتر). اگر سیگنال‌ها نزدیک و متناقض باشند، هیچ جهت متناقضی فرستاده نمی‌شود (صبر کن). صف تلگرام هم بر اساس ارز+جهت تکراری‌زدایی می‌شود و آلارم تست فقط یک جهت نمونه می‌فرستد، نه خرید و فروش با هم. همین قانون در پس‌زمینه و ربات تلگرام (/signal در حالت خنثی/متناقض «صبر کن» می‌گوید) اعمال شد.']},
 {versionName:'7.6',versionCode:67,date:'2026-12-29',added:['قالب پیام سیگنال تلگرام مثل نمونه حرفه‌ای شد: «سیگنال معاملاتی نام ارز (SYMBOL/USDT)» با تایم‌فریم، نوع معامله خرید (BUY / LONG) یا فروش (SELL / SHORT)، محدوده ورود (ENTRY)، حد ضرر (STOP LOSS)، اهداف قیمتی (TAKE PROFIT) با TP1 | TP2 | TP3 افقی، سناریوی معامله، ابطال سناریو و مدیریت سرمایه؛ آیکون ارز، قیمت و تغییر ۲۴ ساعته و کانترکت اصلی کوچک در انتها ماند. در برنامه، پس‌زمینه و ربات تلگرام در /signal اعمال شد.'],fixed:[]},
  {versionName:'7.5',versionCode:66,date:'2026-12-29',added:['TP1 تا TP3 در پیام تلگرام به‌صورت افقی و در یک خط نمایش داده می‌شود: TP1 | TP2 | TP3 با قیمت و درصد؛ ورود و حد ضرر (SL) در خط‌های جدا و تمیز ماندند. ربات تلگرام در /signal هم همین قالب افقی را می‌فرستد.'],fixed:[]},
 {versionName:'7.4',versionCode:65,date:'2026-12-29',added:['دکمه «🚨 ارسال آلارم تست سیگنال به تلگرام» با ورود، حد ضرر (SL) و TP1/TP2/TP3 برای خرید/لانگ و فروش/شورت، برای تست مسیر واقعی آلارم بدون انتظار برای سیگنال بازار.','تشخیص کامل تلگرام در تنظیمات: وضعیت کلید ارسال، ذخیره توکن و Chat ID، همگام‌سازی پس‌زمینه، صف پیام‌ها، آخرین تلاش و دلیل دقیق خطا یا ارسال‌نشدن آلارم.','صف ماندگار پیام تلگرام در برنامه و پس‌زمینه با تلاش دوباره خودکار؛ پیام ناموفق گم نمی‌شود و دکمه تلاش دستی هم هست.'],fixed:['ارسال نشدن داده به ربات تلگرام درست شد: تنظیمات ربات حالا مستقیم و جدا با بخش پس‌زمینه همگام می‌شود و هنگام باز شدن برنامه و ذخیره تنظیمات دوباره تأیید می‌شود.','ارسال پس‌زمینه دیگر در نخ جدا و بی‌صدا رها نمی‌شود؛ داخل همان بررسی آلارم انجام می‌شود تا با بستن برنامه یا کشته شدن فرایند، پیام وسط راه نماند.','اگر قالب HTML پیام توسط تلگرام رد شود، همان پیام خودکار بدون قالب ارسال می‌شود و خطای شبکه هم با صف و تلاش دوباره جبران می‌شود؛ دیگر خطا بی‌صدا بلعیده نمی‌شود.']},
 {versionName:'7.3',versionCode:64,date:'2026-12-29',added:['گزینه «⚡ اولویت سرعت تلگرام» در تنظیمات ربات تلگرام: حالت کم‌مصرف دیگر فاصله بررسی را زیاد نمی‌کند.','فاصله بررسی پس‌زمینه ۱ و ۳ دقیقه هم اضافه شد (با هشدار مصرف باتری) و تشخیص آخرین ارسال تلگرام و تأخیر آن در تنظیمات دیده می‌شود.'],fixed:['تأخیر پیام‌های تلگرام کمتر شد: متن آلارم فوری و اول ارسال می‌شود، کانترکت و آیکون ارز از کش خوانده می‌شوند و دیگر دریافت ترتیبی کانترکت/عکس/قیمت قبل از ارسال، پیام را نگه نمی‌دارد؛ صف ارسال با زمان ثبت و تلاش مجدد سریع شبکه هم اضافه شد.']},
 {versionName:'7.2',versionCode:63,date:'2026-12-29',added:['پیام تلگرام خلوت و حرفه‌ای شد: قالب پیش‌فرض «خلاصه» فقط آیکون ارز، عنوان، قیمت دلار و تومان، تغییر ۲۴ ساعته، قدرت سیگنال، ورود/حد ضرر/هدف در سیگنال، یک کانترکت اصلی و ساعت تهران را نشان می‌دهد؛ ارزش بازار، حجم و توضیح‌های اضافی حذف شدند.','در پیام سیگنال تلگرام حد ضرر (SL) و TP1/TP2/TP3 با درصد فاصله از ورود برای خرید/لانگ و فروش/شورت آمد.','گزینه «📨 پیام تلگرام: خلاصه/کامل» در تنظیمات ← اعلان و آلارم ← ربات تلگرام اضافه شد؛ ربات تلگرام هم با /detail summary یا /detail full قالب هر چت را عوض می‌کند.'],fixed:[]},
 {versionName:'7.1',versionCode:62,date:'2026-12-29',added:['آیکون ارز به پیام‌های تلگرام اضافه شد: آلارم‌ها و پیام تست با عکس آیکون ارز (CoinGecko) و توضیح زیر آن ارسال می‌شوند و اگر عکس در دسترس نباشد، پیام متنی می‌آید.','اعداد و قیمت‌های تلگرام شیک‌تر شدند: اعداد فارسی با جداکننده هزارگان، قیمت دلار و تومان، فلش سبز/قرمز تغییر ۲۴ ساعته، ارزش بازار و حجم به صورت خلاصه، نوار قدرت سیگنال و ساعت تهران.','ربات تلگرام هم در /price و /signal و /alerts و هشدار قیمت، آیکون ارز و همین قالب شیک را می‌فرستد.'],fixed:[]},
 {versionName:'7.0',versionCode:61,date:'2026-12-29',added:['کانترکت ارزها به همه پیام‌های تلگرام اضافه شد: در آلارم خرید/فروش، پامپ/دامپ، قیمت، حد ضرر/سود و پیام‌های پس‌زمینه، شبکه و آدرس کانترکت ارز با قالب قابل کپی (با یک لمس روی آدرس کپی می‌شود) همراه پیام می‌آید؛ منبع کانترکت CoinGecko و DexScreener است و اگر برای ارزی کانترکت عمومی ثبت نشده باشد، شفاف نوشته می‌شود و آدرس ساختگی نیست.','ربات تلگرام کریپتوپالس هم در پاسخ دستورهای /price و /signal و /alerts و پیام هشدار قیمت، کانترکت‌های ارز را با شبکه و قالب قابل کپی می‌فرستد.'],fixed:[]},
 {versionName:'6.9',versionCode:60,date:'2026-12-29',added:['بخش تازه «🤖 ربات تلگرام کریپتوپالس» در تنظیمات ← اعلان و آلارم: راهنمای فارسی قدم‌به‌قدم ساخت ربات با BotFather، کادر یوزرنیم ربات، توکن و Chat ID، دکمه باز کردن BotFather، لینک مستقیم ربات (t.me) و دکمه کپی راهنما.', 'دریافت خودکار Chat ID: بعد از Start زدن و فرستادن یک پیام به ربات، برنامه شناسه چت و یوزرنیم ربات را خودش از تلگرام می‌خواند و ذخیره می‌کند؛ پیام تست هم با موفقیت یا دلیل دقیق خطا به فارسی گزارش می‌شود.', 'ارسال آلارم به تلگرام با کلید جدا: آلارم‌های خرید/فروش، پامپ/دامپ، قیمت و حد ضرر/سود هم هنگام باز بودن برنامه و هم در فعالیت پس‌زمینه به چت ربات شخصی تو می‌رود (در ساعات سکوت ساکت است). توکن فقط روی همین گوشی ذخیره می‌شود، در پشتیبان‌گیری نمی‌آید و فقط به api.telegram.org فرستاده می‌شود؛ هشدار امنیتی توکن هم در همان بخش هست.'],fixed:['ارسال تلگرام قبلی فقط با fetch مرورگر داخلی بود و خطایش کلی و نامفهوم بود؛ حالا از پل بومی اندروید مستقیم به api.telegram.org می‌رود و خطای دقیق فارسی می‌دهد (توکن اشتباه، Start نزدن ربات، Chat ID اشتباه، بلاک بودن ربات یا قطع بودن اینترنت/VPN).', 'شماره نسخه نمایش‌داده‌شده در «درباره برنامه» و «اشتراک‌گذاری برنامه» روی ۶٫۳ مانده بود؛ با نسخه واقعی برنامه (۶٫۹) یکی شد.']},
 {versionName:'6.8',versionCode:59,date:'2026-12-29',added:['دکمه سبز و واضح «🔎 جست‌وجوی کانترکت» که وقتی کانترکت کامل چسبانده شود آماده بودنش را نشان می‌دهد و وضعیت هر منبع با تعداد نتیجه خام نوشته می‌شود.'],fixed:['جست‌وجو با کانترکت بالاخره درست شد: نتیجه قبلاً داخل نوار چسبان جست‌وجو رندر می‌شد و از صفحه بیرون می‌زد و دیده نمی‌شد؛ حالا نتیجه زیر نوار جست‌وجو و جلوی چشم نمایش داده می‌شود.','درخواست‌ها سریع شدند: پل بومی و مرورگر داخلی هم‌زمان مسابقه می‌دهند و اولین پاسخ موفق برنده است و هر دو مسیر DexScreener و شبکه‌های GeckoTerminal موازی بررسی می‌شوند؛ دیگر انتظار طولانی و «چیزی پیدا نشد» بی‌دلیل نیست.','چسباندن کانترکت دیگر کل بازار را رندر و صفحه را قفل نمی‌کند و جست‌وجو خودکار اجرا می‌شود.']},
 {versionName:'6.7',versionCode:58,date:'2026-12-29',added:[],fixed:['باگ نوار «⭐ دسترسی سریع من» رفع شد: کشیدن نوار به چپ و راست دیگر صفحه را به بخش دیگری نمی‌پراند و از قسمت خودش بیرون نمی‌زند؛ حرکت نوار نرم و داخل خودش مهار شد و کلیک اشتباهی بعد از کشیدن هم گرفته نمی‌شود.']},
 {versionName:'6.6',versionCode:57,date:'2026-12-29',added:['وضعیت زنده منابع در نتیجه جست‌وجوی کانترکت: هر منبع (DexScreener، GeckoTerminal، CoinGecko) با زمان پاسخ یا دلیل دقیق خطا نشان داده می‌شود تا معلوم باشد مشکل از شبکه/VPN است یا توکن پیدا نشده.','پشتیبانی از کانترکت شبکه TON و استخراج آدرس از داخل لینک (مثل لینک DexScreener یا اکسپلورر) در جست‌وجوی کانترکت.'],fixed:['جست‌وجوی کانترکت دوباره درست شد: قبلاً ۵ درخواست موازی با تلاش مجدد به سه منبع می‌رفت که روی اینترنت موبایل محدودیت نرخ (429) و انتظار طولانی می‌ساخت و نتیجه نمی‌آمد؛ حالا جست‌وجو مرحله‌ای است، اول DexScreener و فقط اگر لازم بود منابع بعدی، با نتیجه ذخیره‌شده فوری و جلوگیری از اجرای هم‌زمان چند جست‌وجو.','بریده شدن اشتباه بعضی آدرس‌های سولانا و قیمت اشتباه توکن در استخرهایی که توکن سمت دوم جفت بود، رفع شد.']},
 {versionName:'6.5',versionCode:56,date:'2026-12-29',added:['آیکون و کارت جدا «⏱️ مدت زمان قفل صفحه» بالای بخش امنیت تنظیمات و دکمه سریع آن در صفحه اصلی تنظیمات، با دکمه‌های انتخاب فوری، ۳۰ ثانیه، ۱، ۵، ۱۵ و ۳۰ دقیقه یا هرگز و نمایش انتخاب فعلی.'],fixed:['پیدا نشدن تنظیم مدت زمان قفل صفحه رفع شد: قبلاً این تنظیم داخل کارت امنیت پنهان بود و تا روی آیکون «امنیت» نمی‌زدی دیده نمی‌شد؛ حالا کارت جدا و برجسته بالای بخش امنیت است، حتی وقتی رمز PIN خاموش است دیده می‌شود و جست‌وجوی تنظیمات با «قفل» پیدایش می‌کند.']},
 {versionName:'6.4',versionCode:55,date:'2026-12-29',added:[],fixed:['بخش جست‌وجوی ارزها برگشت: بعد از رفتن به تنظیمات و برگشتن با دکمه‌های پایین صفحه، حالت «فقط تنظیمات» خاموش نمی‌شد و جست‌وجو، سربرگ و نوار آیکون ارزها پنهان می‌ماندند؛ حالا ناوبری پایین از همان مسیر اصلی جابه‌جایی صفحه‌ها می‌رود و جست‌وجو در صفحه بازار همیشه دیده می‌شود (فقط در صفحه تنظیمات پنهان است).']},
 {versionName:'6.3',versionCode:54,date:'2026-12-29',added:['رنگ فونت‌ها زیبا و حرفه‌ای شد: متن اصلی سفید روشن در حالت شب و سرمه‌ای پررنگ در حالت روز، متن‌های فرعی روشن‌تر و لینک‌ها و «جزئیات بیشتر» آبی روشن و واضح در هر دو تم.'],fixed:['تیره و ناخوانا بودن فونت‌ها رفع شد؛ مخصوصاً پنجره «نسخه جدید» و تغییرات آپدیت که متن «جزئیات بیشتر» روی پس‌زمینه تیره خوانده نمی‌شد. کنتراست همه متن‌ها، دکمه‌ها، کارت‌ها، تنظیمات و کادرهای ورود بررسی و به استاندارد خوانایی رسانده شد و کلید «کنتراست بالا» هم قوی‌تر شد.']},
 {versionName:'6.2',versionCode:53,date:'2026-12-29',added:['راهنمای فارسی «🛡️ چرا گوگل‌پلی هنگام نصب اخطار می‌دهد؟» در تنظیمات ← بروزرسانی: منبع رسمی گیت‌هاب، نمایش SHA-256 آخرین نسخه و مراحل «جزئیات بیشتر ← نصب با این حال» در Play Protect.'],fixed:['محرک‌های اخطار Play Protect کمتر شد، بدون حذف هیچ دسترسی‌ای: اتصال‌های برنامه فقط HTTPS با پیکربندی امنیت شبکه رسمی شد؛ همه مجوزها و امکانات قبلی سر جایشان ماندند و هر مجوز فقط برای کار خودش است (دوربین برای اسکن QR، میکروفون برای دستیار صوتی، نصب آپدیت داخل برنامه و آلارم پس‌زمینه) و هنگام استفاده خواسته می‌شود.']},
 {versionName:'6.1',versionCode:52,date:'2026-12-29',added:['دکمه «🧪 تست اشتراک» حالا تشخیص کامل می‌دهد: فایل برنامه آماده است یا نه و SHAREit، تلگرام، واتساپ، بلوتوث و Quick Share هرکدام نصب‌اند و فایل را قبول می‌کنند یا نه.','دکمه جدا برای «ارسال با بلوتوث» در اشتراک‌گذاری برنامه اضافه شد.'],fixed:['اشتراک‌گذاری برنامه درست شد: اجازه خواندن فایل حالا روی پنجره انتخاب برنامه و هر برنامه مقصد داده می‌شود؛ قبلاً در اندرویدهای جدید برنامه مقصد فایل را نمی‌توانست بخواند و ارسال بی‌صدا شکست می‌خورد.','واتساپ، تلگرام و SHAREit حالا در فهرست ارسال می‌آیند؛ قبلاً نوع فایل فقط APK بود و این برنامه‌ها آن را قبول نمی‌کردند.','اگر برنامه مقصد نصب نباشد یا فایل را قبول نکند، پیام دقیق فارسی می‌آید و پنجره اشتراک‌گذاری به‌عنوان راه جایگزین باز می‌شود؛ کپی فایل هم در پس‌زمینه و با بررسی اندازه انجام می‌شود.']},
 {versionName:'6.0',versionCode:51,date:'2026-12-29',added:['دکمه «🧪 تست آلارم پس‌زمینه» در تنظیمات ← اعلان و آلارم: آلارم تست ۱ دقیقه بعد می‌آید تا با بستن برنامه مطمئن شوی پس‌زمینه کار می‌کند.','تشخیص کامل پس‌زمینه در همان بخش: وضعیت سرویس، اجازه اعلان، آلارم دقیق، باتری بدون محدودیت و تعداد آلارم/علاقه‌مندی ذخیره‌شده برای پس‌زمینه.'],fixed:['آلارم پس‌زمینه وقتی برنامه بسته است درست شد: زنجیره آلارم اندروید حالا خودش بررسی را انجام می‌دهد، حتی اگر گوشی سرویس را بکشد یا برنامه را از برنامه‌های اخیر ببندی؛ قبلاً گیرنده آلارم فقط سعی می‌کرد سرویس را از پس‌زمینه روشن کند که اندروید ۱۲ به بالا ردش می‌کرد و زنجیره قطع می‌شد.','اگر CoinGecko در پس‌زمینه پاسخ ندهد، قیمت‌ها از OKX گرفته می‌شود تا بررسی آلارم متوقف نشود.','نماد علاقه‌مندی‌ها برای پس‌زمینه ذخیره می‌شود تا اگر برنامه را زود ببندی، آلارم علاقه‌مندی‌ها از دست نرود.']},
 {versionName:'5.9',versionCode:50,date:'2026-12-29',added:['نمایش تغییرات بعد از نصب آپدیت: در اولین باز شدن نسخه جدید، پنجره «🎉 نسخه جدید کریپتوپالس» می‌آید و می‌گوید چه چیزهایی اضافه شده و چه باگ‌هایی رفع شده است.','بخش «📋 تغییرات نسخه‌ها» در تنظیمات ← بروزرسانی و درباره برنامه برای دیدن تاریخچه تغییرات.','قبل از دانلود آپدیت هم تغییرات نسخه جدید به صورت جدا (اضافه‌شده‌ها و باگ‌های رفع‌شده) نشان داده می‌شود.'],fixed:['نسخه نمایش‌داده‌شده در «درباره برنامه» با نسخه واقعی برنامه یکی شد.']},
 {versionName:'5.8',versionCode:49,date:'2026-12-29',added:['نمایش درصد پیشرفت دانلود آپدیت و خطای دقیق فارسی هنگام آپدیت.','دکمه «دانلود و نصب» همیشه در تنظیمات ← بروزرسانی هست؛ اگر آخرین نسخه را داشته باشی نصب مجدد می‌کند.'],fixed:['آپدیت داخل برنامه درست شد: بررسی نسخه از مسیر بومی اندروید با کش‌شکن و دو مسیر رسمی (گیت‌هاب و آینه jsDelivr) و تلاش مجدد خودکار؛ دیگر کش قدیمی یا پاسخ ندادن یک مسیر، آپدیت را متوقف نمی‌کند.']},
 {versionName:'5.7',versionCode:48,date:'2026-12-29',added:['انتخاب زمان قفل خودکار صفحه در تنظیمات ← امنیت: فوری، ۳۰ ثانیه، ۱، ۵، ۱۵ یا ۳۰ دقیقه یا هرگز؛ هم بعد از خروج از برنامه و هم هنگام بی‌استفاده ماندن، با دکمه تست قفل.'],fixed:[]},
 {versionName:'5.6',versionCode:47,date:'2026-12-29',added:['انتخاب نوع قلم برنامه (پیش‌فرض، ساده، کتابی، فشرده، تایپی) با پیش‌نمایش زنده در تنظیمات ← ظاهر.'],fixed:['اندازه فونت درست شد: لغزنده ۸۰ تا ۱۴۰٪ حالا همان لحظه روی همه متن‌ها و دکمه‌ها اعمال و ذخیره می‌شود؛ قبلاً بیشتر متن‌ها اندازه ثابت داشتند.']},
 {versionName:'5.5',versionCode:46,date:'2026-12-29',added:['آپدیت داخل برنامه از مخزن رسمی گیت‌هاب فعال شد: بررسی خودکار، بنر و آلارم نسخه جدید، دانلود داخل برنامه، بررسی صحت فایل و باز شدن نصب‌کننده اندروید.'],fixed:[]},
 {versionName:'5.4',versionCode:45,date:'2026-12-29',added:['نام تجاری برنامه «کریپتوپالس» (CryptoPulse) با شعار «نبض زنده بازار ارز دیجیتال» شد.','آیکون شیک و حرفه‌ای تازه: سکه طلایی سه‌بعدی با خط نبض سبز و فلش صعودی، آیکون تطبیقی، گرد و تک‌رنگ هماهنگ با تم گوشی.'],fixed:[]}
];
function faNum(x){return String(x).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])}
function changelogEntryHtml(e){let h='<div style="border-top:1px solid rgba(128,128,128,.35);padding:8px 0"><b>نسخه '+faNum(e.versionName)+'</b>'+(e.date?' <span class="small">· '+e.date+'</span>':'');
 if(e.added&&e.added.length)h+='<div><b>✨ اضافه شد</b><ul style="margin:2px 0;padding-inline-start:20px">'+e.added.map(x=>'<li>'+escHtml(x)+'</li>').join('')+'</ul></div>';
 if(e.fixed&&e.fixed.length)h+='<div><b>🐛 باگ‌های رفع‌شده</b><ul style="margin:2px 0;padding-inline-start:20px">'+e.fixed.map(x=>'<li>'+escHtml(x)+'</li>').join('')+'</ul></div>';
 return h+'</div>'}
function manifestNotesText(m){if(!m)return'';let parts=[];
 if(m.addedFa&&m.addedFa.length)parts.push('✨ اضافه شد:\n'+m.addedFa.map(x=>'• '+x).join('\n'));
 if(m.fixedFa&&m.fixedFa.length)parts.push('🐛 باگ‌های رفع‌شده:\n'+m.fixedFa.map(x=>'• '+x).join('\n'));
 if(parts.length)return parts.join('\n');
 return m.notesFa||''}
function renderChangelogHistory(){const el=$('clHistory');if(el)el.innerHTML=CHANGELOG.map(changelogEntryHtml).join('')}
function toggleChangelogHistory(){renderChangelogHistory();const el=$('clHistory');if(el)el.style.display=el.style.display==='none'?'block':'none'}
function showChangelogHistory(){const sh=$('changelogSheet');if(!sh)return;
 $('clTitle').textContent='📋 تغییرات نسخه‌های کریپتوپالس';
 $('clBody').innerHTML=CHANGELOG.map(changelogEntryHtml).join('');
 sh.style.display='block'}
function closeChangelog(){const sh=$('changelogSheet');if(sh)sh.style.display='none';
 try{localStorage.setItem('lastSeenVersionCode',String(APP_VERSION_CODE))}catch(e){}}
function maybeShowWhatsNew(){let last=0;try{last=parseInt(localStorage.getItem('lastSeenVersionCode')||'0',10)||0}catch(e){}
 if(last>=APP_VERSION_CODE)return;
 // نصب تازه: معرفی برنامه خودش می‌آید؛ پنجره تغییرات لازم نیست
 let intro=false;try{intro=localStorage.getItem('introSeen33')==='1'}catch(e){}
 if(!last&&!intro){try{localStorage.setItem('lastSeenVersionCode',String(APP_VERSION_CODE))}catch(e){}return}
 const entries=CHANGELOG.filter(e=>e.versionCode>last&&e.versionCode<=APP_VERSION_CODE);
 if(!entries.length){try{localStorage.setItem('lastSeenVersionCode',String(APP_VERSION_CODE))}catch(e){}return}
 const sh=$('changelogSheet');if(!sh)return;
 $('clTitle').textContent='🎉 نسخه جدید کریپتوپالس: '+faNum(APP_VERSION_NAME);
 $('clBody').innerHTML='<p class="small">آپدیت با موفقیت نصب شد. این‌ها تغییراتی است که از نسخه قبلی تو تا حالا آمده:</p>'+entries.map(changelogEntryHtml).join('');
 sh.style.display='block'}
renderChangelogHistory();
setTimeout(maybeShowWhatsNew,1800);

refreshUpdateUI();
setTimeout(()=>checkForUpdate(false,null),4000);
setInterval(()=>{if(!document.hidden)checkForUpdate(false,null)},6*3600000);


// ===== نسخه ۲٫۹: پروفایل، امنیت و مرتب‌سازی تنظیمات =====
let profileSettings=lsJSON('profileSettings',{name:'سعید',avatar:'😎',color:'#4f8cff',baseCurrency:'usd',lang:'fa'});
function saveProfileSettings(){lsSet('profileSettings',profileSettings)}
function profilePhoto(){try{return localStorage.getItem('profilePhoto')||''}catch(e){return ''}}
function refreshProfileUI(){
 const n=$('profileName');if(n&&document.activeElement!==n)n.value=profileSettings.name||'سعید';
 const show=$('profileNameShow');if(show)show.textContent=profileSettings.name||'سعید';
 const av=$('profileAvatar'),ph=profilePhoto();
 if(av){av.style.background=profileSettings.color||'#4f8cff';
  av.innerHTML=ph?'<img src="'+ph+'" alt="">':(profileSettings.avatar||'😎')}
 document.querySelectorAll('#avatarPick button').forEach(b=>b.classList.toggle('on',b.dataset.ava===profileSettings.avatar&&!ph));
 const col=$('profileColor');if(col)col.value=profileSettings.color||'#4f8cff';
 document.querySelectorAll('#baseCurSeg button').forEach(b=>b.classList.toggle('on',b.dataset.basecur===(profileSettings.baseCurrency||'usd')));
 const sum=$('profileSummary');
 if(sum){
  let pfVal=0;holdings.forEach(h=>{const pr=priceOfSym(h.sym);if(pr)pfVal+=h.amount*pr});
  const paperCash=(typeof paper!=='undefined'&&paper)?paper.cash:0;
  const futCash=(typeof futPaper!=='undefined'&&futPaper)?futPaper.cash:0;
  const riskName={conservative:'🛡️ محافظه‌کار',balanced:'⚖️ متعادل',aggressive:'🔥 جسور'}[typeof riskProfile!=='undefined'?riskProfile:'balanced'];
  const base=profileSettings.baseCurrency==='toman'&&usdtToman;
  const fmtBase=v=>base?fmt(v*usdtToman,0)+' تومان':money(v);
  sum.innerHTML=
   '<div class="row"><span>⭐ علاقه‌مندی‌ها</span><b>'+favs.length+' ارز</b></div>'+
   '<div class="row"><span>💼 دارایی‌های پورتفوی</span><b>'+holdings.length+' دارایی · '+fmtBase(pfVal)+'</b></div>'+
   '<div class="row"><span>🧪 موجودی نقد معامله آزمایشی</span><b>'+fmtBase(paperCash)+'</b></div>'+
   '<div class="row"><span>🎯 موجودی نقد فیوچرز تستی</span><b>'+fmtBase(futCash)+'</b></div>'+
   '<div class="row"><span>🎚️ ریسک‌پذیری</span><b>'+riskName+'</b></div>'+
   '<div class="row"><span>💱 ارز پایه</span><b>'+(profileSettings.baseCurrency==='toman'?'تومان':'دلار (USD)')+'</b></div>';
 }}
function saveProfile(){
 const n=($('profileName').value||'').trim();
 profileSettings.name=n||'سعید';profileSettings.lang=$('profileLang').value||'fa';
 saveProfileSettings();refreshProfileUI();toast('👤 پروفایل ذخیره شد، '+profileSettings.name)}
function setProfileAvatar(a){profileSettings.avatar=a;try{localStorage.removeItem('profilePhoto')}catch(e){}
 saveProfileSettings();refreshProfileUI();toast('آواتار عوض شد '+a)}
function setProfileColor(c){profileSettings.color=c;saveProfileSettings();refreshProfileUI()}
function setBaseCurrency(c){profileSettings.baseCurrency=c;saveProfileSettings();refreshProfileUI();
 toast(c==='toman'?'💱 ارز پایه: تومان (قیمت‌ها همچنان دلار و تومان هر دو دیده می‌شوند)':'💵 ارز پایه: دلار (قیمت‌ها همچنان دلار و تومان هر دو دیده می‌شوند)')}
function setProfilePhoto(input){
 const f=input.files&&input.files[0];if(!f)return;
 const img=new Image(),url=URL.createObjectURL(f);
 img.onload=()=>{try{
   const cv=document.createElement('canvas');cv.width=cv.height=160;
   const ctx=cv.getContext('2d'),m=Math.min(img.width,img.height);
   ctx.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,160,160);
   localStorage.setItem('profilePhoto',cv.toDataURL('image/jpeg',0.82));
   refreshProfileUI();toast('📷 عکس پروفایل ذخیره شد (فقط روی همین گوشی)');
  }catch(e){toast('⚠️ ذخیره عکس ممکن نشد')}URL.revokeObjectURL(url);input.value=''};
 img.onerror=()=>{toast('⚠️ این فایل عکس معتبر نیست');URL.revokeObjectURL(url);input.value=''};
 img.src=url}
function clearProfilePhoto(){try{localStorage.removeItem('profilePhoto')}catch(e){}refreshProfileUI();toast('عکس پروفایل حذف شد')}
// ----- امنیت -----
const AUTO_LOCK_LABELS={'-1':'هرگز ⚠️','0':'فوری','30':'۳۰ ثانیه','60':'۱ دقیقه','300':'۵ دقیقه','900':'۱۵ دقیقه','1800':'۳۰ دقیقه'};
function autoLockSecs(){try{const v=localStorage.getItem('autoLockSecs');if(v!=null)return parseInt(v,10);
 const m=localStorage.getItem('autoLockMins');if(m==null)return 0;const mins=parseInt(m,10);return mins<0?-1:mins*60}catch(e){return 0}}
function autoLockLabel(v){return AUTO_LOCK_LABELS[String(v==null?autoLockSecs():v)]||'فوری'}
function setAutoLock(v){try{localStorage.setItem('autoLockSecs',String(v));localStorage.removeItem('autoLockMins')}catch(e){}
 toast('⏱️ قفل خودکار: '+autoLockLabel(v));refreshSecurityUI();resetAutoLockTimer()}
function hideBalancesOn(){try{return localStorage.getItem('hideBalances')==='1'}catch(e){return false}}
function applyHideBalances(){document.body.classList.toggle('hideBalances',hideBalancesOn());
 const t=$('hideBalToggle');if(t)t.checked=hideBalancesOn()}
function setHideBalances(on){try{localStorage.setItem('hideBalances',on?'1':'0')}catch(e){}
 applyHideBalances();refreshSecurityUI();toast(on?'🙈 موجودی‌ها پنهان شدند':'👀 موجودی‌ها نمایش داده می‌شوند')}
function secureScreenOn(){try{return localStorage.getItem('secureScreen')==='1'}catch(e){return false}}
function applySecureScreen(){const on=secureScreenOn();
 try{if(window.Android&&Android.setSecureScreen)Android.setSecureScreen(on)}catch(e){}
 const t=$('secureScreenToggle');if(t)t.checked=on}
function setSecureScreen(on){try{localStorage.setItem('secureScreen',on?'1':'0')}catch(e){}
 applySecureScreen();refreshSecurityUI();
 toast(on?'🚫 اسکرین‌شات و ضبط صفحه از برنامه غیرفعال شد':'📸 اسکرین‌شات از برنامه مجاز شد')}
function refreshSecurityUI(){
 const sel=$('autoLockSel');if(sel)sel.value=String(autoLockSecs());
 const als=$('autoLockStatus');if(als)als.textContent='⏱️ انتخاب فعلی: '+autoLockLabel()+(pinEnabled()?'':' — ⚠️ قفل PIN هنوز فعال نیست؛ اول در کارت «قفل صفحه (رمز PIN)» پایین همین بخش رمز بگذار تا قفل خودکار کار کند.');
 document.querySelectorAll('#autoLockChips button').forEach(b=>b.classList.toggle('on',String(autoLockSecs())===b.dataset.autolock));
 const qv=$('autoLockQuickVal');if(qv)qv.textContent='— الان: '+autoLockLabel();
 applyHideBalances();applySecureScreen();
 const el=$('securitySummary');if(!el)return;
 const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>';
 el.innerHTML=
  row('🔒 قفل PIN',pinEnabled()?'✅ فعال':'⚠️ خاموش')+
  row('🔐 قفل بیومتریک',bioEnabled()?'✅ فعال':'خاموش')+
  row('⏱️ قفل خودکار',autoLockLabel())+
  row('🙈 پنهان کردن موجودی‌ها',hideBalancesOn()?'✅ روشن':'خاموش')+
  row('🚫 جلوگیری از اسکرین‌شات',secureScreenOn()?'✅ روشن':'خاموش')+
  (!pinEnabled()?'<p class="small">⚠️ پیشنهاد: پایین همین بخش یک رمز PIN بگذار تا اگر گوشی دست کسی افتاد، پورتفوی و آلارم‌هایت دیده نشود.</p>':'');
}
function clearAllData(btn){
 if(!btn.dataset.armed){btn.dataset.armed='1';btn.textContent='⚠️ مطمئنی؟ همه داده‌ها پاک می‌شود؛ دوباره بزن';
  setTimeout(()=>{btn.dataset.armed='';btn.textContent='🗑️ پاک کردن همه داده‌ها'},6000);return}
 try{localStorage.clear()}catch(e){}
 try{sessionStorage.clear()}catch(e){}
 toast('🗑️ همه داده‌ها پاک شد؛ برنامه دوباره بارگذاری می‌شود…');
 setTimeout(()=>location.reload(),900)}
// ----- مرتب‌سازی کارت‌های تنظیمات در بخش‌ها -----
function setCardByTitle(txt){
 return [...document.querySelectorAll('#tab-settings .card')].find(c=>{
  const h=c.querySelector('h3');return h&&h.textContent.includes(txt)})}
function splitSetCard(card,marker,newTitle){
 if(!card)return null;
 const nodes=[...card.children];const idx=nodes.findIndex(n=>n.tagName==='H4'&&n.textContent.includes(marker));
 if(idx<0)return null;
 const nc=document.createElement('div');nc.className='card';
 const h=document.createElement('h3');h.textContent=newTitle;nc.appendChild(h);
 nodes.slice(idx).forEach(n=>nc.appendChild(n));
 return nc}
function organizeSettings(){
 const sec=id=>$(id);
 const put=(secId,card)=>{const t=sec(secId);if(t&&card)t.after(card)};
 // کارت اول: ظاهر + صدای آلارم جدا می‌شود
 const first=[...document.querySelectorAll('#tab-settings .card')].find(c=>c.querySelector('#themeSeg'));
 const alarmFx=splitSetCard(first,'صدا و لرزش آلارم','🔔 صدا و لرزش آلارم‌ها');
 if(first){const h=first.querySelector('h3');if(h)h.textContent='🎨 ظاهر، روز و شب و بازخورد لمسی'}
 // کارت کم‌مصرف/فونت: فونت جدا می‌شود
 const dataCard=setCardByTitle('کم‌مصرف، آفلاین و اندازه فونت');
 const fontCard=splitSetCard(dataCard,'اندازه فونت','🔤 اندازه فونت و کنتراست');
 if(dataCard){const h=dataCard.querySelector('h3');if(h)h.textContent='📶 کم‌مصرف و آفلاین'}
 const risk=setCardByTitle('ریسک‌پذیری و اندازه موقعیت');
 const pin=[...document.querySelectorAll('#tab-settings .card')].find(c=>c.querySelector('#newPin'));
 const backup=setCardByTitle('پشتیبان‌گیری و بازیابی');
 const alarmSet=setCardByTitle('تنظیمات آلارم خرید و فروش');
 const voice=setCardByTitle('هشدار صوتی فارسی');
 const assistant=setCardByTitle('دستیار صوتی فارسی');
 const telegram=$('telegramCard');
 const personal=setCardByTitle('🎨 شخصی‌سازی');
 const widget=setCardByTitle('ویجت صفحه اصلی');
 const live=setCardByTitle('قیمت لحظه‌ای');
 const update=[...document.querySelectorAll('#tab-settings .card')].find(c=>c.querySelector('#updCheckBtn'));
 const about=[...document.querySelectorAll('#tab-settings .card')].find(c=>{const h=c.querySelector('h3');return h&&h.textContent.trim().startsWith('ℹ️ درباره')});
 const copy=setCardByTitle('کپی و اشتراک‌گذاری');
 // ترتیب برعکس درج می‌شود چون after() هر کارت را بلافاصله بعد از عنوان می‌گذارد
 [risk].forEach(c=>put('setSecProfile',c));
 [pin].forEach(c=>put('setSecSecurity',c));
 [telegram,assistant,voice,alarmSet,alarmFx].forEach(c=>put('setSecNotify',c));
 [widget,fontCard,personal,first].forEach(c=>put('setSecLook',c));
 [backup,dataCard,live].forEach(c=>put('setSecData',c));
 [update].forEach(c=>put('setSecUpdate',c));
 [about].forEach(c=>put('setSecAbout',c));
 const shareCard=$('shareSettingsCard');if(shareCard&&copy)shareCard.after(copy);
 // کارت‌های تازه بعد از عنوان بخششان می‌مانند: پروفایل/امنیت/خلاصه/منابع/راهنما از قبل سر جایشان‌اند
 const pc=$('profileCard');if(pc&&risk)pc.after(risk);
 const sc=$('securityCard'),st=$('setSecSecurity'),alc=$('autoLockCard');
 if(sc&&st)st.after(sc);if(sc&&pin)sc.after(pin);
 if(alc&&st)st.after(alc);
 const dailyCard=setCardByTitle('📰 خلاصه روزانه'),nt=$('setSecNotify');
 if(dailyCard&&nt)nt.after(dailyCard);
}
function scrollSetSec(id){const el=$(id);if(el)el.scrollIntoView({behavior:'smooth',block:'start'})}
function filterSettings(q){
 q=(q||'').trim();
 const tab=$('tab-settings');if(!tab)return;
 let curTitle=null,curVisible=false;
 [...tab.children].forEach(el=>{
  if(el.classList.contains('setSecTitle')){
   if(curTitle)curTitle.style.display=(!q||curVisible)?'':'none';
   curTitle=el;curVisible=false;return}
  if(el.classList.contains('card')){
   const show=!q||el.textContent.includes(q);
   el.style.display=show?'':'none';if(show)curVisible=true}});
 if(curTitle)curTitle.style.display=(!q||curVisible)?'':'none'}
function refreshSourcesStatus(){
 const el=$('sourcesStatus');if(!el)return;
 const upd=$('updated')?$('updated').textContent:'';
 el.innerHTML=
  '<div class="row"><span>🪙 قیمت ارزها</span><b>'+(coins.length?coins.length+' ارز · CoinGecko':'در حال دریافت…')+'</b></div>'+
  '<div class="row"><span>⚡ قیمت لحظه‌ای</span><b>'+(typeof liveEnabled!=='undefined'&&liveEnabled?'روشن':'خاموش')+'</b></div>'+
  '<div class="row"><span>🎯 داده فیوچرز</span><b>'+(typeof futSource!=='undefined'&&futSource?futSource:'—')+'</b></div>'+
  '<div class="row"><span>💵 نرخ تتر تومان</span><b>'+(usdtToman?fmt(usdtToman,0)+' تومان':'—')+'</b></div>'+
  '<p class="small">'+upd+'</p>'}
const _gotoTabV29=gotoTab;
gotoTab=function(name){_gotoTabV29(name);
 if(name==='settings'){refreshProfileUI();refreshSecurityUI();refreshSourcesStatus();refreshPinStatus();refreshBioStatus()}};
BACKUP_KEYS.push('profileSettings','autoLockSecs','autoLockMins','hideBalances','secureScreen');
organizeSettings();refreshProfileUI();refreshSecurityUI();applyHideBalances();applySecureScreen();

applyPersonalization();refreshAssistantUI();if(homeTab&&homeTab!=='market')gotoTab(homeTab);
applyDisplaySettings();refreshOfflineBanner();loadOfflineCache();
window.addEventListener('online',refreshOfflineBanner);window.addEventListener('offline',refreshOfflineBanner);
refreshVoiceUI();renderRecentSearches();renderWallets();renderScrPresets();
setInterval(()=>{if(wallets.length&&!document.hidden&&!locked)refreshWallets(false,null)},300000);
refreshPdUI();renderEcon();loadMetals(false);loadEcon(false);renderPaper();renderFutPaper();refreshDailyUI();
renderAlerts();loadAll(false);let _loadTick=0;setInterval(()=>{_loadTick++;if(dataSaver&&_loadTick%3!==0)return;loadAll(false)},60000);

// ===== نسخه ۳٫۰: QR + میانبر + هدف + چند پورتفوی + آنچین + ویجت نمودار + اشتراک مستقیم + DCA هوشمند =====
// ----- 🗂️ چند پورتفوی -----
let portfoliosV3=lsJSON('portfoliosV3',null);
if(!Array.isArray(portfoliosV3)||!portfoliosV3.length)
 portfoliosV3=[{id:'main',name:'پورتفوی اصلی'},{id:'long',name:'بلندمدت'},{id:'trade',name:'ترید'},{id:'airdrop',name:'ایردراپ'}];
let activePf=localStorage.getItem('activePf')||'main';
if(!portfoliosV3.some(x=>x.id===activePf))activePf='main';
holdings.forEach(h=>{if(!h.pf)h.pf='main'});
function savePortfolios(){lsSet('portfoliosV3',portfoliosV3);try{localStorage.setItem('activePf',activePf)}catch(e){}}
function activePfId(){try{return activePf}catch(e){return 'main'}}
function pfName(id){try{const x=portfoliosV3.find(p=>p.id===id);return x?x.name:'پورتفوی'}catch(e){return 'پورتفوی'}}
function pfTotals(list,priceMap){let val=0,cost=0,count=0;
 (list||[]).forEach(h=>{count++;cost+=h.buy*h.amt;const pr=priceMap[h.sym];if(pr!=null)val+=pr*h.amt});
 return{val,cost,pl:val-cost,count}}
function setActivePf(id){activePf=id;savePortfolios();renderPortfolio()}
function createPortfolio(){const name=($('pfNewName').value||'').trim();
 if(!name)return toast('نام پورتفوی جدید را وارد کن');
 const id='pf'+Date.now();portfoliosV3.push({id,name});activePf=id;$('pfNewName').value='';
 savePortfolios();renderPortfolio();toast('🗂️ پورتفوی «'+name+'» ساخته شد')}
function renamePortfolio(){const name=($('pfNewName').value||'').trim();
 if(!name)return toast('نام جدید را در کادر «نام پورتفوی جدید» بنویس و دوباره بزن');
 const x=portfoliosV3.find(p=>p.id===activePf);if(x)x.name=name;$('pfNewName').value='';
 savePortfolios();renderPortfolio();toast('✏️ نام پورتفوی عوض شد')}
function deletePortfolio(){if(activePf==='main')return toast('پورتفوی اصلی قابل حذف نیست');
 if(!confirm('پورتفوی «'+pfName(activePf)+'» و دارایی‌های داخلش حذف شود؟'))return;
 holdings=holdings.filter(h=>(h.pf||'main')!==activePf);
 portfoliosV3=portfoliosV3.filter(p=>p.id!==activePf);activePf='main';
 saveHoldings();savePortfolios();renderPortfolio();toast('🗑️ پورتفوی حذف شد')}
function renderPfManager(){const sel=$('pfActiveSel');if(!sel)return;
 let pfList;try{pfList=portfoliosV3}catch(e){return}
 sel.innerHTML=pfList.map(p=>'<option value="'+p.id+'"'+(p.id===activePf?' selected':'')+'>'+escHtml(p.name)+'</option>').join('');
 const priceMap={};coins.forEach(c=>priceMap[c.symbol.toUpperCase()]=c.current_price);
 const all=pfTotals(holdings,priceMap);
 const box=$('pfAllTotals');
 if(box)box.innerHTML='<div class="toolOut">🗂️ مجموع همه پورتفوی‌ها: <b>'+money(all.val)+'</b>'+(usdtToman?' · <b>'+fmt(all.val*usdtToman,0)+' تومان</b>':'')+
  ' · سود/ضرر کل: <b class="'+cls(all.pl)+'">'+(all.pl>=0?'+':'')+money(all.pl)+'</b><br>'+
  pfList.map(p=>{const t=pfTotals(holdings.filter(h=>(h.pf||'main')===p.id),priceMap);
   return '• '+escHtml(p.name)+': '+money(t.val)+' ('+t.count+' دارایی)'}).join('<br>')+'</div>'}

// ----- 🎯 هدف پس‌انداز -----
let goalsV3=lsJSON('goalsV3',[])||[];
function saveGoals(){lsSet('goalsV3',goalsV3)}
function goalCalc(g,now){now=now||Date.now();
 const target=+g.target||0,current=+g.current||0,monthly=+g.monthly||0,ret=(+g.annualReturn||0)/100;
 const end=g.date?new Date(g.date+'T00:00:00').getTime():null;
 const months=end?Math.max(0,(end-now)/(30.44*864e5)):0;
 const r=ret/12;
 const fv=current*Math.pow(1+r,months)+(r>0?monthly*(Math.pow(1+r,months)-1)/r:monthly*months);
 const need=Math.max(0,target-current*Math.pow(1+r,months));
 const reqMonthly=months>0?(r>0?need*r/(Math.pow(1+r,months)-1):need/months):need;
 return{progress:target>0?Math.min(100,current/target*100):0,months,fv,reqMonthly,
  onTrack:fv>=target,remaining:Math.max(0,target-current)}}
function addGoal(){const name=($('goalName').value||'').trim()||'هدف من';
 const target=parseFloat($('goalTarget').value),current=parseFloat($('goalCurrent').value)||0,
  monthly=parseFloat($('goalMonthly').value)||0,date=$('goalDate').value,
  annualReturn=parseFloat($('goalReturn').value)||0,remindDay=Math.min(28,Math.max(1,parseInt($('goalRemindDay').value)||1));
 if(!(target>0)||!date)return toast('مبلغ هدف و تاریخ هدف را کامل وارد کن');
 goalsV3.unshift({id:'g'+Date.now(),name,target,current,monthly,date,annualReturn,remindDay,lastRemind:''});
 saveGoals();renderGoals();toast('🎯 هدف «'+name+'» ساخته شد')}
function delGoal(id){goalsV3=goalsV3.filter(g=>g.id!==id);saveGoals();renderGoals()}
function addGoalSaving(id){const g=goalsV3.find(x=>x.id===id);if(!g)return;
 const v=parseFloat(prompt('چقدر به پس‌انداز این هدف اضافه شد؟ (دلار)',''));if(!(v>0))return;
 g.current=(+g.current||0)+v;saveGoals();renderGoals();toast('🎯 پس‌انداز هدف به‌روز شد')}
function renderGoals(){const el=$('goalList');if(!el)return;
 if(!goalsV3.length){el.innerHTML='<div class="favEmpty">🎯 هنوز هدفی نساخته‌ای؛ اولین هدفت را بالا ثبت کن.</div>';return}
 el.innerHTML=goalsV3.map(g=>{const c=goalCalc(g);
  return '<div class="alertItem"><span><b>🎯 '+escHtml(g.name)+'</b><br><span class="small">'+
  'پس‌انداز فعلی '+money(g.current)+' از '+money(g.target)+(usdtToman?' ('+fmt(g.target*usdtToman,0)+' تومان)':'')+
  ' · پیشرفت <b>'+c.progress.toFixed(1)+'٪</b><br>واریز ماهانه '+money(g.monthly)+' · تا '+g.date+
  ' ('+c.months.toFixed(1)+' ماه مانده)<br>پیش‌بینی پایان دوره با سود فرضی '+(g.annualReturn||0)+'٪: <b>'+money(c.fv)+'</b> '+
  (c.onTrack?'✅ طبق برنامه به هدف می‌رسی':'⚠️ کم می‌آوری؛ ماهانه حدود <b>'+money(c.reqMonthly)+'</b> لازم است')+
  '<br>یادآوری خرید پله‌ای: روز '+g.remindDay+' هر ماه</span></span>'+
  '<span><button onclick="addGoalSaving(\''+g.id+'\')">➕ واریز</button> <button onclick="delGoal(\''+g.id+'\')">حذف</button></span></div>'+
  '<div class="meter"><i class="mp" style="width:'+c.progress+'%"></i></div>'}).join('')}
function checkGoalReminders(){if(locked)return;const now=new Date();
 const key=now.getFullYear()+'-'+(now.getMonth()+1);let changed=false;
 goalsV3.forEach(g=>{if(now.getDate()>=g.remindDay&&g.lastRemind!==key){
  g.lastRemind=key;changed=true;const c=goalCalc(g);
  deliverAlarm({kind:'manual',title:'🎯 یادآوری هدف: '+g.name,
   body:'امروز وقت واریز/خرید پله‌ای این هدف است: '+money(g.monthly)+
   '\nپیشرفت: '+c.progress.toFixed(1)+'٪ · مانده تا هدف: '+money(c.remaining)+
   '\nقبل از خرید، سیگنال و امتیاز DCA هوشمند را در برنامه بررسی کن.',coinId:null})}});
 if(changed)saveGoals()}

// ----- ⛓️ آنچین بیت‌کوین -----
let onchainCache=null,onchainAt=0;
function onchainInterpret(o){const notes=[];
 if(o.mvrv!=null)notes.push(o.mvrv<1?'MVRV زیر ۱ یعنی بازار زیر قیمت تمام‌شده میانگین هولدرهاست؛ تاریخی ناحیه انباشت بوده، ولی قطعی نیست.':
  o.mvrv>3?'MVRV بالای ۳ یعنی سود تحقق‌نیافته بالاست؛ ریسک اصلاح بیشتر است.':
  'MVRV در محدوده میانی است؛ نه کف تاریخی، نه سقف هیجانی.');
 if(o.netFlow!=null)notes.push(o.netFlow>0?'ورود خالص به صرافی‌ها مثبت است؛ یعنی بیت‌کوین برای فروش احتمالی به صرافی رفته (فشار فروش بالقوه).':
  'خروج خالص از صرافی‌ها؛ معمولاً نشانه هولد و کم شدن عرضه قابل فروش است.');
 if(o.fear!=null)notes.push('ترس و طمع '+o.fear+'/100'+(o.fear<25?' (ترس شدید؛ تاریخی برای خرید پله‌ای جالب بوده)':o.fear>75?' (طمع شدید؛ مراقب اصلاح باش)':''));
 return notes}
async function loadOnchain(force,btn){const el=$('onchainOut');if(!el)return;
 if(!force&&onchainCache&&Date.now()-onchainAt<30*60000){renderOnchain();return onchainCache}
 el.innerHTML='<div class="loading">در حال دریافت داده آنچین از Coin Metrics و mempool.space…</div>';
 const o={mvrv:null,active:null,tx:null,flowIn:null,flowOut:null,netFlow:null,hashrate:null,
  difficulty:null,mempoolCount:null,mempoolVsize:null,feeFast:null,date:null,fear:fearVal};
 try{const cm=await fj('https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=CapMVRVCur,AdrActCnt,TxCnt,FlowInExNtv,FlowOutExNtv,HashRate&frequency=1d&page_size=1',15000);
  const d=cm&&cm.data&&cm.data[0];
  if(d){o.date=(d.time||'').slice(0,10);o.mvrv=parseFloat(d.CapMVRVCur);o.active=parseFloat(d.AdrActCnt);
   o.tx=parseFloat(d.TxCnt);o.flowIn=parseFloat(d.FlowInExNtv);o.flowOut=parseFloat(d.FlowOutExNtv);
   o.hashrate=parseFloat(d.HashRate);
   if(isFinite(o.flowIn)&&isFinite(o.flowOut))o.netFlow=o.flowIn-o.flowOut}
 }catch(e){}
 try{const hr=await fj('https://mempool.space/api/v1/mining/hashrate/3d',12000);
  if(hr){if(hr.currentDifficulty)o.difficulty=hr.currentDifficulty;
   if(!o.hashrate&&hr.currentHashrate)o.hashrate=hr.currentHashrate/1e12}
 }catch(e){}
 try{const mp=await fj('https://mempool.space/api/mempool',12000);
  if(mp){o.mempoolCount=mp.count;o.mempoolVsize=mp.vsize}
  const fees=await fj('https://mempool.space/api/v1/fees/recommended',12000);
  if(fees)o.feeFast=fees.fastestFee;
 }catch(e){}
 onchainCache=o;onchainAt=Date.now();renderOnchain();return o}
function renderOnchain(){const el=$('onchainOut');if(!el||!onchainCache)return;const o=onchainCache;
 const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>';
 const na='ناموجود در منبع رایگان';
 el.innerHTML=
  row('📅 تاریخ داده Coin Metrics',o.date||na)+
  row('📈 MVRV (ارزش بازار / ارزش تحقق‌یافته)',o.mvrv!=null&&isFinite(o.mvrv)?o.mvrv.toFixed(3):na)+
  row('📊 SOPR','ناموجود در منبع رایگان معتبر')+
  row('🏦 ورود بیت‌کوین به صرافی‌ها (روزانه)',o.flowIn!=null&&isFinite(o.flowIn)?fmt(o.flowIn,0)+' BTC':na)+
  row('🏦 خروج بیت‌کوین از صرافی‌ها (روزانه)',o.flowOut!=null&&isFinite(o.flowOut)?fmt(o.flowOut,0)+' BTC':na)+
  row('⚖️ جریان خالص صرافی (ورود منهای خروج)',o.netFlow!=null?((o.netFlow>=0?'+':'')+fmt(o.netFlow,0)+' BTC')+' '+(o.netFlow>0?'🔴 فشار فروش بالقوه':'🟢 خروج از صرافی'):na)+
  row('👥 آدرس‌های فعال روزانه',o.active!=null&&isFinite(o.active)?fmt(o.active,0):na)+
  row('🔁 تعداد تراکنش روزانه',o.tx!=null&&isFinite(o.tx)?fmt(o.tx,0):na)+
  row('⛏️ هش‌ریت شبکه',o.hashrate!=null&&isFinite(o.hashrate)?fmt(o.hashrate/1e6,1)+' EH/s':na)+
  row('🎚️ سختی استخراج',o.difficulty!=null?fmt(o.difficulty/1e12,2)+' T':na)+
  row('🧾 تراکنش‌های منتظر در مم‌پول',o.mempoolCount!=null?fmt(o.mempoolCount,0)+' تراکنش · '+fmt((o.mempoolVsize||0)/1e6,1)+' MB':na)+
  row('⚡ کارمزد سریع شبکه',o.feeFast!=null?o.feeFast+' sat/vB':na)+
  '<h4>🧭 تفسیر ساده</h4>'+onchainInterpret(o).map(n=>'<p class="small">• '+n+'</p>').join('')+
  '<p class="small">منبع: Coin Metrics Community و mempool.space. داده روزانه آنچین با تأخیر منتشر می‌شود و به‌تنهایی سیگنال خرید یا فروش نیست.</p>'}

// ----- 📷 QR + اشتراک مستقیم -----
function classifySharedText(raw){let t=String(raw||'').trim();
 if(!t)return{type:'empty',value:''};
 const urlM=t.match(/https?:\/\/[^\s<>"']+/i);
 const evm=t.match(/0x[a-fA-F0-9]{40}/);
 const tron=t.match(/\bT[1-9A-HJ-NP-Za-km-z]{33}\b/);
 const btcUri=t.match(/bitcoin:([a-zA-Z0-9]{26,90})/i);
 const btc=t.match(/\b(bc1[a-z0-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/);
 const sol=t.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/);
 if(evm)return{type:'contract',value:evm[0],chain:'ethereum'};
 if(tron)return{type:'address',value:tron[0],chain:'tron'};
 if(btcUri)return{type:'address',value:btcUri[1],chain:'bitcoin'};
 if(btc)return{type:'address',value:btc[1],chain:'bitcoin'};
 if(urlM)return{type:'url',value:urlM[0]};
 if(sol&&t.length<=60)return{type:'address',value:sol[0],chain:'solana'};
 return{type:'text',value:t}}
function handleSharedText(raw){const c=classifySharedText(raw);
 if(c.type==='empty')return toast('متنی برای بررسی نیست');
 gotoTab('qr');const el=$('qrOut');if(!el)return;
 const safe=escHtml(c.value);
 let actions='';
 if(c.type==='url')actions='<button class="btn" onclick="sharedToLinkCheck()">🛡️ بررسی فیشینگ این لینک (باز نمی‌شود)</button>';
 else if(c.type==='contract')actions=
  '<button class="btn" onclick="sharedToContractSearch()">🔎 سرچ این کانترکت و محل خرید CEX/DEX</button>'+
  '<button class="btn" onclick="sharedToSafety()">🛡️ بررسی امنیت این توکن</button>'+
  '<button class="btn" onclick="sharedToWallet()">👛 افزودن به ردیابی کیف پول</button>';
 else if(c.type==='address')actions=
  '<button class="btn" onclick="sharedToWallet()">👛 افزودن به ردیابی کیف پول</button>'+
  '<button class="btn" onclick="sharedToSafety()">🛡️ بررسی امنیت (اگر کانترکت توکن است)</button>'+
  '<button class="btn" onclick="sharedToContractSearch()">🔎 سرچ این آدرس</button>';
 else actions='<button class="btn" onclick="sharedToSearch()">🔎 سرچ در بازار</button>';
 window._sharedClassified=c;
 el.innerHTML='<div class="toolOut">📥 متن دریافت‌شده:<br><b style="direction:ltr;word-break:break-all">'+safe+'</b><br>'+
  'نوع تشخیص‌داده‌شده: <b>'+({url:'لینک',contract:'کانترکت',address:'آدرس کیف پول',text:'متن'})[c.type]+'</b>'+
  (c.chain?' · شبکه احتمالی: <b>'+c.chain+'</b>':'')+
  '<br><span class="small">⚠️ قبل از هر کاری، آدرس را با منبع رسمی مقایسه کن؛ آدرس‌های شبیه‌ساز رایج‌ترین روش کلاهبرداری‌اند. هرگز سید/کلید خصوصی را وارد نکن.</span></div>'+actions;
 return c}
function sharedToLinkCheck(){const c=window._sharedClassified;if(!c)return;
 gotoTab('linkcheck');$('linkInput').value=c.value;runLinkCheck()}
function sharedToSafety(){const c=window._sharedClassified;if(!c)return;
 gotoTab('safety');$('sfAddr').value=c.value;
 if(c.chain&&$('sfChain').querySelector('option[value="'+c.chain+'"]'))$('sfChain').value=c.chain;
 runSafety(null)}
function sharedToWallet(){const c=window._sharedClassified;if(!c)return;
 gotoTab('wallets');$('walAddr').value=c.value;
 if(c.chain&&$('walChain').querySelector('option[value="'+c.chain+'"]'))$('walChain').value=c.chain;
 toast('👛 آدرس در ردیابی کیف پول پر شد؛ نام بگذار و «افزودن» را بزن')}
function sharedToContractSearch(){const c=window._sharedClassified;if(!c)return;
 gotoTab('market');const inp=$('contractInput')||$('search');
 if(inp){inp.value=c.value;inp.dispatchEvent(new Event('input',{bubbles:true}))}
 if(typeof searchContract==='function'&&$('contractInput'))searchContract();
 toast('🔎 در حال سرچ کانترکت…')}
function sharedToSearch(){const c=window._sharedClassified;if(!c)return;
 gotoTab('market');query=c.value;$('search').value=c.value;render()}
function startQrScan(){if(window.Android&&Android.scanQr){Android.scanQr()}
 else toast('📷 اسکن دوربین فقط داخل اپ اندروید کار می‌کند؛ آدرس را دستی بچسبان')}
window.onQrResult=function(text){toast('📷 QR خوانده شد');handleSharedText(text)};
window.onQrError=function(msg){toast('⚠️ '+msg)};
window.onNativeShared=function(text){handleSharedText(text)};
window.onNativeTab=function(tab,coin){gotoTab(tab||'market');
 if(coin){const tryOpen=()=>{const c=coins.find(x=>x.symbol.toUpperCase()===String(coin).toUpperCase());
   if(c)openCoin(c.id);else setTimeout(tryOpen,1500)};tryOpen()}};

// ----- 📊 ویجت نمودار -----
function refreshChartWidgetUI(){const inp=$('chartWidgetCoin');if(!inp)return;
 inp.value=localStorage.getItem('chartWidgetCoin')||'BTC'}
function saveChartWidgetCoinUI(){const sym=($('chartWidgetCoin').value||'BTC').trim().toUpperCase()||'BTC';
 try{localStorage.setItem('chartWidgetCoin',sym)}catch(e){}
 if(window.Android&&Android.saveChartWidgetCoin)Android.saveChartWidgetCoin(sym);
 toast('📊 ارز ویجت نمودار شد '+sym)}

// ----- 🪜 DCA هوشمند اسپات -----
let dcaPlans=lsJSON('dcaPlans',[])||[];
function saveDcaPlans(){lsSet('dcaPlans',dcaPlans)}
function dcaFreqDays(p){return Math.max(1,+p.freqDays||7)}
function dcaNextDue(p,now){now=now||Date.now();
 const start=p.start?new Date(p.start+'T09:00:00').getTime():p.createdAt||now;
 const step=dcaFreqDays(p)*864e5;
 if(now<start)return start;
 const done=(p.buys||[]).length+(p.skips||0);
 let due=start+done*step;
 if(p.snoozeUntil&&p.snoozeUntil>due)due=p.snoozeUntil;
 return due}
function dcaSpent(p){return(p.buys||[]).reduce((a,b)=>a+(+b.usd||0),0)}
function dcaTimingScore(x){let score=50;const reasons=[];
 const add=(v,r)=>{score+=v;reasons.push((v>=0?'🟢 ':'🔴 ')+r)};
 if(x.rsi!=null){if(x.rsi<30)add(18,'RSI روزانه '+x.rsi.toFixed(0)+' (اشباع فروش)؛ تاریخی برای خرید پله‌ای مناسب‌تر');
  else if(x.rsi<45)add(8,'RSI روزانه '+x.rsi.toFixed(0)+' (ناحیه ارزان‌تر)');
  else if(x.rsi>75)add(-18,'RSI روزانه '+x.rsi.toFixed(0)+' (اشباع خرید)؛ عجله نکن');
  else if(x.rsi>65)add(-8,'RSI روزانه '+x.rsi.toFixed(0)+' (گران‌تر از معمول)');
  else reasons.push('⚪ RSI روزانه '+x.rsi.toFixed(0)+' (خنثی)')}
 if(x.emaTrend!=null){if(x.emaTrend>0)add(8,'روند EMA صعودی است (قیمت بالای EMA50)');
  else add(-6,'روند EMA نزولی است (قیمت زیر EMA50)؛ پله کوچک‌تر منطقی‌تر است')}
 if(x.athDist!=null){if(x.athDist<-50)add(12,'قیمت '+Math.abs(x.athDist).toFixed(0)+'٪ زیر سقف تاریخی است');
  else if(x.athDist<-25)add(6,'قیمت '+Math.abs(x.athDist).toFixed(0)+'٪ زیر سقف تاریخی است');
  else if(x.athDist>-8)add(-12,'قیمت نزدیک سقف تاریخی است ('+Math.abs(x.athDist).toFixed(0)+'٪ زیر سقف)')}
 if(x.nearSupport)add(8,'قیمت نزدیک حمایت اخیر است');
 if(x.volatility!=null&&x.volatility>6)add(-8,'نوسان روزانه بالاست ('+x.volatility.toFixed(1)+'٪)؛ ریسک حرکت تند هست');
 if(x.fear!=null){if(x.fear<25)add(12,'ترس شدید بازار ('+x.fear+'/100)؛ تاریخی ناحیه انباشت');
  else if(x.fear<45)add(5,'بازار در ترس است ('+x.fear+'/100)');
  else if(x.fear>80)add(-14,'طمع شدید ('+x.fear+'/100)؛ مراقب خرید در هیجان باش');
  else if(x.fear>65)add(-6,'بازار در طمع است ('+x.fear+'/100)')}
 if(x.mvrv!=null){if(x.mvrv<1)add(10,'MVRV بیت‌کوین '+x.mvrv.toFixed(2)+' (زیر ۱؛ ناحیه انباشت تاریخی)');
  else if(x.mvrv>3)add(-12,'MVRV بیت‌کوین '+x.mvrv.toFixed(2)+' (بالای ۳؛ سود تحقق‌نیافته بالا)')}
 if(x.netFlow!=null){if(x.netFlow<0)add(6,'خروج خالص بیت‌کوین از صرافی‌ها (هولد بیشتر)');
  else if(x.netFlow>5000)add(-6,'ورود سنگین بیت‌کوین به صرافی‌ها (فشار فروش بالقوه)')}
 if(x.usdtDomChg!=null){if(x.usdtDomChg>0.15)add(-6,'دامیننس تتر در حال رشد است؛ پول به سمت استیبل‌کوین می‌رود');
  else if(x.usdtDomChg<-0.15)add(6,'دامیننس تتر در حال افت است؛ پول وارد بازار می‌شود')}
 if(x.consensus!=null){if(x.consensus>=25)add(10,'سیگنال اجماعی مثبت است (+'+x.consensus+')');
  else if(x.consensus<=-25)add(-10,'سیگنال اجماعی منفی است ('+x.consensus+')')}
 score=Math.max(0,Math.min(100,Math.round(score)));
 const level=score>=65?'good':score>=40?'plan':'wait';
 const label=level==='good'?'🟢 وقت خوب DCA':level==='plan'?'🟡 طبق برنامه DCA کن':'🔴 صبر کن';
 const mult=level==='good'?1.5:level==='plan'?1:0.5;
 return{score,level,label,reasons,mult}}
function dcaSuggestedAmount(plan,timing){const base=+plan.amountUsd||0;
 const riskMult=(typeof riskProfile!=='undefined'&&riskProfile==='conservative')?0.75:
  (typeof riskProfile!=='undefined'&&riskProfile==='aggressive')?1.25:1;
 let amt=base*timing.mult*riskMult;
 const remain=(+plan.budget||0)>0?Math.max(0,plan.budget-dcaSpent(plan)):Infinity;
 return Math.max(0,Math.min(amt,remain))}
function populateDcaCoins(){const sel=$('dcaCoin');if(!sel)return;const cur=sel.value;
 if(coins.length)sel.innerHTML=coins.slice(0,120).map(c=>'<option value="'+c.symbol.toUpperCase()+'">'+c.name+' ('+c.symbol.toUpperCase()+')</option>').join('');
 if(cur)sel.value=cur;
 const d=$('dcaStart');if(d&&!d.value)d.value=new Date().toISOString().slice(0,10)}
function addDcaPlan(){const sym=$('dcaCoin').value,amt=parseFloat($('dcaAmount').value),
 unit=$('dcaUnit').value,budget=parseFloat($('dcaBudget').value)||0,start=$('dcaStart').value;
 let freqDays=parseInt($('dcaFreq').value);
 if($('dcaFreq').value==='custom')freqDays=parseInt($('dcaCustomDays').value);
 if(!sym||!(amt>0)||!(freqDays>0))return toast('ارز، مبلغ هر پله و تناوب را کامل وارد کن');
 let amountUsd=amt;
 if(unit==='toman'){if(!usdtToman)return toast('نرخ تتر هنوز دریافت نشده؛ چند لحظه دیگر تلاش کن');
  amountUsd=amt/usdtToman}
 dcaPlans.unshift({id:'dca'+Date.now(),sym,amountUsd,unit,amountInput:amt,freqDays,budget,
  start:start||new Date().toISOString().slice(0,10),createdAt:Date.now(),buys:[],skips:0,
  snoozeUntil:0,lastAlarmDue:0,active:true});
 saveDcaPlans();renderDcaPlans();checkDcaAlarms(true);
 toast('🪜 برنامه DCA '+sym+' ساخته شد')}
function delDcaPlan(id){dcaPlans=dcaPlans.filter(p=>p.id!==id);saveDcaPlans();renderDcaPlans()}
function dcaMarkBought(id,paperBuy){const p=dcaPlans.find(x=>x.id===id);if(!p)return;
 const c=coins.find(x=>x.symbol.toUpperCase()===p.sym);
 const price=c?c.current_price:null;if(!price)return toast('قیمت '+p.sym+' در دسترس نیست');
 const timing=p._timing||dcaTimingScore({});
 const amt=dcaSuggestedAmount(p,timing);
 if(!(amt>0))return toast('بودجه این برنامه تمام شده است');
 p.buys=p.buys||[];p.buys.push({t:Date.now(),usd:amt,price,qty:amt/price,paper:!!paperBuy});
 p.snoozeUntil=0;saveDcaPlans();
 if(paperBuy&&typeof paperApply==='function'){
  const r=paperApply(paper,'buy',p.sym,amt,price);savePaper();
  toast(r.ok?'🧪 خرید آزمایشی DCA ثبت شد: '+money(amt)+' '+p.sym:'⚠️ '+r.msg)}
 else toast('✅ خرید DCA ثبت شد: '+money(amt)+' '+p.sym+' با قیمت '+money(price));
 renderDcaPlans()}
function dcaSnooze(id){const p=dcaPlans.find(x=>x.id===id);if(!p)return;
 p.snoozeUntil=Date.now()+864e5;saveDcaPlans();renderDcaPlans();toast('⏰ یادآوری DCA یک روز عقب افتاد')}
function dcaSkip(id){const p=dcaPlans.find(x=>x.id===id);if(!p)return;
 p.skips=(p.skips||0)+1;p.snoozeUntil=0;saveDcaPlans();renderDcaPlans();toast('⏭️ این پله DCA رد شد')}
function dcaPerformance(p){const buys=p.buys||[];if(!buys.length)return null;
 const spent=dcaSpent(p),qty=buys.reduce((a,b)=>a+(+b.qty||0),0);
 const c=coins.find(x=>x.symbol.toUpperCase()===p.sym);const price=c?c.current_price:null;
 const value=price!=null?qty*price:null;
 const lumpQty=buys[0].price?spent/buys[0].price:0;
 const lumpValue=price!=null?lumpQty*price:null;
 return{spent,qty,avg:qty?spent/qty:null,value,pl:value!=null?value-spent:null,
  lumpValue,vsLump:(value!=null&&lumpValue!=null)?value-lumpValue:null}}
async function dcaTimingFor(p){const c=coins.find(x=>x.symbol.toUpperCase()===p.sym);
 const x={fear:fearVal};
 if(c){x.athDist=c.ath_change_percentage!=null?c.ath_change_percentage:null;
  x.volatility=Math.abs(c.price_change_percentage_24h_in_currency||0);
  try{const cons=consensusSignal(c);x.consensus=cons.score}catch(e){}}
 try{if(typeof usdtDomData==='function'){const ud=usdtDomData();if(ud)x.usdtDomChg=ud.chg24}}catch(e){}
 try{const kl=await getKlines(p.sym,'1d',220);
  if(kl&&kl.closes&&kl.closes.length>60){
   const closes=kl.closes;
   if(typeof rsi==='function')x.rsi=rsi(closes,14);
   const ema=(arr,n)=>{const k=2/(n+1);let e=arr[0];for(let i=1;i<arr.length;i++)e=arr[i]*k+e*(1-k);return e};
   x.emaTrend=closes[closes.length-1]>ema(closes.slice(-120),50)?1:-1;
   const lows=kl.lows||closes;const support=Math.min(...lows.slice(-30));
   const price=closes[closes.length-1];
   x.nearSupport=support>0&&price/support<1.05;
  }}catch(e){}
 try{const oc=await loadOnchain(false,null);
  if(oc){x.mvrv=oc.mvrv;x.netFlow=oc.netFlow}}catch(e){}
 return dcaTimingScore(x)}
async function renderDcaPlans(){const el=$('dcaPlans');const sum=$('dcaSpotSummary');
 if(sum)sum.innerHTML=dcaPlans.length?'<p class="small">🪜 '+dcaPlans.length+' برنامه DCA فعال داری؛ نزدیک‌ترین پله: '+
  new Date(Math.min(...dcaPlans.map(p=>dcaNextDue(p)))).toLocaleString('fa-IR')+'</p>':'';
 if(!el)return;
 if(!dcaPlans.length){el.innerHTML='<div class="favEmpty">🪜 هنوز برنامه DCA نداری؛ اولین برنامه‌ات را بالا بساز.</div>';return}
 el.innerHTML=dcaPlans.map(p=>{const due=dcaNextDue(p),spent=dcaSpent(p),perf=dcaPerformance(p);
  const remain=p.budget>0?Math.max(0,p.budget-spent):null;
  return '<div class="alertItem"><span><b>🪜 DCA '+p.sym+'</b> · هر '+dcaFreqDays(p)+' روز · پله پایه '+money(p.amountUsd)+
  (usdtToman?' ('+fmt(p.amountUsd*usdtToman,0)+' تومان)':'')+'<br><span class="small">'+
  'پله بعدی: <b>'+new Date(due).toLocaleString('fa-IR')+'</b>'+(due<=Date.now()?' ⏰ <b>الان وقت DCA هست</b>':'')+
  '<br>خرج‌شده: '+money(spent)+(p.budget>0?' از بودجه '+money(p.budget)+' · مانده '+money(remain):'')+
  ' · تعداد پله خرید: '+(p.buys||[]).length+
  (perf?'<br>میانگین خرید: '+money(perf.avg)+' · ارزش فعلی: '+money(perf.value)+
   ' · سود/ضرر: <b class="'+cls(perf.pl||0)+'">'+(perf.pl>=0?'+':'')+money(perf.pl)+'</b>'+
   '<br>مقایسه با خرید یکجا در روز اول: DCA '+(perf.vsLump>=0?money(perf.vsLump)+' جلوتر است ✅':money(-perf.vsLump)+' عقب‌تر است'):'')+
  '</span><div id="dcaTiming-'+p.id+'"><span class="small">در حال محاسبه امتیاز زمان‌بندی…</span></div></span>'+
  '<span><button onclick="dcaMarkBought(\''+p.id+'\',false)">✅ خریدم</button> '+
  '<button onclick="dcaMarkBought(\''+p.id+'\',true)">🧪 خرید آزمایشی</button> '+
  '<button onclick="dcaSnooze(\''+p.id+'\')">⏰ فردا یادآوری کن</button> '+
  '<button onclick="dcaSkip(\''+p.id+'\')">⏭️ رد کن</button> '+
  '<button onclick="delDcaPlan(\''+p.id+'\')">حذف</button></span></div>'}).join('');
 for(const p of dcaPlans){try{const t=await dcaTimingFor(p);p._timing=t;
  const box=$('dcaTiming-'+p.id);
  if(box)box.innerHTML='<div class="toolOut">'+t.label+' · امتیاز زمان‌بندی <b>'+t.score+'/100</b>'+
   '<br>مبلغ پیشنهادی این پله: <b>'+money(dcaSuggestedAmount(p,t))+'</b>'+
   (usdtToman?' ('+fmt(dcaSuggestedAmount(p,t)*usdtToman,0)+' تومان)':'')+
   '<br>'+t.reasons.map(r=>'<span class="small">'+r+'</span>').join('<br>')+'</div>';
 }catch(e){}}}
async function checkDcaAlarms(force){if(locked||!dcaPlans.length)return;
 for(const p of dcaPlans){const due=dcaNextDue(p);
  if(due<=Date.now()&&p.lastAlarmDue!==due){
   const t=await dcaTimingFor(p);p._timing=t;p.lastAlarmDue=due;saveDcaPlans();
   const c=coins.find(x=>x.symbol.toUpperCase()===p.sym);
   deliverAlarm({kind:'buy',symbol:p.sym,coinId:c?c.id:null,price:c?c.current_price:null,
    title:'🪜 الان وقت DCA هست: '+p.sym+' · '+t.label,
    body:'نوبت پله DCA '+p.sym+' رسید. امتیاز زمان‌بندی: '+t.score+'/100 ('+t.label+')'+
     '\nمبلغ پیشنهادی: '+money(dcaSuggestedAmount(p,t))+
     (usdtToman?' ('+fmt(dcaSuggestedAmount(p,t)*usdtToman,0)+' تومان)':'')+
     '\n'+t.reasons.slice(0,4).join('\n')+
     '\nدر بخش DCA هوشمند می‌توانی «خریدم»، خرید آزمایشی، تعویق یا رد کردن را بزنی. سود تضمینی نیست.'});
  }}}

// ----- راه‌اندازی نسخه ۳٫۰ -----
savePortfolios();saveGoals();saveDcaPlans();
const _gotoTabV30=gotoTab;
gotoTab=function(name){_gotoTabV30(name);
 if(name==='portfolio')renderPfManager();
 if(name==='signals'){const sEl=$('dcaSpotSummary');
  if(sEl)sEl.innerHTML=dcaPlans.length?'<p class="small">🪜 '+dcaPlans.length+' برنامه DCA فعال داری.</p>':''}};
setTimeout(()=>{checkGoalReminders();checkDcaAlarms(false)},8000);
setInterval(()=>{if(!document.hidden){checkGoalReminders();checkDcaAlarms(false)}},60000);

// ===== نسخه ۳٫۱: شبکه آیکونی همه بخش‌ها + دسترسی سریع + اخیرها =====
const FEATURE_CATS=[
 ['market','📊 بازار و سیگنال'],['trade','🎯 فیوچرز و معامله'],['mine','⭐ دارایی و ابزار من'],
 ['data','🐋 داده پیشرفته'],['security','🛡️ امنیت'],['learn','🎓 آموزش و برنامه']];
const FEATURES=[
 ['market','🪙','بازار اسپات','market','قیمت ارزها spot'],
 ['signals','🚦','سیگنال اسپات','market','خرید فروش'],
 ['pumpdump','🚨','پامپ و دامپ','market','هشدار'],
 ['hot','🔥','داغ‌ترین‌ها','market','رشد ریزش'],
 ['charts','📊','TOTAL و دامیننس','market','نمودار'],
 ['heatmap','🗺️','نقشه حرارتی','market','هیت‌مپ'],
 ['screener','🔎','اسکرینر ارزها','market','فیلتر'],
 ['daily','📰','خلاصه روزانه','market','گزارش صبح'],
 ['orderbook','📚','دفتر سفارش','market','دیوار خرید فروش'],
 ['corr','🔗','همبستگی با BTC','market','کورلیشن'],
 ['tether','💵','نرخ تتر ایران','market','دلار تومان'],
 ['futures','🎯','فیوچرز و تستی','trade','لانگ شورت اهرم'],
 ['paper','🧪','معامله آزمایشی','trade','پول مجازی اسپات'],
 ['bots','🤖','ربات DCA و گرید','trade','شبیه‌ساز'],
 ['dca','🪜','DCA هوشمند','trade','خرید پله‌ای'],
 ['backtest','📈','بک‌تست استراتژی','trade','آزمون گذشته'],
 ['liqmap','🗺️','نقشه لیکویید','trade','فیوچرز تقریبی'],
 ['favs','⭐','علاقه‌مندی‌ها','mine','نشانه‌دار'],
 ['portfolio','💼','پورتفوی','mine','دارایی حد ضرر سود'],
 ['alerts','🔔','آلارم‌ها','mine','هشدار تاریخچه'],
 ['tools','🧮','ابزار و ماشین‌حساب','mine','تبدیل ریسک'],
 ['journal','📓','ژورنال معاملات','mine','ثبت سود زیان'],
 ['wallets','👛','ردیابی کیف پول','mine','نهنگ آدرس'],
 ['watchgroups','👥','گروه دیده‌بان','mine','دسته‌بندی'],
 ['taxfee','🧾','مالیات و کارمزد','mine','هزینه معامله'],
 ['mining','⛏️','ماینینگ و استیکینگ','mine','سود استخراج'],
 ['goals','🎯','هدف پس‌انداز','mine','سرمایه‌گذاری'],
 ['airdrops','🎁','ایردراپ معتبر','mine','آموزش جایزه'],
 ['whales','🐋','معاملات نهنگی','data','خرید فروش بزرگ'],
 ['pools','💧','استخر نقدینگی','data','dex'],
 ['arb','🔀','آربیتراژ','data','اختلاف قیمت'],
 ['yield','💰','وام و سود','data','استیکینگ apy'],
 ['news','🗞️','اخبار بازار','data','خبر'],
 ['econ','🇺🇸','داده‌های اقتصادی آمریکا','data','cpi fomc nfp تورم اشتغال فدرال رزرو نرخ بهره اخبار اقتصاد آمریکا'],
 ['gas','⛽','کارمزد شبکه‌ها','data','گس انتقال'],
 ['events','🔓','آنلاک و رویدادها','data','توکن'],
 ['newpairs','🆕','جفت‌ارز جدید DEX','data','اسکنر'],
 ['global','🌍','بازارهای جهانی','data','بورس نفت دلار'],
 ['calendar','📅','هاوینگ و تقویم','data','بیت‌کوین'],
 ['onchain','⛓️','آنچین بیت‌کوین','data','mvrv جریان صرافی'],
 ['nft','🖼️','کف قیمت NFT','data',''],
 ['safety','🛡️','امنیت توکن','security','کانترکت هانی‌پات'],
 ['checklist','✅','چک‌لیست خرید','security','قبل خرید'],
 ['linkcheck','🎣','بررسی لینک فیشینگ','security','کلاهبرداری'],
 ['qr','📷','اسکن QR','security','کانترکت آدرس'],
 ['learn','🎓','آموزش و واژه‌نامه','learn','درس'],
 ['assistant','🎙️','دستیار صوتی','learn','صدا فارسی'],
 ['chat','🤖','دستیار متنی','learn','پرسش'],
 ['sources','ℹ️','منابع و محدودیت‌ها','learn','داده'],
 ['settings','⚙️','تنظیمات','learn','پروفایل امنیت ظاهر'],
 ['shareapp','📤','اشتراک‌گذاری برنامه','learn','ارسال apk معرفی به دیگران share'],
 ['intro','📖','معرفی برنامه','learn','درباره سازنده سعید اسعدی کاربرد شروع'],
 ['volprofile','📐','پروفایل حجم','data','poc vah val سطوح'],
 ['cycle','🌈','چرخه بیت‌کوین','data','mayer pi cycle rainbow آلت‌سیزن'],
 ['breadth','📊','پهنای بازار','data','breadth ema50'],
 ['alarmcenter','🧾','مرکز آلارم‌ها','mine','صندوق خوانده‌نشده'],
 ['datahealth','🩺','سلامت داده‌ها','learn','منابع کیفیت'],
 ['tradeplan','📋','برنامه معامله','trade','چک‌لیست ورود حد ضرر csv خروجی'],
 ['rebalance','⚖️','متعادل‌سازی پورتفوی','mine','دریفت درصد هدف خرید فروش'],
 ['crisis','🚨','مدیریت بحران','mine','ریزش پامپ چک‌لیست استیبل‌کوین پارک'],
 ['sync','🔄','همگام‌سازی دو گوشی','learn','qr کد انتقال تنظیمات پورتفوی'],
 ['caladd','🗓️','افزودن به تقویم','data','رویداد اقتصادی ایردراپ یادآوری'],
 ['fxconv','🌐','مبدل ارز و واحد','mine','دلار یورو لیر درهم تومان ساتوشی gwei طلا'],
 ['newsfa','📰','اخبار فارسی','data','ترجمه خلاصه تیتر خبر'],
 ['defillama','🦙','دیفای‌لاما','data','defillama tvl پروتکل زنجیره استیبل‌کوین پل هک کارمزد حجم dex'],
 ['walletguide','👛','کیف پول‌های معتبر','security','wallet ledger trezor trust metamask phantom rabby bluewallet electrum tonkeeper safepal دانلود کیف‌پول سخت‌افزاری بیت‌کوین']];
const FEAT_BY_TAB={};FEATURES.forEach(f=>FEAT_BY_TAB[f[0]]={tab:f[0],icon:f[1],label:f[2],cat:f[3],kw:f[4]||''});
function featLs(k,d){try{const v=JSON.parse(localStorage.getItem(k)||'null');return Array.isArray(v)?v:d}catch(e){return d}}
let pinnedFeats=featLs('pinnedFeats',['signals','futures','airdrops','dca','alerts','econ']);
let recentFeats=featLs('recentFeats',[]);
function saveFeatPrefs(){lsSet('pinnedFeats',pinnedFeats);lsSet('recentFeats',recentFeats)}
function togglePinFeat(tab,ev){if(ev)ev.stopPropagation();
 if(pinnedFeats.includes(tab)){pinnedFeats=pinnedFeats.filter(x=>x!==tab);toast('📌 سنجاق «'+FEAT_BY_TAB[tab].label+'» برداشته شد')}
 else{pinnedFeats=[tab,...pinnedFeats].slice(0,12);toast('⭐ «'+FEAT_BY_TAB[tab].label+'» به دسترسی سریع سنجاق شد')}
 saveFeatPrefs();renderFeatureMenu(($('featSearch')||{}).value||'');renderQuickStrip()}
function recordRecentFeature(tab){if(!FEAT_BY_TAB[tab]||tab==='menu')return;
 recentFeats=[tab,...recentFeats.filter(x=>x!==tab)].slice(0,8);saveFeatPrefs();renderQuickStrip()}
function featCardHtml(f){const pin=pinnedFeats.includes(f.tab);
 return '<button class="featCard" onclick="gotoTab(\''+f.tab+'\')" aria-label="'+f.label+'">'+
 '<span class="pinBtn'+(pin?' on':'')+'" role="button" aria-label="سنجاق" onclick="togglePinFeat(\''+f.tab+'\',event)">'+(pin?'⭐':'☆')+'</span>'+
 '<span class="fi">'+f.icon+'</span><span class="fl">'+f.label+'</span></button>'}
function renderFeatureMenu(q){const el=$('featMenu');if(!el)return;
 q=String(q||'').trim().toLowerCase();
 const match=f=>!q||(f.label+' '+f.kw+' '+f.tab).toLowerCase().includes(q);
 let h='';
 if(!q){
  const pins=pinnedFeats.map(t=>FEAT_BY_TAB[t]).filter(Boolean);
  h+='<div class="card"><h3>⭐ دسترسی سریع من</h3>'+(pins.length?
   '<div class="featGrid">'+pins.map(featCardHtml).join('')+'</div>':
   '<div class="featEmpty">هنوز چیزی سنجاق نکرده‌ای؛ روی ☆ بالای هر کارت بزن.</div>')+'</div>';
  const rec=recentFeats.map(t=>FEAT_BY_TAB[t]).filter(Boolean);
  if(rec.length)h+='<div class="card"><h3>🕘 اخیراً استفاده‌شده</h3><div class="featGrid">'+rec.map(featCardHtml).join('')+'</div></div>';
 }
 let any=false;
 FEATURE_CATS.forEach(c=>{const items=FEATURES.filter(f=>f[3]===c[0]).map(f=>FEAT_BY_TAB[f[0]]).filter(match);
  if(items.length){any=true;h+='<div class="card"><h3>'+c[1]+'</h3><div class="featGrid">'+items.map(featCardHtml).join('')+'</div></div>'}});
 if(!any)h+='<div class="card"><div class="featEmpty">🔍 بخشی با این اسم پیدا نشد؛ کلمه دیگری امتحان کن.</div></div>';
 el.innerHTML=h}
function renderQuickStrip(){const el=$('quickStrip');if(!el)return;
 const seen=new Set(),items=[];
 [...pinnedFeats,...recentFeats].forEach(t=>{if(FEAT_BY_TAB[t]&&!seen.has(t)){seen.add(t);items.push(FEAT_BY_TAB[t])}});
 el.innerHTML=items.slice(0,12).map(f=>'<button class="quickItem" onclick="gotoTab(\''+f.tab+'\')"><span class="fi">'+f.icon+'</span><span class="fl">'+f.label+'</span></button>').join('')+
 '<button class="quickItem" onclick="gotoTab(\'menu\')"><span class="fi">🧭</span><span class="fl">همه بخش‌ها</span></button>'}
const _gotoTabV31=gotoTab;
gotoTab=function(name){_gotoTabV31(name);recordRecentFeature(name);if(name==='menu')renderFeatureMenu(($('featSearch')||{}).value||'')};
renderQuickStrip();renderFeatureMenu('');

// ===== نسخه ۳٫۱ (ادامه): ابزارهای حرفه‌ای =====
function volumeProfile(closes,vols,bins){bins=bins||24;
 if(!closes||closes.length<10)return null;
 const lo=Math.min(...closes),hi=Math.max(...closes),w=(hi-lo)/bins||1;
 const rows=Array.from({length:bins},(_,i)=>({lo:lo+i*w,hi:lo+(i+1)*w,vol:0}));
 closes.forEach((c,i)=>{let b=Math.floor((c-lo)/w);if(b>=bins)b=bins-1;if(b<0)b=0;rows[b].vol+=vols[i]||0});
 const total=rows.reduce((a,r)=>a+r.vol,0)||1;
 let poc=rows[0];rows.forEach(r=>{if(r.vol>poc.vol)poc=r});
 const sorted=[...rows].sort((a,b)=>b.vol-a.vol);let acc=0;const va=[];
 for(const r of sorted){va.push(r);acc+=r.vol;if(acc>=total*0.7)break}
 const vah=Math.max(...va.map(r=>r.hi)),val=Math.min(...va.map(r=>r.lo));
 return{rows,poc:(poc.lo+poc.hi)/2,vah,val,total}}
async function loadVolProfile(btn){const sym=($('vpCoin')||{}).value||'BTC',tf=($('vpTf')||{}).value||'4h';
 const out=$('vpOut');out.innerHTML='<div class="loading">در حال دریافت کندل '+sym+'…</div>';
 try{const k=await getKlines(sym,tf,200);const vp=volumeProfile(k.closes,k.vols,24);
  if(!vp)throw new Error('کم');
  const price=k.closes[k.closes.length-1],mx=Math.max(...vp.rows.map(r=>r.vol))||1;
  out.innerHTML='<div class="row"><span>قیمت فعلی</span><b>'+money(price)+'</b></div>'+
  '<div class="row"><span>🎯 POC پرحجم‌ترین قیمت</span><b>'+money(vp.poc)+' ('+pct((vp.poc-price)/price*100)+')</b></div>'+
  '<div class="row"><span>🔺 VAH سقف ناحیه ارزش</span><b>'+money(vp.vah)+'</b></div>'+
  '<div class="row"><span>🔻 VAL کف ناحیه ارزش</span><b>'+money(vp.val)+'</b></div>'+
  '<p class="small">'+(price>vp.vah?'قیمت بالای ناحیه ارزش است؛ مومنتوم قوی ولی ریسک برگشت به POC هست.':price<vp.val?'قیمت زیر ناحیه ارزش است؛ فروشنده‌ها غالب‌اند تا برگشت بالای VAL.':'قیمت داخل ناحیه ارزش است؛ POC مثل آهن‌ربا عمل می‌کند.')+' منبع کندل: '+k.src+'</p>'+
  [...vp.rows].reverse().map(r=>'<div class="row"><span dir="ltr">'+money(r.lo)+'</span><span style="flex:1;margin:0 8px;background:var(--line2);border-radius:6px;height:12px;overflow:hidden"><span style="display:block;height:100%;width:'+Math.round(r.vol/mx*100)+'%;background:'+(Math.abs((r.lo+r.hi)/2-vp.poc)<(r.hi-r.lo)?'#f5b50a':'var(--accent)')+'"></span></span><b>'+fmt(r.vol/vp.total*100,1)+'٪</b></div>').join('');
 }catch(e){out.innerHTML='<div class="warnBox">⚠️ کندل '+sym+' دریافت نشد؛ اینترنت/VPN یا ارز دیگری را امتحان کن.</div>'}}
function smaLast(a,n){if(!a||a.length<n)return null;const x=a.slice(-n);return x.reduce((p,c)=>p+c,0)/n}
function mayerMultiple(closes){const m=smaLast(closes,200);return m?closes[closes.length-1]/m:null}
function piCycle(closes){const a=smaLast(closes,111),b=smaLast(closes,350);
 return(a&&b)?{ma111:a,ma350x2:b*2,ratio:a/(b*2)}:null}
function rainbowZone(mayer){if(mayer==null)return'—';
 return mayer<0.8?'🔵 ناحیه خرید تاریخی':mayer<1?'🟢 ارزان':mayer<1.4?'🟡 متعادل':mayer<2?'🟠 گران':mayer<2.4?'🔴 حباب نزدیک':'🟣 حباب شدید'}
function altSeasonIndex(list,btc7){const alts=list.filter(c=>c.symbol.toUpperCase()!=='BTC'&&c.price_change_percentage_7d_in_currency!=null).slice(0,50);
 if(!alts.length||btc7==null)return null;
 return Math.round(alts.filter(c=>c.price_change_percentage_7d_in_currency>btc7).length/alts.length*100)}
async function loadCycle(btn){const out=$('cycleOut');out.innerHTML='<div class="loading">در حال دریافت کندل روزانه بیت‌کوین…</div>';
 try{const k=await getKlines('BTC','1d',500);const closes=k.closes,price=closes[closes.length-1];
  const mayer=mayerMultiple(closes),pi=piCycle(closes);
  const btc=coins.find(c=>c.symbol.toUpperCase()==='BTC');
  const alt=altSeasonIndex(coins,btc?btc.price_change_percentage_7d_in_currency:null);
  out.innerHTML=
  '<div class="row"><span>قیمت بیت‌کوین</span><b>'+money(price)+'</b></div>'+
  '<div class="row"><span>📏 Mayer Multiple (قیمت ÷ میانگین ۲۰۰ روزه)</span><b>'+(mayer?fmt(mayer,2):'داده کافی نیست')+'</b></div>'+
  '<div class="row"><span>🌈 ناحیه رنگین‌کمانی (تقریبی)</span><b>'+rainbowZone(mayer)+'</b></div>'+
  '<div class="row"><span>🥧 Pi Cycle Top (تقریبی)</span><b>'+(pi?('نسبت '+fmt(pi.ratio,3)+(pi.ratio>=1?' 🔴 ناحیه سقف تاریخی':' 🟢 زیر ناحیه سقف')):'داده کافی نیست (۳۵۰ روز لازم است)')+'</b></div>'+
  '<div class="row"><span>🌱 شاخص آلت‌سیزن (تقریبی ۷ روزه)</span><b>'+(alt==null?'داده کافی نیست':alt+' از ۱۰۰ '+(alt>=75?'🟢 فصل آلت‌کوین':alt<=25?'🟠 فصل بیت‌کوین':'🟡 متعادل'))+'</b></div>'+
  '<p class="small">منبع کندل: '+k.src+' · '+closes.length+' روز. این مدل‌ها چرخه‌های گذشته را توصیف می‌کنند و سقف/کف آینده را تضمین نمی‌کنند؛ آلت‌سیزن اینجا تقریب ۷ روزه است، نه شاخص رسمی ۹۰ روزه.</p>';
 }catch(e){out.innerHTML='<div class="warnBox">⚠️ کندل روزانه بیت‌کوین دریافت نشد؛ اینترنت/VPN را بررسی کن.</div>'}}
function breadthStats(list){const rows=list.filter(c=>c.price_change_percentage_24h_in_currency!=null);
 const adv=rows.filter(c=>c.price_change_percentage_24h_in_currency>0).length;
 const dec=rows.length-adv;
 const hi=list.filter(c=>c.ath_change_percentage!=null&&c.ath_change_percentage>-3).length;
 const lo=list.filter(c=>c.atl_change_percentage!=null&&c.atl_change_percentage<30).length;
 return{total:rows.length,adv,dec,advPct:rows.length?Math.round(adv/rows.length*100):0,nearAth:hi,nearAtl:lo}}
async function loadBreadth(btn){const out=$('breadthOut');out.innerHTML='<div class="loading">در حال محاسبه پهنای بازار…</div>';
 if(!coins.length){out.innerHTML='<div class="warnBox">⚠️ داده بازار هنوز نیامده؛ اول بروزرسانی کن.</div>';return}
 const b=breadthStats(coins);
 let emaTxt='در حال نمونه‌گیری EMA50…';
 out.innerHTML='<div class="row"><span>🟢 ارزهای مثبت ۲۴ ساعته</span><b>'+b.adv+' از '+b.total+' ('+b.advPct+'٪)</b></div>'+
 '<div class="row"><span>🔴 ارزهای منفی ۲۴ ساعته</span><b>'+b.dec+'</b></div>'+
 '<div class="row"><span>🏔️ نزدیک سقف تاریخی (کمتر از ۳٪ فاصله)</span><b>'+b.nearAth+' ارز</b></div>'+
 '<div class="row"><span>🕳️ نزدیک کف تاریخی (تقریبی)</span><b>'+b.nearAtl+' ارز</b></div>'+
 '<div class="row"><span>📈 بالای EMA50 روزانه (نمونه ۲۰ ارز برتر)</span><b id="breadthEma">'+emaTxt+'</b></div>'+
 '<p class="small">'+(b.advPct>=65?'🟢 پهنای بازار قوی است؛ رشد گسترده است نه فقط چند ارز.':b.advPct<=35?'🔴 پهنای بازار ضعیف است؛ بیشتر ارزها در ریزش‌اند، محتاط باش.':'🟡 پهنای بازار متعادل/خنثی است.')+'</p>';
 try{const top=coins.slice(0,20);
  const rs=await Promise.allSettled(top.map(c=>getKlines(c.symbol.toUpperCase(),'1d',80)));
  let ok=0,above=0;rs.forEach((r,i)=>{if(r.status==='fulfilled'){ok++;const e=ema(r.value.closes,50).pop();
   if(r.value.closes[r.value.closes.length-1]>e)above++}});
  const el=$('breadthEma');if(el)el.textContent=ok?above+' از '+ok+' ('+Math.round(above/ok*100)+'٪)':'داده کندل کافی نیست';
 }catch(e){}}
let alarmCenterFilter='all';
function setAlarmCenterFilter(f){alarmCenterFilter=f;
 document.querySelectorAll('[data-acf]').forEach(b=>b.classList.toggle('on',b.dataset.acf===f));renderAlarmCenter()}
function alarmReadSet(){return new Set(featLs('alarmRead',[]))}
function renderAlarmCenter(){const el=$('alarmCenter');if(!el)return;
 const read=alarmReadSet();
 const icons={buy:'🟢',sell:'🔴',pump:'🚀',dump:'📉',manual:'🔔',econ:'🇺🇸',whale:'🐋',daily:'📰',test:'🧪'};
 let rows=alarmHistory.map((h,i)=>({...h,_i:i,_read:read.has(h.t+'_'+i)}));
 if(alarmCenterFilter==='unread')rows=rows.filter(r=>!r._read);
 else if(alarmCenterFilter==='pump')rows=rows.filter(r=>r.kind==='pump'||r.kind==='dump');
 else if(alarmCenterFilter!=='all')rows=rows.filter(r=>r.kind===alarmCenterFilter);
 const unread=alarmHistory.filter((h,i)=>!read.has(h.t+'_'+i)).length;
 el.innerHTML='<p class="small">📬 '+alarmHistory.length+' آلارم · <b>'+unread+' خوانده‌نشده</b></p>'+
 (rows.length?rows.map(r=>'<div class="histItem" style="'+(r._read?'opacity:.55':'border:1px solid var(--accent);border-radius:14px;padding:8px')+'" onclick="markAlarmRead('+r._i+')"><div class="hi">'+(icons[r.kind]||'🔔')+'</div><div class="hb"><b>'+r.title+'</b>'+(r._read?'':' <span class="badge buy">جدید</span>')+'<br>'+String(r.body||'').replace(/\n/g,'<br>')+'<div class="ht">'+new Date(r.t).toLocaleString('fa-IR')+'</div></div></div>').join('')
 :'<div class="featEmpty">📭 در این فیلتر آلارمی نیست.</div>')}
function markAlarmRead(i){const read=alarmReadSet();const h=alarmHistory[i];if(!h)return;
 read.add(h.t+'_'+i);lsSet('alarmRead',[...read].slice(-200));renderAlarmCenter()}
function markAllAlarmsRead(){lsSet('alarmRead',alarmHistory.map((h,i)=>h.t+'_'+i));renderAlarmCenter();toast('✅ همه آلارم‌ها خوانده‌شده شدند')}
const HEALTH_SOURCES=[
 ['CoinGecko (قیمت بازار)','https://api.coingecko.com/api/v3/ping'],
 ['Binance (کندل/فیوچرز)','https://api.binance.com/api/v3/ping'],
 ['OKX (کندل/دفتر سفارش)','https://www.okx.com/api/v5/public/time'],
 ['Nobitex (تتر تومان)','https://api.nobitex.ir/v2/orderbook/USDTIRT'],
 ['DexScreener (DEX)','https://api.dexscreener.com/latest/dex/search?q=BTC'],
 ['DefiLlama (وام و سود)','https://yields.llama.fi/pools'],
 ['DefiLlama (TVL و پروتکل‌ها)','https://api.llama.fi/v2/chains']];
function dataQualityScore(results){if(!results.length)return 0;
 return Math.round(results.filter(r=>r.ok).length/results.length*100)}
async function loadDataHealth(btn){const out=$('healthOut');out.innerHTML='<div class="loading">در حال بررسی منابع…</div>';
 const results=await Promise.all(HEALTH_SOURCES.map(async ([name,url])=>{const t0=Date.now();
  try{await fj(url,8000);return{name,ok:true,ms:Date.now()-t0}}catch(e){return{name,ok:false,ms:Date.now()-t0}}}));
 const score=dataQualityScore(results);window.__dataQuality=score;
 lsSet('dataQuality',{score,t:Date.now()});
 out.innerHTML='<div class="row"><span>🩺 امتیاز کیفیت داده</span><b>'+score+' از ۱۰۰ '+(score>=80?'🟢 عالی':score>=50?'🟡 متوسط':'🔴 ضعیف')+'</b></div>'+
 results.map(r=>'<div class="row"><span>'+(r.ok?'🟢':'🔴')+' '+r.name+'</span><b>'+(r.ok?('زنده · '+fmt(r.ms,0)+'ms'):'قطع/مسدود')+'</b></div>').join('')+
 '<p class="small">آخرین بررسی: '+new Date().toLocaleString('fa-IR')+' · اگر امتیاز زیر ۷۰ باشد، اطمینان سیگنال‌ها خودکار کمتر می‌شود تا با داده ناقص سیگنال قوی ندهد. قطع بودن Binance در ایران بدون VPN طبیعی است و منابع جایگزین استفاده می‌شوند.</p>'}
const TP_CHECKS=['روند تایم‌فریم بالاتر هم‌جهت است','نزدیک حمایت/مقاومت مهم ورود می‌کنم','حجم و نقدینگی کافی است','خبر/رویداد مهم پیش رو نیست','حد ضرر را قبل از ورود مشخص کرده‌ام','حجم موقعیت با ریسک‌پذیری من می‌خواند','اگر حد ضرر زده شد بدون تردید خارج می‌شوم'];
function renderTpChecks(){const el=$('tpChecks');if(!el)return;
 el.innerHTML=TP_CHECKS.map((c,i)=>'<div class="chkRow"><span>'+c+'</span><input type="checkbox" id="tpChk'+i+'"></div>').join('')}
function tradePlanCalc(dir,entry,stop,target,capital,riskPct){
 const riskPer=Math.abs(entry-stop),rewardPer=Math.abs(target-entry);
 if(!entry||!riskPer||!rewardPer)return null;
 const rr=rewardPer/riskPer,riskUsd=capital*riskPct/100;
 const qty=riskUsd/riskPer,posUsd=qty*entry;
 return{rr,riskUsd,qty,posUsd,profitUsd:qty*rewardPer,
  stopPct:riskPer/entry*100,targetPct:rewardPer/entry*100}}
let tradePlans=featLs('tradePlans',[]);
function calcTradePlan(){const sym=(($('tpSym')||{}).value||'').toUpperCase().trim()||'—';
 const dir=$('tpDir').value,entry=parseFloat($('tpEntry').value),stop=parseFloat($('tpStop').value),
 target=parseFloat($('tpTarget').value),capital=parseFloat($('tpCapital').value)||0,risk=parseFloat($('tpRisk').value)||1;
 const done=TP_CHECKS.filter((_,i)=>($('tpChk'+i)||{}).checked).length;
 const c=tradePlanCalc(dir,entry,stop,target,capital,risk);
 const out=$('tpOut');
 if(!c){out.innerHTML='<div class="warnBox">⚠️ ورود، حد ضرر و هدف را درست وارد کن (حد ضرر و هدف نباید برابر ورود باشند).</div>';return}
 const warn=(dir==='long'&&(stop>=entry||target<=entry))||(dir==='short'&&(stop<=entry||target>=entry));
 const plan={id:Date.now(),sym,dir,entry,stop,target,capital,risk,rr:c.rr,checks:done+'/'+TP_CHECKS.length};
 tradePlans=[plan,...tradePlans].slice(0,30);lsSet('tradePlans',tradePlans);
 const txt='📋 برنامه معامله '+sym+' ('+(dir==='long'?'خرید/لانگ':'فروش/شورت')+')\nورود: '+money(entry)+' · حد ضرر: '+money(stop)+' ('+fmt(c.stopPct,2)+'٪) · هدف: '+money(target)+' ('+fmt(c.targetPct,2)+'٪)\nنسبت سود به زیان: ۱ به '+fmt(c.rr,2)+'\nحجم موقعیت: '+money(c.posUsd)+' ('+fmt(c.qty,6)+' واحد) · ریسک: '+money(c.riskUsd)+' · سود هدف: '+money(c.profitUsd)+'\nچک‌لیست: '+done+' از '+TP_CHECKS.length+'\nسیگنال قطعی نیست؛ حد ضرر را رعایت کن. — اپ کریپتوپالس';
 out.innerHTML=(warn?'<div class="warnBox">⚠️ جهت معامله با جای حد ضرر/هدف نمی‌خواند؛ اعداد را چک کن.</div>':'')+
 '<div class="row"><span>نسبت سود به زیان (R/R)</span><b class="'+(c.rr>=2?'up':c.rr>=1?'':'down')+'">۱ به '+fmt(c.rr,2)+(c.rr<1.5?' ⚠️ کم است':' ✅')+'</b></div>'+
 '<div class="row"><span>حجم موقعیت پیشنهادی</span><b>'+money(c.posUsd)+' ('+fmt(c.qty,6)+' '+sym+')</b></div>'+
 '<div class="row"><span>ریسک این معامله</span><b>'+money(c.riskUsd)+(usdtToman?' ('+fmt(c.riskUsd*usdtToman,0)+' تومان)':'')+'</b></div>'+
 '<div class="row"><span>سود در هدف</span><b class="up">'+money(c.profitUsd)+'</b></div>'+
 '<div class="row"><span>چک‌لیست قبل از معامله</span><b>'+done+' از '+TP_CHECKS.length+(done<TP_CHECKS.length?' ⚠️ کامل نیست':' ✅ کامل')+'</b></div>'+
 '<button class="btn" onclick="shareText('+JSON.stringify(txt).replace(/"/g,'&quot;')+')">📤 اشتراک‌گذاری برنامه</button>';
 renderTradePlans()}
function renderTradePlans(){const el=$('tpSaved');if(!el)return;
 el.innerHTML=tradePlans.length?tradePlans.map(p=>'<div class="row"><span>'+(p.dir==='long'?'🟢':'🔴')+' <b>'+p.sym+'</b> ورود '+money(p.entry)+' · ضرر '+money(p.stop)+' · هدف '+money(p.target)+'<br><span class="small">'+new Date(p.id).toLocaleString('fa-IR')+' · R/R ۱ به '+fmt(p.rr,2)+' · چک‌لیست '+p.checks+'</span></span><button onclick="delTradePlan('+p.id+')">حذف</button></div>').join('')
 :'<div class="featEmpty">هنوز برنامه‌ای ذخیره نشده.</div>'}
function delTradePlan(id){tradePlans=tradePlans.filter(p=>p.id!==id);lsSet('tradePlans',tradePlans);renderTradePlans()}
function csvEscape(v){v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function toCsv(rows){return rows.map(r=>r.map(csvEscape).join(',')).join('\n')}
function exportCsv(kind){let rows=[],name=kind;
 if(kind==='portfolio'){rows=[['symbol','amount','buy_price_usd','current_price_usd','value_usd','pnl_usd','stop','target']];
  (typeof holdings!=='undefined'?holdings:[]).forEach(h=>{const c=coins.find(x=>x.symbol.toUpperCase()===String(h.sym||h.symbol||'').toUpperCase());
   const px=c?c.current_price:0,amt=+h.amt||+h.amount||0,buy=+h.buy||+h.buyPrice||0;
   rows.push([h.sym||h.symbol,amt,buy,px,amt*px,amt*(px-buy),h.sl||h.stop||'',h.tp||h.target||''])})}
 else if(kind==='journal'){rows=[['date','symbol','side','price_usd','amount','note']];
  (typeof journal!=='undefined'?journal:[]).forEach(j=>rows.push([j.date||j.t||'',j.sym||j.symbol||'',j.side||j.type||'',j.price||'',j.amount||'',j.note||'']))}
 else{rows=[['symbol','name','price_usd','price_toman','change_24h_pct','change_7d_pct','market_cap_usd']];
  coins.slice(0,100).forEach(c=>rows.push([c.symbol.toUpperCase(),c.name,c.current_price,
   usdtToman?Math.round(c.current_price*usdtToman):'',c.price_change_percentage_24h_in_currency,
   c.price_change_percentage_7d_in_currency,c.market_cap]))}
 const csv=toCsv(rows);
 $('csvOut').innerHTML='<p class="small">✅ خروجی '+name+' آماده شد ('+(rows.length-1)+' ردیف). با دکمه زیر اشتراک‌گذاری کن و در Excel بازش کن، یا کپی کن.</p>'+
 '<button class="btn" onclick="shareText(window.__lastCsv)">📤 اشتراک‌گذاری CSV</button>'+
 '<button class="btn" onclick="copyText(window.__lastCsv)">📋 کپی CSV</button>';
 window.__lastCsv=csv}
const _gotoTabV31b=gotoTab;
gotoTab=function(name){_gotoTabV31b(name);
 if(name==='volprofile')coinOptions('vpCoin',60);
 if(name==='cycle'&&!$('cycleOut').dataset.done){$('cycleOut').dataset.done=1;loadCycle(null)}
 if(name==='breadth'&&!$('breadthOut').dataset.done){$('breadthOut').dataset.done=1;loadBreadth(null)}
 if(name==='alarmcenter')renderAlarmCenter();
 if(name==='datahealth'&&!$('healthOut').dataset.done){$('healthOut').dataset.done=1;loadDataHealth(null)}
 if(name==='tradeplan'){renderTpChecks();renderTradePlans()}};
try{const dq=lsJSON('dataQuality',null);if(dq&&Date.now()-dq.t<86400000)window.__dataQuality=dq.score}catch(e){}
setTimeout(()=>{if(!window.__dataQuality)loadDataHealth(null).catch(()=>{})},15000);


// ===== نسخه ۳٫۲: اشتراک‌گذاری برنامه =====
function appShareText(){return '📈 اپ «کریپتوپالس» (CryptoPulse) — نبض زنده بازار ارز دیجیتال (نسخه '+APP_VERSION_NAME+')\n'+
 '🛠️ سازنده: سعید اسعدی\n\n'+
 '📖 معرفی کوتاه: «کریپتوپالس» (CryptoPulse) — نبض زنده بازار ارز دیجیتال؛ دستیار فارسی بازار ارز دیجیتال است و قیمت‌ها، سیگنال‌ها و ابزارهای مهم معامله را یکجا و ساده جلویت می‌گذارد تا سریع‌تر و با ریسک کمتر تصمیم بگیری.\n\n'+
 '✨ کاربردها: قیمت لحظه‌ای دلار و تومان همه ارزها، سیگنال خرید و فروش اسپات و فیوچرز با حد ضرر و هدف، هشدار پامپ و دامپ و آلارم خرید/فروش، ایردراپ‌های معتبر با آموزش فارسی، DCA هوشمند، پورتفوی و حد ضرر، بررسی امنیت توکن و لینک ضد فیشینگ، آموزش فارسی و معامله تستی با پول مجازی.\n\n'+
 '🚀 شروع در ۳ قدم: ۱) بازار و قیمت‌ها را ببین و علاقه‌مندی‌ها را ستاره‌دار کن. ۲) سیگنال‌های اسپات و فیوچرز را با حد ضرر بررسی کن. ۳) از «همه بخش‌ها» به همه امکان‌ها برس و آلارم‌ها را تنظیم کن.\n\n'+
 '⚠️ برنامه را فقط از منبع معتبر نصب کن. سیگنال‌ها سود را تضمین نمی‌کنند؛ با حد ضرر و مدیریت سرمایه معامله کن و هرگز عبارت بازیابی (Seed) یا کلید خصوصی‌ات را به هیچ‌کس نده.'}
// ===== نسخه ۳٫۳: معرفی برنامه در اولین اجرا =====
function introSeen(){try{return localStorage.getItem('introSeen33')==='1'}catch(e){return false}}
function markIntroSeen(){try{localStorage.setItem('introSeen33','1')}catch(e){}}
function closeIntroWelcome(never){if(never)markIntroSeen();closeModal()}
function showIntroWelcome(){const d=$('detail');if(!d)return;
 d.innerHTML='<h3>📖 به «کریپتوپالس» خوش آمدی!</h3>'+
 '<p>«کریپتوپالس» (CryptoPulse) — نبض زنده بازار ارز دیجیتال؛ دستیار فارسی بازار ارز دیجیتال است و قیمت‌ها، سیگنال‌ها و ابزارهای مهم معامله را یکجا و ساده جلویت می‌گذارد.</p>'+
 '<p class="small">🚦 سیگنال اسپات و فیوچرز · 🚨 هشدار پامپ و دامپ · 💵 قیمت لحظه‌ای دلار و تومان<br>🎁 ایردراپ معتبر با آموزش · 🪜 DCA هوشمند · 💼 پورتفوی و حد ضرر<br>🛡️ امنیت و ضد فیشینگ · 🎓 آموزش و معامله تستی با پول مجازی</p>'+
 '<p class="small">🚀 شروع: بازار را ببین، علاقه‌مندی‌ها را ⭐ کن، سیگنال‌ها را با حد ضرر بررسی کن و از «🧭 همه بخش‌ها» به همه امکان‌ها برس.</p>'+
 '<p class="small">⚠️ سیگنال سود را تضمین نمی‌کند؛ حد ضرر و مدیریت سرمایه داشته باش و هرگز Seed یا کلید خصوصی‌ات را به هیچ‌کس نده.</p>'+
 '<div class="chkRow"><span>🛠️ سازنده</span><b>سعید اسعدی</b></div>'+
 '<button class="btn" onclick="markIntroSeen();closeModal();gotoTab(\'intro\')">📖 خواندن معرفی کامل برنامه</button>'+
 '<button class="btn" onclick="markIntroSeen();closeModal();startIconTour()">🎓 شروع آموزش آیکون‌ها</button>'+
 '<button class="btn" onclick="closeIntroWelcome(true);markTourSeen()">✅ شروع می‌کنم؛ دیگر نشان نده</button>'+
 '<button class="btn" onclick="closeIntroWelcome(false)">⏰ بعداً یادم بینداز</button>';
 const _m=$('modal');_m.style.display='flex';_m.classList.add('open')}
function maybeShowIntroWelcome(tries){if(introSeen())return;
 const lock=$('lockScreen');const lockedNow=lock&&lock.style.display&&lock.style.display!=='none';
 if(lockedNow){if((tries||0)<30)setTimeout(()=>maybeShowIntroWelcome((tries||0)+1),2000);return}
 showIntroWelcome()}
setTimeout(()=>{if(!introSeen())maybeShowIntroWelcome(0);else if(!tourSeen())setTimeout(()=>maybeStartIconTour(0),800)},1500);
// ===== آموزش کوتاه آیکون‌ها (اولین استفاده) =====
const TOUR_STEPS=[
 {sel:'nav button[data-tab="market"]',t:'🪙 بازار',b:'قیمت لحظه‌ای همه ارزها به دلار و تومان اینجاست؛ روی هر ارز بزن تا جزئیاتش باز شود.'},
 {sel:'#search',t:'🔍 سرچ',b:'ارز را با اسم انگلیسی، نماد یا آدرس کانترکت پیدا کن و محل خرید امن CEX و DEX را ببین.'},
 {sel:'.starBtn',fb:'nav button[data-tab="favs"]',t:'⭐ ستاره علاقه‌مندی',b:'با ستاره کنار هر ارز آن را نشانه‌دار کن تا در علاقه‌مندی‌ها و آلارم‌ها جلو چشمت باشد.'},
 {sel:'.indIconBtn',fb:'nav button[data-tab="signals"]',t:'📈 آیکون اندیکاتورها',b:'این آیکون تو را مستقیم به اندیکاتورهای همان ارز می‌برد؛ RSI، MACD، EMA و بقیه با توضیح فارسی.'},
 {sel:'nav button[data-tab="signals"]',t:'🚦 سیگنال اسپات',b:'سیگنال خرید و فروش اسپات با اطمینان، ناحیه ورود، حد ضرر و هدف؛ بازار خنثی باشد می‌گوید صبر کن.'},
 {sel:'nav button[data-tab="futures"]',t:'🎯 فیوچرز',b:'سیگنال لانگ و شورت و خرید و فروش تستی آموزشی با پول مجازی برای یادگیری.'},
 {sel:'nav button[data-tab="favs"]',t:'⭐ علاقه‌مندی‌ها',b:'ارزهای ستاره‌دارت اینجا با قیمت زنده و سیگنال جمع شده‌اند.'},
 {sel:'nav button[data-tab="menu"]',t:'🧭 همه بخش‌ها',b:'شبکه آیکونی همه امکان‌های برنامه؛ سرچ بخش، دسترسی سریع سنجاق‌کردنی و اخیرها هم اینجاست.'},
 {sel:'#refreshBtn',t:'↻ بروزرسانی',b:'قیمت‌ها و داده‌ها را همین حالا تازه کن؛ چرخش آیکون یعنی در حال دریافت است.'},
 {sel:'#shareAppBtn',t:'📤 اشتراک',b:'خود برنامه و متن معرفی‌اش را از اینجا برای دیگران بفرست.'},
 {sel:'#settingsBtn',t:'⚙️ تنظیمات',b:'پروفایل، امنیت، آلارم‌ها، ظاهر و شخصی‌سازی و معرفی برنامه اینجاست. تمام شد؛ موفق باشی! 🎉'}];
let tourIdx=-1;
function tourSeen(){try{return localStorage.getItem('iconTourSeen33')==='1'}catch(e){return false}}
function markTourSeen(){try{localStorage.setItem('iconTourSeen33','1')}catch(e){}}
function tourTarget(st){let el=document.querySelector(st.sel);
 if((!el||!el.offsetParent)&&st.fb)el=document.querySelector(st.fb);return el}
function startIconTour(){gotoTab('market');tourIdx=0;
 $('tourOverlay').style.display='block';$('tourSpot').style.display='block';$('tourCard').style.display='block';
 setTimeout(renderTourStep,350)}
function maybeStartIconTour(tries){if(tourSeen())return;
 const lock=$('lockScreen');const lockedNow=lock&&lock.style.display&&lock.style.display!=='none';
 if(lockedNow){if((tries||0)<30)setTimeout(()=>maybeStartIconTour((tries||0)+1),2000);return}
 startIconTour()}
function renderTourStep(){const st=TOUR_STEPS[tourIdx];if(!st)return endTour(true);
 const el=tourTarget(st);
 $('tourTitle').textContent=st.t;$('tourBody').textContent=st.b;
 $('tourDots').innerHTML=TOUR_STEPS.map((_,i)=>i===tourIdx?'<b>●</b>':'○').join('');
 $('tourPrev').style.visibility=tourIdx===0?'hidden':'visible';
 $('tourNext').textContent=tourIdx===TOUR_STEPS.length-1?'✅ تمام شد':'بعدی';
 const spot=$('tourSpot'),card=$('tourCard');
 if(el){el.scrollIntoView({block:'center',behavior:'smooth'});
  setTimeout(()=>{const r=el.getBoundingClientRect(),pad=6;
   spot.style.left=(r.left-pad)+'px';spot.style.top=(r.top-pad)+'px';
   spot.style.width=(r.width+pad*2)+'px';spot.style.height=(r.height+pad*2)+'px';
   const below=r.bottom+170<window.innerHeight;
   card.style.top=below?(r.bottom+16)+'px':'auto';
   card.style.bottom=below?'auto':(window.innerHeight-r.top+16)+'px'},380)}
 else{spot.style.display='none';card.style.top='auto';card.style.bottom='90px'}}
function tourStep(d){tourIdx+=d;
 if(tourIdx>=TOUR_STEPS.length)return endTour(true);
 if(tourIdx<0)tourIdx=0;renderTourStep()}
function endTour(seen){if(seen)markTourSeen();tourIdx=-1;
 ['tourOverlay','tourSpot','tourCard'].forEach(id=>{const e=$(id);if(e)e.style.display='none'});
 toast('🎓 آموزش آیکون‌ها تمام شد؛ هر وقت خواستی از معرفی برنامه دوباره ببینش')}
function setShareStatus(msg){['shareAppStatus','shareSetStatus','shareSheetStatus'].forEach(id=>{const e=$(id);if(e)e.textContent=msg})}
function testShare(){setShareStatus('🧪 در حال تست اشتراک‌گذاری…');
 setTimeout(()=>{let diag='';
  try{if(window.Android&&Android.shareDiagnostics)diag=Android.shareDiagnostics()}catch(e){}
  if(diag){setShareStatus(diag);toast('🧪 تست اشتراک انجام شد؛ نتیجه در همین بخش است')}
  else{setShareStatus('🧪 تست اشتراک: پنجره گزینه‌ها باز می‌شود.');window.__shareTapAt=0;window.headerShareTap(null)}},60)}
function shareAppApk(){setShareStatus('⏳ در حال آماده‌سازی فایل برنامه…');
 if(window.Android&&Android.shareAppApk){try{Android.shareAppApk('اپ کریپتوپالس (CryptoPulse) — نبض زنده بازار ارز دیجیتال',appShareText());return}catch(e){}}
 setShareStatus('⚠️ ارسال فایل در این نسخه ممکن نشد؛ متن معرفی فرستاده می‌شود.');
 shareAppText()}
const SHARE_TARGETS={shareit:'SHAREit',quickshare:'Quick Share / بلوتوث',bluetooth:'بلوتوث',telegram:'تلگرام',whatsapp:'واتساپ'};
function shareAppVia(target){const name=SHARE_TARGETS[target]||target;
 setShareStatus('⏳ در حال آماده‌سازی فایل برنامه برای '+name+'…');
 if(window.Android&&Android.shareAppVia){try{Android.shareAppVia(target,'اپ کریپتوپالس (CryptoPulse) — نبض زنده بازار ارز دیجیتال',appShareText());return}catch(e){}}
 setShareStatus('⚠️ ارسال مستقیم با '+name+' در این نسخه ممکن نشد؛ از پنجره اشتراک‌گذاری انتخابش کن.');
 shareAppApk()}
window.onShareTargetResult=function(target,status,msg){
 setShareStatus(msg||'');
 const btn=$('shareitInstallBtn');
 if(btn)btn.style.display=(target==='shareit'&&status==='missing')?'':'none';
 if(msg)toast(msg)};
function installShareit(){const url='https://play.google.com/store/apps/details?id=com.lenovo.anyshare.gps';
 if(window.Android&&Android.openUrl){try{Android.openUrl(url);return}catch(e){}}
 window.open(url,'_blank')}
function shareQrText(){return '📈 اپ «کریپتوپالس» (CryptoPulse) — نبض زنده بازار ارز دیجیتال — نسخه '+APP_VERSION_NAME+'\n🛠️ سازنده: سعید اسعدی\n'+
 'دستیار فارسی بازار ارز دیجیتال: قیمت لحظه‌ای دلار و تومان، سیگنال اسپات و فیوچرز، هشدار پامپ و دامپ، ایردراپ معتبر، DCA هوشمند، پورتفوی و امنیت ضد فیشینگ.\n'+
 'فایل برنامه را از فرستنده با SHAREit یا Quick Share یا بلوتوث بگیر و فقط از شخص معتمد نصب کن. سیگنال سود را تضمین نمی‌کند.'}
function renderShareQr(force){const box=$('shareQrBox');if(!box)return;
 if(box.dataset.done==='1'&&!force)return;
 if(window.Android&&Android.makeQrPng){try{const png=Android.makeQrPng(shareQrText());
  if(png){box.innerHTML='<img alt="کد QR معرفی برنامه کریپتوپالس" style="width:min(260px,80vw);height:auto;border-radius:14px;background:#fff;padding:8px" src="data:image/png;base64,'+png+'"><p class="small">اسکن کن: معرفی برنامه کریپتوپالس · نسخه '+APP_VERSION_NAME+' · سازنده سعید اسعدی</p>';
   box.dataset.done='1';return}}catch(e){}}
 box.innerHTML='<p class="small">⚠️ ساخت کد QR در این نسخه ممکن نشد؛ متن معرفی را با دکمه بالا بفرست.</p>'}
function shareAppText(){shareText(appShareText())}
function copyAppIntro(){copyText(appShareText());toast('📋 متن معرفی برنامه کپی شد')}
window.onShareAppError=function(msg){setShareStatus('⚠️ '+(msg||'ارسال فایل برنامه ممکن نشد؛ متن معرفی را بفرست.'));toast('⚠️ ارسال فایل برنامه ممکن نشد')};
function shareCoinText(id){const c=coins.find(x=>x.id===id);if(!c)return toast('داده این ارز آماده نیست');
 shareText('🪙 '+c.name+' ('+c.symbol.toUpperCase()+')\nقیمت: '+money(c.current_price)+(usdtToman?' · '+fmt(c.current_price*usdtToman,0)+' تومان':'')+'\nتغییر ۲۴ ساعته: '+pct(c.price_change_percentage_24h)+'\nاز اپ «کریپتوپالس» · سیگنال سود را تضمین نمی‌کند.')}

// ===== نسخه ۳٫۴: متعادل‌سازی، بحران، همگام‌سازی، تقویم، مبدل، اخبار فارسی، صدای بیشتر، لمس آسان، آیکون سه‌بعدی =====
// V34PURE-START
function rebalanceCalc(rows){
 const total=rows.reduce((a,r)=>a+(r.value||0),0);
 const targetSum=rows.reduce((a,r)=>a+(r.targetPct||0),0);
 return{total,targetSum,rows:rows.map(r=>{
  const curPct=total?r.value/total*100:0;
  const targetValue=total*(r.targetPct||0)/100;
  const delta=targetValue-(r.value||0);
  return{sym:r.sym,value:r.value||0,curPct,targetPct:r.targetPct||0,drift:curPct-(r.targetPct||0),
   delta,action:Math.abs(curPct-(r.targetPct||0))<5&&Math.abs(delta)<=Math.max(10,total*0.01)?'hold':delta>0?'buy':'sell'}})}}
function parkCalc(totalValue,pct){
 const p=Math.max(0,Math.min(100,pct||0));
 const park=totalValue*p/100;
 return{park,remain:totalValue-park,pct:p}}
function syncChecksum(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36)}
function syncEncode(obj,chunkSize){
 const json=JSON.stringify(obj);
 const b64=btoa(unescape(encodeURIComponent(json)));
 const cs=chunkSize||650,parts=[];
 for(let i=0;i<b64.length;i+=cs)parts.push(b64.slice(i,i+cs));
 const sum=syncChecksum(b64);
 return parts.map((p,i)=>'SIGSYNC1:'+(i+1)+'/'+parts.length+':'+sum+':'+p)}
function syncDecode(text){
 const lines=String(text||'').split(/\s+/).map(s=>s.trim()).filter(s=>s.startsWith('SIGSYNC1:'));
 if(!lines.length)return{ok:false,msg:'کد همگام‌سازی پیدا نشد؛ کد باید با SIGSYNC1 شروع شود.'};
 let total=null,sum=null;const parts={};
 for(const ln of lines){
  const m=ln.match(/^SIGSYNC1:(\d+)\/(\d+):([a-z0-9]+):([A-Za-z0-9+/=]+)$/);
  if(!m)return{ok:false,msg:'یکی از بخش‌های کد خراب است؛ همه بخش‌ها را کامل بچسبان.'};
  const idx=+m[1],n=+m[2];
  if(total===null){total=n;sum=m[3]}
  if(n!==total||m[3]!==sum)return{ok:false,msg:'بخش‌ها از دو کد متفاوت‌اند؛ فقط بخش‌های یک کد را بچسبان.'};
  parts[idx]=m[4]}
 const missing=[];for(let i=1;i<=total;i++)if(!parts[i])missing.push(i);
 if(missing.length)return{ok:false,msg:'بخش‌های '+missing.join('، ')+' از '+total+' کم است؛ همه QRها را اسکن کن.'};
 const b64=Array.from({length:total},(_,i)=>parts[i+1]).join('');
 if(syncChecksum(b64)!==sum)return{ok:false,msg:'کد ناقص یا دست‌کاری شده است (چک‌سام نمی‌خواند).'};
 try{return{ok:true,obj:JSON.parse(decodeURIComponent(escape(atob(b64))))}}
 catch(e){return{ok:false,msg:'باز کردن کد ممکن نشد؛ دوباره از گوشی مبدأ بسازش.'}}}
function fxConvert(amount,fromPerUsd,toPerUsd){
 if(!(fromPerUsd>0)||!(toPerUsd>0)||isNaN(amount))return null;
 return amount/fromPerUsd*toPerUsd}
const UNIT_TO_BASE={btc:{base:'BTC',f:1},sat:{base:'BTC',f:1e-8},eth:{base:'ETH',f:1},
 gwei:{base:'ETH',f:1e-9},wei:{base:'ETH',f:1e-18},
 oz:{base:'GOLD_GRAM',f:31.1034768},gram24:{base:'GOLD_GRAM',f:1},
 gram18:{base:'GOLD_GRAM',f:0.75},mesghal:{base:'GOLD_GRAM',f:4.6083*0.75}};
function unitConvert(amount,from){
 const u=UNIT_TO_BASE[from];if(!u||isNaN(amount))return null;
 const baseVal=amount*u.f;
 const out={base:u.base,baseVal};
 Object.keys(UNIT_TO_BASE).forEach(k=>{if(UNIT_TO_BASE[k].base===u.base)out[k]=baseVal/UNIT_TO_BASE[k].f});
 return out}
const NEWS_GLOSSARY=[['bitcoin','بیت‌کوین'],['ethereum','اتریوم'],['solana','سولانا'],['xrp','ریپل'],
 ['etf','صندوق ETF'],['sec','کمیسیون بورس آمریکا (SEC)'],['federal reserve','فدرال رزرو'],['fed','فدرال رزرو'],
 ['interest rate','نرخ بهره'],['rate cut','کاهش نرخ بهره'],['rate hike','افزایش نرخ بهره'],
 ['inflation','تورم'],['cpi','شاخص تورم CPI'],['jobs report','گزارش اشتغال'],['unemployment','بیکاری'],
 ['surges','جهش می‌کند'],['soars','اوج می‌گیرد'],['rallies','رشد می‌کند'],['jumps','می‌پرد'],
 ['falls','می‌ریزد'],['drops','افت می‌کند'],['plunges','سقوط می‌کند'],['crashes','سقوط می‌کند'],
 ['hits record','رکورد می‌زند'],['all-time high','سقف تاریخی'],['new high','سقف جدید'],
 ['approval','تأیید'],['approves','تأیید می‌کند'],['approved','تأیید شد'],['rejects','رد می‌کند'],
 ['lawsuit','شکایت حقوقی'],['hack','هک'],['hacked','هک شد'],['exploit','نفوذ امنیتی'],
 ['whale','نهنگ'],['institutional','نهادی'],['inflows','ورود سرمایه'],['outflows','خروج سرمایه'],
 ['stablecoin','استیبل‌کوین'],['tether','تتر'],['regulation','قانون‌گذاری'],['ban','ممنوعیت'],
 ['launch','راه‌اندازی'],['launches','راه‌اندازی می‌کند'],['partnership','همکاری'],['upgrade','ارتقا'],
 ['halving','هاوینگ'],['mining','ماینینگ'],['miner','ماینر'],['airdrop','ایردراپ'],
 ['trump','ترامپ'],['tariff','تعرفه گمرکی'],['market','بازار'],['price','قیمت'],['trading','معاملات'],
 ['exchange','صرافی'],['binance','بایننس'],['coinbase','کوین‌بیس'],['blackrock','بلک‌راک'],
 ['bullish','صعودی'],['bearish','نزولی'],['volatility','نوسان'],['liquidation','لیکویید'],
 ['buys','می‌خرد'],['sells','می‌فروشد'],['invests','سرمایه‌گذاری می‌کند'],['warns','هشدار می‌دهد']];
function newsFaSummary(title){
 const t=' '+String(title||'').toLowerCase()+' ';
 const hits=[];
 for(const[en,fa]of NEWS_GLOSSARY){if(t.includes(en)&&!hits.includes(fa))hits.push(fa)}
 const pos=/(surge|soar|rall|jump|record|all-time high|approv|inflow|bullish|gain)/.test(t);
 const neg=/(fall|drop|plunge|crash|hack|exploit|lawsuit|ban|outflow|bearish|reject|liquidat)/.test(t);
 const tone=pos&&!neg?'مثبت 🟢':neg&&!pos?'منفی 🔴':'خنثی 🟡';
 return{keywords:hits.slice(0,6),tone,
  summary:hits.length?('موضوع خبر: '+hits.slice(0,4).join('، ')+' · لحن کلی تیتر '+tone+' است.')
   :'موضوع مشخصی از واژه‌نامه بازار در تیتر پیدا نشد؛ متن اصلی را بخوان.'}}
function faDigitsToEn(s){
 return String(s||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,،]/g,'')}
function parseFaNumber(text){
 const t=faDigitsToEn(text);
 const m=t.match(/(\d+(?:\.\d+)?)\s*(میلیارد|میلیون|هزار)?/);
 if(!m)return null;
 let v=parseFloat(m[1]);
 if(m[2]==='هزار')v*=1000;else if(m[2]==='میلیون')v*=1e6;else if(m[2]==='میلیارد')v*=1e9;
 return v}
// V34PURE-END

// ----- ⚖️ متعادل‌سازی پورتفوی -----
let rebTargets=lsJSON('rebalanceTargets',{});
function rebRows(){
 const act=(typeof activePfId==='function'?activePfId():'main');
 const agg={};
 holdings.filter(h=>(h.pf||'main')===act).forEach(h=>{
  const p=priceOfSym(h.sym);if(p)agg[h.sym]=(agg[h.sym]||0)+h.amt*p});
 return Object.keys(agg).map(sym=>({sym,value:agg[sym],
  targetPct:rebTargets[sym]!=null?rebTargets[sym]:null}))}
function rebPreset(kind){
 const rows=rebRows();if(!rows.length)return toast('اول در پورتفوی دارایی ثبت کن');
 const stable=['USDT','USDC','DAI','FDUSD'];
 const cfg={safe:{stable:40,btc:35,eth:15,other:10},
  balanced:{stable:20,btc:40,eth:20,other:20},
  bold:{stable:5,btc:45,eth:25,other:25}}[kind];
 const others=rows.filter(r=>!stable.includes(r.sym)&&r.sym!=='BTC'&&r.sym!=='ETH');
 const stables=rows.filter(r=>stable.includes(r.sym));
 rows.forEach(r=>{
  if(stable.includes(r.sym))rebTargets[r.sym]=stables.length?cfg.stable/stables.length:0;
  else if(r.sym==='BTC')rebTargets[r.sym]=cfg.btc;
  else if(r.sym==='ETH')rebTargets[r.sym]=cfg.eth;
  else rebTargets[r.sym]=others.length?cfg.other/others.length:0});
 lsSet('rebalanceTargets',rebTargets);renderRebalance();
 toast('⚖️ درصدهای هدف '+(kind==='safe'?'محافظه‌کار':kind==='bold'?'جسور':'متعادل')+' اعمال شد؛ خودت هم می‌توانی تغییرشان بدهی')}
function setRebTarget(sym,val){
 const v=parseFloat(val);if(isNaN(v)||v<0||v>100)return;
 rebTargets[sym]=v;lsSet('rebalanceTargets',rebTargets);renderRebalance()}
function renderRebalance(){
 const el=$('rebOut');if(!el)return;
 const rows=rebRows();
 if(!rows.length){el.innerHTML='<p class="small">پورتفوی فعال خالی است یا قیمت‌ها هنوز نیامده‌اند؛ اول در بخش پورتفوی دارایی ثبت کن.</p>';return}
 const withT=rows.map(r=>({sym:r.sym,value:r.value,
  targetPct:r.targetPct!=null?r.targetPct:Math.round(100/rows.length)}));
 const res=rebalanceCalc(withT);
 let h='<div class="row"><span>💼 ارزش کل پورتفوی فعال</span><b>'+money(res.total)+(usdtToman?' · '+fmt(res.total*usdtToman,0)+' تومان':'')+'</b></div>'+
  '<div class="row"><span>🎯 جمع درصدهای هدف</span><b class="'+(Math.abs(res.targetSum-100)<0.5?'up':'down')+'">'+res.targetSum.toFixed(1)+'٪'+(Math.abs(res.targetSum-100)>=0.5?' ⚠️ باید ۱۰۰٪ شود':' ✅')+'</b></div>';
 h+=res.rows.map(r=>{
  const act=r.action==='buy'?'<span class="badge buy">خرید '+money(r.delta)+'</span>':
   r.action==='sell'?'<span class="badge sell">فروش '+money(-r.delta)+'</span>':
   '<span class="badge hold">دست نزن</span>';
  return '<div class="row" style="align-items:center"><span><b style="direction:ltr">'+r.sym+'</b> · الان '+r.curPct.toFixed(1)+'٪ ('+money(r.value)+')<br><span class="small">انحراف از هدف: '+(r.drift>=0?'+':'')+r.drift.toFixed(1)+'٪</span></span>'+
   '<span style="display:flex;gap:6px;align-items:center"><input type="number" inputmode="decimal" min="0" max="100" value="'+r.targetPct+'" style="width:72px;margin:0;padding:8px" onchange="setRebTarget(\''+r.sym+'\',this.value)" aria-label="درصد هدف '+r.sym+'">٪ '+act+'</span></div>'}).join('');
 const acts=res.rows.filter(r=>r.action!=='hold');
 h+=acts.length?'<p class="small">📌 پیشنهاد متعادل‌سازی: '+acts.map(r=>(r.action==='buy'?'خرید ':'فروش ')+money(Math.abs(r.delta))+' '+r.sym).join(' · ')+
  '. اول فروش‌ها را انجام بده تا نقدینگی خریدها جور شود و کارمزد/مالیات را در نظر بگیر.</p>'
  :'<p class="small">✅ پورتفوی نزدیک ترکیب هدف است؛ متعادل‌سازی لازم نیست.</p>';
 el.innerHTML=h}

// ----- 🚨 مدیریت بحران بازار -----
const CRISIS_ITEMS=[
 'نفس عمیق؛ تا ۱۵ دقیقه هیچ معامله‌ای نزن و فقط وضعیت را ببین.',
 'موقعیت‌های فیوچرز و اهرم را بررسی کن؛ اهرم بالا در بحران یعنی خطر لیکویید.',
 'حد ضرر همه موقعیت‌های باز را چک کن؛ اگر حد ضرر نداری، همین الان بگذار.',
 'اگر افت پورتفوی از حد تحملت گذشته، بخشی را طبق برنامه به استیبل‌کوین پارک کن (ماشین‌حساب پایین).',
 'خبر اصلی حرکت را از بخش اخبار فارسی بررسی کن؛ شایعه تلگرامی مبنای تصمیم نیست.',
 'در پامپ ناگهانی، سود بخشی از موقعیت را قفل کن و حد ضرر را به نقطه ورود نزدیک کن (تریلینگ).',
 'از میانگین کم کردن هیجانی و خرید با پول قرضی خودداری کن.',
 'بعد از آرام شدن بازار، عملکردت را در ژورنال ثبت کن تا دفعه بعد بهتر عمل کنی.'];
let crisisChecks=lsJSON('crisisChecks',{});
function toggleCrisis(i,on){crisisChecks[i]=!!on;lsSet('crisisChecks',crisisChecks);renderCrisisChecks()}
function renderCrisisChecks(){
 const el=$('crisisChecks');if(!el)return;
 el.innerHTML=CRISIS_ITEMS.map((t,i)=>'<div class="chkRow"><span>'+(i+1)+'. '+t+'</span>'+
  '<input type="checkbox" '+(crisisChecks[i]?'checked':'')+' onchange="toggleCrisis('+i+',this.checked)"></div>').join('')+
  '<button class="btn" onclick="crisisChecks={};lsSet(\'crisisChecks\',crisisChecks);renderCrisisChecks()">🔄 از اول شروع کن</button>'}
function renderCrisis(){
 renderCrisisChecks();
 const btc=coins.find(c=>c.id==='bitcoin');
 const fearTxt=($('fear')||{}).textContent||'—';
 const act=(typeof activePfId==='function'?activePfId():'main');
 let total=0,stableVal=0;
 holdings.filter(h=>(h.pf||'main')===act).forEach(h=>{
  const p=priceOfSym(h.sym);if(!p)return;total+=h.amt*p;
  if(['USDT','USDC','DAI','FDUSD'].includes(h.sym))stableVal+=h.amt*p});
 const btcChg=btc?btc.price_change_percentage_24h_in_currency:null;
 const state=btcChg==null?'نامشخص':btcChg<=-8?'🔴 ریزش شدید بازار':btcChg<=-4?'🟠 بازار منفی و پرنوسان':
  btcChg>=8?'🟢 پامپ شدید بازار':btcChg>=4?'🟢 بازار مثبت و پرنوسان':'🟡 بازار نسبتاً آرام';
 const el=$('crisisState');
 if(el)el.innerHTML='<div class="row"><span>وضعیت بازار</span><b>'+state+'</b></div>'+
  '<div class="row"><span>بیت‌کوین ۲۴ ساعته</span><b class="'+cls(btcChg||0)+'">'+(btcChg==null?'—':pct(btcChg))+'</b></div>'+
  '<div class="row"><span>ترس و طمع</span><b>'+escHtml(fearTxt)+'</b></div>'+
  '<div class="row"><span>ارزش پورتفوی فعال</span><b>'+money(total)+(usdtToman?' · '+fmt(total*usdtToman,0)+' تومان':'')+'</b></div>'+
  '<div class="row"><span>سهم استیبل‌کوین فعلی</span><b>'+(total?(stableVal/total*100).toFixed(1)+'٪':'—')+'</b></div>';
 const pctPark=parseFloat(($('parkPct')||{}).value||30);
 if($('parkPctVal'))$('parkPctVal').textContent=pctPark+'٪';
 const pc=parkCalc(total,pctPark);
 const po=$('parkOut');
 if(po)po.innerHTML=total?'<div class="row"><span>🏦 مبلغ پارک در تتر</span><b>'+money(pc.park)+(usdtToman?' · '+fmt(pc.park*usdtToman,0)+' تومان':'')+'</b></div>'+
  '<div class="row"><span>📈 باقی‌مانده در بازار</span><b>'+money(pc.remain)+'</b></div>'+
  '<p class="small">یعنی از هر دارایی غیراستیبل حدود '+pctPark+'٪ بفروشی و تتر نگه داری تا طوفان بگذرد؛ زمان برگشت را از قبل مشخص کن (مثلاً با آلارم قیمت) تا در کف جا نمانی.</p>'
  :'<p class="small">پورتفوی فعال خالی است؛ اول دارایی ثبت کن.</p>'}

// ----- 🔄 همگام‌سازی بین دو گوشی -----
const SYNC_KEYS=['favs','watchlist','holdings','alerts','sigAlarm','pdSettings','journal','paper','futPaper',
 'wallets','watchgroups','goalsV3','dcaPlans','portfoliosV3','activePf','themeMode','accentTheme','customAccent',
 'bgBrightness','density','fontScale','fontFamily','fontPct','contrastOn','easyTouch','icons3d','pinnedFeats','recentFeats',
 'rebalanceTargets','adSaved','riskProfile'];
let syncChunks=[],syncIdx=0,syncScanMode=false;
function makeSyncCode(){
 const data={};
 SYNC_KEYS.forEach(k=>{try{const v=localStorage.getItem(k);if(v!=null)data[k]=v}catch(e){}});
 syncChunks=syncEncode({app:'signal',kind:'sync',version:1,createdAt:new Date().toISOString(),data});
 syncIdx=0;renderSyncChunk();
 toast('🔄 کد همگام‌سازی ساخته شد ('+syncChunks.length+' بخش)')}
function renderSyncChunk(){
 const el=$('syncOut');if(!el||!syncChunks.length)return;
 const chunk=syncChunks[syncIdx];
 let qr='';
 if(window.Android&&Android.makeQrPng){
  try{const png=Android.makeQrPng(chunk);
   if(png)qr='<img alt="QR همگام‌سازی" style="width:240px;height:240px;background:#fff;border-radius:16px;padding:8px;display:block;margin:8px auto" src="data:image/png;base64,'+png+'">'}catch(e){}}
 el.innerHTML='<p class="small">بخش '+(syncIdx+1)+' از '+syncChunks.length+' — با گوشی دوم اسکن کن'+(qr?'':' (QR در این نسخه ساخته نشد؛ کد متنی را کپی کن)')+'</p>'+qr+
  '<textarea readonly rows="3" style="width:100%;direction:ltr;text-align:left;background:var(--input);color:var(--txt);border:1px solid var(--line);border-radius:12px;padding:10px">'+escHtml(chunk)+'</textarea>'+
  '<div class="seg"><button onclick="syncIdx=Math.max(0,syncIdx-1);renderSyncChunk()">⬅️ بخش قبلی</button>'+
  '<button onclick="copyText(syncChunks[syncIdx]);toast(\'📋 بخش '+(syncIdx+1)+' کپی شد\')">📋 کپی این بخش</button>'+
  '<button onclick="syncIdx=Math.min(syncChunks.length-1,syncIdx+1);renderSyncChunk()">بخش بعدی ➡️</button></div>'+
  '<button class="btn" onclick="copyText(syncChunks.join(\'\\n\'));toast(\'📋 همه بخش‌ها کپی شد\')">📋 کپی همه بخش‌ها با هم</button>'}
function scanSyncQr(){
 syncScanMode=true;
 if(window.Android&&Android.scanQr){Android.scanQr()}
 else{syncScanMode=false;toast('📷 اسکنر دوربین در دسترس نیست؛ کد را دستی بچسبان')}}
function importSyncCode(){
 const txt=($('syncIn')||{}).value||'';
 const res=syncDecode(txt);
 if(!res.ok)return toast('⚠️ '+res.msg);
 const obj=res.obj;
 if(!obj||obj.app!=='signal'||obj.kind!=='sync'||!obj.data)return toast('⚠️ این کد، همگام‌سازی برنامه «کریپتوپالس» نیست');
 let n=0;
 SYNC_KEYS.forEach(k=>{if(typeof obj.data[k]==='string'){
  try{localStorage.setItem(k,obj.data[k]);n++}catch(e){}}});
 toast('♻️ همگام‌سازی انجام شد ('+n+' بخش)؛ برنامه دوباره بارگذاری می‌شود…');
 setTimeout(()=>location.reload(),1200)}

// ----- 🗓️ افزودن به تقویم گوشی -----
function addToPhoneCalendar(title,desc,beginMs){
 const begin=beginMs,end=beginMs+3600000;
 if(window.Android&&Android.addCalendarEvent){
  try{Android.addCalendarEvent(title,desc,begin,end);
   toast('🗓️ تقویم گوشی باز شد؛ رویداد را ذخیره کن و یادآوری را انتخاب کن');return}catch(e){}}
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT',
  'DTSTART:'+new Date(begin).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',
  'DTEND:'+new Date(end).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',
  'SUMMARY:'+title,'DESCRIPTION:'+desc,'BEGIN:VALARM','TRIGGER:-PT60M','ACTION:DISPLAY',
  'DESCRIPTION:'+title,'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\n');
 shareText(ics);toast('🗓️ فایل تقویم (ICS) ساخته شد؛ با برنامه تقویم بازش کن')}
function renderCalAdd(){
 const el=$('calOut');if(!el)return;
 let h='<h4>🇺🇸 رویدادهای اقتصادی پیش‌رو</h4>';
 const evs=(typeof econEvents==='function'?econEvents():[]);
 h+=evs.length?evs.slice(0,8).map((e,i)=>'<div class="row" style="align-items:center"><span>'+(e.hot?'🔥 ':'')+escHtml(e.name)+
  '<br><span class="small">'+tehranTime(e.date)+' · '+countdownTxt(e.date)+' دیگر</span></span>'+
  '<button class="btn" style="width:auto;padding:9px 14px" onclick="addToPhoneCalendar(\''+escHtml(e.name)+' ('+e.en+')\',\'رویداد اقتصادی آمریکا؛ تاریخ تقریبی است. قبل از انتشار نوسان کریپتو بالا می‌رود؛ ریسک و اهرم را کم کن.\','+e.date.getTime()+')">🗓️ تقویم</button></div>').join('')
  :'<p class="small">رویدادی در دسترس نیست.</p>';
 h+='<h4>🎁 ایردراپ‌های ذخیره‌شده</h4>';
 const saved=(typeof adSaved!=='undefined'?adSaved:[]);
 h+=saved.length?saved.map(s=>'<div class="row" style="align-items:center"><span>'+escHtml(s.title||'ایردراپ')+
  '<br><span class="small" style="direction:ltr">'+escHtml(s.link||'')+'</span></span>'+
  '<button class="btn" style="width:auto;padding:9px 14px" onclick="addToPhoneCalendar(\'🎁 بررسی ایردراپ: '+escHtml(String(s.title||'').replace(/'/g,''))+'\',\'لینک رسمی: '+escHtml(s.link||'')+' — فقط با کیف پول جدا شرکت کن و هرگز سید نده.\','+(Date.now()+86400000)+')">🗓️ فردا</button></div>').join('')
  :'<p class="small">ایردراپ ذخیره‌شده‌ای نداری؛ در بخش ایردراپ با 🔖 ذخیره کن.</p>';
 el.innerHTML=h}

// ----- 🌐 مبدل ارزهای جهانی و واحدها -----
let fxRates=null,fxRatesAt=0;
async function loadFxRates(manual,btn){
 if(manual&&btn)setBtnLoading(btn,true);
 try{
  const d=await fj('https://open.er-api.com/v6/latest/USD',12000);
  if(d&&d.rates&&d.rates.EUR){fxRates=d.rates;fxRatesAt=Date.now();
   if(manual)toast('🌐 نرخ ارزها بروزرسانی شد')}
 }catch(e){if(manual)toast('⚠️ نرخ ارز زنده نیامد؛ اینترنت/VPN را بررسی کن')}
 finally{if(manual&&btn)setBtnLoading(btn,false);renderFx()}}
function fxPerUsd(code){
 if(code==='USD')return 1;
 if(code==='TOMAN')return usdtToman>0?usdtToman:null;
 return fxRates&&fxRates[code]>0?fxRates[code]:null}
function renderFx(){
 const el=$('fxOut');if(!el)return;
 const amt=parseFloat(($('fxAmt')||{}).value),from=($('fxFrom')||{}).value||'USD',to=($('fxTo')||{}).value||'TOMAN';
 const rf=fxPerUsd(from),rt=fxPerUsd(to);
 if(rf==null||rt==null){
  el.innerHTML='<p class="small">⏳ نرخ زنده هنوز نیامده است؛ دکمه «بروزرسانی نرخ‌ها» را بزن.'+
   (usdtToman?' نرخ تومان از تتر بازار ایران: '+fmt(usdtToman,0)+' تومان.':'')+'</p>';
  if(!fxRates)loadFxRates(false);return}
 const out=fxConvert(amt,rf,rt);
 const names={USD:'دلار',EUR:'یورو',TRY:'لیر',AED:'درهم',TOMAN:'تومان'};
 el.innerHTML='<div class="row"><span>'+fmt(amt,2)+' '+names[from]+'</span><b>'+fmt(out,to==='TOMAN'?0:2)+' '+names[to]+'</b></div>'+
  '<p class="small">نرخ‌ها: ۱ دلار = '+(fxRates?fmt(fxRates.EUR,4)+' یورو · '+fmt(fxRates.TRY,2)+' لیر · '+fmt(fxRates.AED,4)+' درهم':'—')+
  (usdtToman?' · '+fmt(usdtToman,0)+' تومان (تتر بازار ایران)':'')+
  (fxRatesAt?' · آخرین دریافت '+new Date(fxRatesAt).toLocaleTimeString('fa-IR'):'')+
  '<br>منبع نرخ جهانی: ExchangeRate-API عمومی؛ نرخ صرافی و بازار آزاد ایران ممکن است فرق کند.</p>'}
function renderUnits(){
 const el=$('unitOut');if(!el)return;
 const amt=parseFloat(($('unitAmt')||{}).value),from=($('unitFrom')||{}).value||'btc';
 const r=unitConvert(amt,from);
 if(!r){el.innerHTML='<p class="small">مقدار معتبر وارد کن.</p>';return}
 const labels={btc:'BTC',sat:'ساتوشی',eth:'ETH',gwei:'Gwei',wei:'Wei',oz:'انس طلا',
  gram24:'گرم طلای ۲۴ عیار',gram18:'گرم طلای ۱۸ عیار',mesghal:'مثقال طلا'};
 let h=Object.keys(labels).filter(k=>r[k]!=null)
  .map(k=>'<div class="row"><span>'+labels[k]+'</span><b style="direction:ltr">'+fmt(r[k],k==='wei'?0:8)+'</b></div>').join('');
 const priceSym=r.base==='BTC'?'BTC':r.base==='ETH'?'ETH':null;
 if(priceSym){const p=priceOfSym(priceSym);
  if(p)h+='<div class="row"><span>💵 ارزش تقریبی</span><b>'+money(r.baseVal*p)+
   (usdtToman?' · '+fmt(r.baseVal*p*usdtToman,0)+' تومان':'')+'</b></div>'}
 el.innerHTML=h}

// ----- 📰 اخبار مهم به فارسی -----
async function loadNewsFa(manual,btn){
 const el=$('newsFaOut');if(!el)return;
 if(manual&&btn)setBtnLoading(btn,true);
 el.innerHTML='<div class="loading">در حال دریافت و ترجمه تیترها…</div>';
 try{
  const feeds=[['CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'],
   ['Cointelegraph','https://cointelegraph.com/rss']];
  let items=[];
  for(const[name,url]of feeds){
   try{const d=await fj('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),15000);
    if(d.status==='ok'&&d.items)items=items.concat(d.items.slice(0,10).map(it=>({name,it})))}catch(e){}}
  if(!items.length)throw new Error('empty');
  el.innerHTML=items.slice(0,15).map(({name,it})=>{
   const s=newsFaSummary(it.title||'');
   const t=it.pubDate?new Date(it.pubDate.replace(' ','T')).toLocaleString('fa-IR'):'';
   return '<div class="newsItem"><div class="nt" style="direction:ltr;text-align:left">'+escHtml(it.title||'')+'</div>'+
    '<p class="small">🇮🇷 خلاصه ماشینی: '+escHtml(s.summary)+
    (s.keywords.length?'<br>کلیدواژه‌ها: '+s.keywords.join('، '):'')+'</p>'+
    '<div class="small">'+name+' · '+t+' · '+
    '<a href="#" onclick="event.preventDefault();openExternal(decodeURIComponent(\''+encodeURIComponent(it.link||'')+'\'))">🔗 متن اصلی خبر</a></div></div>'}).join('')+
   '<p class="small">ترجمه و خلاصه ماشینی بر اساس واژه‌نامه بازار است و ممکن است دقیق نباشد؛ خبر ساختگی نمایش داده نمی‌شود.</p>';
 }catch(e){
  el.innerHTML='<p class="small">دریافت اخبار ناموفق بود؛ اینترنت/VPN را بررسی و دوباره تلاش کن.</p>'}
 finally{if(manual&&btn)setBtnLoading(btn,false)}}

// ----- 🎙️ دستورهای صوتی بیشتر -----
const _parseVoiceV33=parseVoiceCommand;
parseVoiceCommand=function(text){
 const t=String(text||'').trim().toLowerCase();
 if(/ایردراپ/.test(t))return{action:'tab',tab:'airdrops'};
 if(/dca|دی سی ای|خرید پله/.test(t))return{action:'tab',tab:'dca'};
 if(/متعادل/.test(t))return{action:'tab',tab:'rebalance'};
 if(/بحران|ریزش بازار|مدیریت بحران/.test(t))return{action:'tab',tab:'crisis'};
 if(/مبدل|تبدیل ارز|نرخ یورو|نرخ لیر|نرخ درهم/.test(t))return{action:'tab',tab:'fxconv'};
 if(/اخبار فارسی|خبرها|اخبار/.test(t))return{action:'tab',tab:'newsfa'};
 if(/همگام|انتقال به گوشی/.test(t))return{action:'tab',tab:'sync'};
 if(/تقویم/.test(t))return{action:'tab',tab:'caladd'};
 if(/پورتفوی من|دارایی من|موجودی من/.test(t))return{action:'myportfolio'};
 if(/آلارم/.test(t)&&/(بالا|پایین|برسد|رسید)/.test(t)){
  const base=_parseVoiceV33(text);
  const sym=base.sym||null;
  const value=parseFaNumber(t);
  if(sym&&value)return{action:'setalarm',sym,value,dir:/پایین/.test(t)?'below':'above'};
  return{action:'tab',tab:'alerts'}}
 return _parseVoiceV33(text)};
const _runAssistantV33=runAssistantCommand;
runAssistantCommand=function(raw){
 const cmd=parseVoiceCommand(raw);
 if(cmd.action==='setalarm'){
  alerts.push({symbol:cmd.sym,type:cmd.dir,value:cmd.value,cur:'usd',repeat:false,fired:false});
  saveAlerts();
  if(window.Android&&Android.requestNotify)Android.requestNotify();
  const log=$('assistantLog');
  if(log&&raw)log.innerHTML='<div class="alertItem"><span>🗣️ تو: '+escHtml(raw)+'</span></div>'+log.innerHTML;
  return assistantReply('آلارم ثبت شد: '+cmd.sym+' '+(cmd.dir==='above'?'بالاتر از ':'پایین‌تر از ')+money(cmd.value)+' رسید خبرت می‌کنم.')}
 if(cmd.action==='myportfolio'){
  const act=(typeof activePfId==='function'?activePfId():'main');
  let total=0;const parts=[];
  holdings.filter(h=>(h.pf||'main')===act).forEach(h=>{
   const p=priceOfSym(h.sym);if(!p)return;total+=h.amt*p;parts.push(h.sym+' '+money(h.amt*p))});
  const log=$('assistantLog');
  if(log&&raw)log.innerHTML='<div class="alertItem"><span>🗣️ تو: '+escHtml(raw)+'</span></div>'+log.innerHTML;
  gotoTab('portfolio');
  return assistantReply(total?'ارزش پورتفوی تو '+money(total)+
   (usdtToman?' معادل '+fmt(total*usdtToman,0)+' تومان':'')+' است: '+parts.join('، ')
   :'پورتفوی تو خالی است؛ در بخش پورتفوی دارایی ثبت کن.')}
 return _runAssistantV33(raw)};

// ----- ♿ حالت لمس آسان + 🎨 آیکون‌های سه‌بعدی -----
let easyTouch=localStorage.getItem('easyTouch')==='1';
let icons3d=localStorage.getItem('icons3d')!=='0';
function applyEasyTouch(){
 document.body.classList.toggle('easyTouch',easyTouch);
 const t=$('easyTouchToggle');if(t)t.checked=easyTouch}
function setEasyTouch(on){
 easyTouch=!!on;try{localStorage.setItem('easyTouch',on?'1':'0')}catch(e){}
 applyEasyTouch();toast(on?'♿ حالت لمس آسان روشن شد؛ دکمه‌ها بزرگ‌تر شدند':'حالت لمس آسان خاموش شد')}
function applyIcons3d(){
 document.body.classList.toggle('icons3d',icons3d);
 const t=$('icons3dToggle');if(t)t.checked=icons3d}
function setIcons3d(on){
 icons3d=!!on;try{localStorage.setItem('icons3d',on?'1':'0')}catch(e){}
 applyIcons3d();toast(on?'🎨 آیکون‌های سه‌بعدی روشن شد':'آیکون‌ها ساده شدند')}

// ----- اتصال تب‌ها و QR همگام‌سازی -----
const _gotoTabV34=gotoTab;
gotoTab=function(name){_gotoTabV34(name);
 if(name==='rebalance')renderRebalance();
 if(name==='crisis')renderCrisis();
 if(name==='caladd')renderCalAdd();
 if(name==='fxconv'){renderFx();renderUnits()}
 if(name==='newsfa'&&$('newsFaOut')&&$('newsFaOut').querySelector('.loading'))loadNewsFa(false)};
const _onQrV34=window.onQrResult;
window.onQrResult=function(text){
 if(syncScanMode&&String(text||'').startsWith('SIGSYNC1:')){
  syncScanMode=false;
  const ta=$('syncIn');
  if(ta){ta.value=(ta.value?ta.value.trim()+'\n':'')+text.trim()}
  gotoTab('sync');
  const res=syncDecode(ta?ta.value:'');
  toast(res.ok?'✅ همه بخش‌ها کامل شد؛ «وارد کردن» را بزن':'📷 بخش خوانده شد؛ '+(res.msg||'بخش بعدی را اسکن کن'));
  return}
 if(_onQrV34)_onQrV34(text)};
applyEasyTouch();applyIcons3d();

// ===== نسخه ۳٫۶: تنظیمات جدا از بازار + دسته‌های آیکونی تفکیک‌شده =====
let setCatCur='home',setPrevTab='market',curTabName='market';
// بخش دستیار صوتی جدا از اعلان و آلارم می‌شود
(function(){
 const dataT=$('setSecData');if(!dataT||$('setSecAssistant'))return;
 const t=document.createElement('h3');t.className='setSecTitle';t.id='setSecAssistant';t.textContent='🎙️ دستیار صوتی';
 dataT.before(t);
 const asst=setCardByTitle('دستیار صوتی فارسی');if(asst)t.after(asst);
})();
function setCatOf(el){
 let n=el;
 while(n){if(n.classList&&n.classList.contains('setSecTitle'))return n.id;n=n.previousElementSibling}
 return null}
function showSetCat(id){
 setCatCur=id;
 const tab=$('tab-settings');if(!tab)return;
 const q=($('settingsSearch')||{}).value||'';
 if(q.trim()&&id!=='home'){const inp=$('settingsSearch');if(inp)inp.value=''}
 [...tab.children].forEach(el=>{
  if(el.classList.contains('setTopBar')){el.style.display='';return}
  if(el.id==='setHomeCard'){el.style.display=(id==='home')?'':'none';return}
  if(id==='home'){el.style.display='none';return}
  const cat=el.classList.contains('setSecTitle')?el.id:setCatOf(el);
  el.style.display=(cat===id)?'':'none'});
 document.querySelectorAll('#setNav button').forEach(b=>b.classList.toggle('on',b.dataset.setcat===id));
 if(id==='setSecShare'&&typeof renderShareQr==='function')renderShareQr(false);
 if(id==='setSecUpdate'&&typeof refreshUpdateUI==='function')refreshUpdateUI();
 window.scrollTo(0,0)}
function scrollSetSec(id){showSetCat(id)}
function gotoAutoLock(){const inp=$('settingsSearch');if(inp)inp.value='';showSetCat('setSecSecurity');refreshSecurityUI();setTimeout(()=>{const c=$('autoLockCard');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})},60)}
function filterSettings(q){
 q=(q||'').trim().replace(/ي/g,'ی').replace(/ك/g,'ک');
 const tab=$('tab-settings');if(!tab)return;
 if(!q){showSetCat('home');return}
 setCatCur='home';
 document.querySelectorAll('#setNav button').forEach(b=>b.classList.remove('on'));
 let curTitle=null,curVisible=false;
 [...tab.children].forEach(el=>{
  if(el.classList.contains('setTopBar')){el.style.display='';return}
  if(el.classList.contains('card')&&el.querySelector('#settingsSearch')){el.style.display='';return}
  if(el.classList.contains('setSecTitle')){
   if(curTitle)curTitle.style.display=curVisible?'':'none';
   curTitle=el;curVisible=false;return}
  if(el.classList.contains('card')){
   const txt=el.textContent.replace(/ي/g,'ی').replace(/ك/g,'ک');
   const lockQ=/قفل|مدت|زمان.*صفحه|صفحه نمایش|بی‌استفاده|خودکار/.test(q);
   const show=txt.includes(q)||(lockQ&&el.id==='autoLockCard');
   el.style.display=show?'':'none';if(show)curVisible=true}});
 if(curTitle)curTitle.style.display=curVisible?'':'none'}
function settingsBack(){const inp=$('settingsSearch');if(inp&&inp.value.trim()){inp.value='';showSetCat('home');return}if(setCatCur&&setCatCur!=='home'){showSetCat('home');return}gotoTab(setPrevTab&&setPrevTab!=='settings'?setPrevTab:'market')}
const _gotoTabV36=gotoTab;
gotoTab=function(name){
 if(name==='settings'&&curTabName!=='settings')setPrevTab=curTabName;
 curTabName=name;
 _gotoTabV36(name);
 document.body.classList.toggle('settingsOnly',name==='settings');
 if(name==='settings'){showSetCat('home')}};
if($('tab-settings')&&$('tab-settings').classList.contains('on')){curTabName='settings';document.body.classList.add('settingsOnly');showSetCat(setCatCur)}


// ===== نسخه ۴٫۵: 🦙 دیفای‌لاما (DefiLlama) =====
// LLAMA-PURE-START
function llamaSlug(s){return String(s||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')}
function llamaProtocolUrl(p){const slug=(p&&p.slug)||llamaSlug(p&&p.name);return slug?'https://defillama.com/protocol/'+slug:'https://defillama.com'}
function llamaTopChains(chains,n){return (chains||[]).filter(c=>c&&(c.tvl||0)>0).sort((a,b)=>(b.tvl||0)-(a.tvl||0)).slice(0,n||15)}
function llamaProtocolFilter(list,cat,q,n){
 q=String(q||'').trim().toLowerCase();
 return (list||[]).filter(p=>p&&(p.tvl||0)>0&&(!cat||p.category===cat)&&
  (!q||((p.name||'')+' '+(p.symbol||'')+' '+(p.category||'')+' '+((p.chains||[]).join(' '))).toLowerCase().includes(q)))
  .sort((a,b)=>(b.tvl||0)-(a.tvl||0)).slice(0,n||30)}
function llamaStableStats(assets){
 const rows=(assets||[]).map(a=>({name:a.name,symbol:a.symbol,mech:a.pegMechanism,
  cur:(a.circulating&&a.circulating.peggedUSD)||0,
  d1:((a.circulating&&a.circulating.peggedUSD)||0)-((a.circulatingPrevDay&&a.circulatingPrevDay.peggedUSD)||0),
  d7:((a.circulating&&a.circulating.peggedUSD)||0)-((a.circulatingPrevWeek&&a.circulatingPrevWeek.peggedUSD)||0),
  chains:a.chains||[]})).filter(r=>r.cur>0).sort((a,b)=>b.cur-a.cur);
 const total=rows.reduce((s,r)=>s+r.cur,0);
 rows.forEach(r=>r.dom=total?r.cur/total*100:0);
 return{rows,total,net1d:rows.reduce((s,r)=>s+r.d1,0),net7d:rows.reduce((s,r)=>s+r.d7,0)}}
function llamaHackRecent(hacks,n){return (hacks||[]).filter(h=>h&&h.date).sort((a,b)=>b.date-a.date).slice(0,n||20)}
function llamaMatchProtocol(list,sym,geckoId){
 sym=String(sym||'').toUpperCase();
 const byGecko=(list||[]).find(p=>geckoId&&p.gecko_id===geckoId);
 if(byGecko)return byGecko;
 const bySym=(list||[]).filter(p=>String(p.symbol||'').toUpperCase()===sym&&(p.tvl||0)>0)
  .sort((a,b)=>(b.tvl||0)-(a.tvl||0));
 return bySym[0]||null}
// LLAMA-PURE-END
let llamaData=null,llamaT=0,llamaLoading=false,llamaTabCur='overview';
function llamaMoney(v){return v==null||isNaN(v)?'—':money(v)+(usdtToman?' · '+fmt(v*usdtToman,0)+' تومان':'')}
function llamaChg(v){return v==null||isNaN(v)?'—':'<span class="'+cls(v)+'">'+pct(v)+'</span>'}
function llamaLink(url,label){const v=safeTradeUrl(url);
 return v?'<button class="tradeBtn" onclick="openExternal(decodeURIComponent(\''+enc(v.url)+'\'))">🔗 '+escHtml(label)+'</button> <span class="dom">'+escHtml(v.domain)+'</span>'
 :'<span class="small">⚠️ لینک تأیید نشده</span>'}
async function fjSlim(url,ms){
 if(window.Android&&Android.fetchJsonSlimAsync){
  try{return await new Promise((resolve,reject)=>{
   const id='nf'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
   const timer=setTimeout(()=>{delete window.__nativeFetchCbs[id];reject(new Error('native-timeout'))},(ms||30000)+8000);
   window.__nativeFetchCbs[id]=(status,text)=>{clearTimeout(timer);
    if(status>=200&&status<300){try{resolve(JSON.parse(text))}catch(e){reject(new Error('bad-json'))}}
    else if(status>0)reject(new Error(String(status)));else reject(new Error(text||'native-network-error'))};
   try{Android.fetchJsonSlimAsync(url,ms||30000,id)}catch(e){clearTimeout(timer);delete window.__nativeFetchCbs[id];reject(e)}})}
  catch(e){if(e&&/^\d{3}$/.test(e.message))throw e}
 }
 return fj(url,ms)}
function setLlamaTab(t){llamaTabCur=t;
 document.querySelectorAll('[data-llamatab]').forEach(b=>b.classList.toggle('on',b.dataset.llamatab===t));
 ['overview','chains','protocols','dexfees','stable','bridges','hacks'].forEach(x=>{
  const el=$('llama-'+x);if(el)el.style.display=x===t?'':'none'});
 if(t==='overview')drawLlamaChart()}
async function loadDefiLlama(manual,btn){
 if(llamaLoading)return;
 if(!manual&&llamaData&&Date.now()-llamaT<30*60000){renderDefiLlama();return}
 llamaLoading=true;if(manual)setBtnLoading(btn,true);
 const st=$('llamaStatus');if(st)st.textContent='🦙 در حال دریافت از DefiLlama…';
 const get=(u,ms)=>fjSlim(u,ms||30000);
 const [hist,chains,protos,dexs,fees,revenue,stable,bridges,hacks,emissions]=await Promise.allSettled([
  get('https://api.llama.fi/v2/historicalChainTvl'),
  get('https://api.llama.fi/v2/chains'),
  get('https://api.llama.fi/protocols',45000),
  get('https://api.llama.fi/overview/dexs?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true',45000),
  get('https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=dailyFees',45000),
  get('https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=dailyRevenue',45000),
  get('https://stablecoins.llama.fi/stablecoins?includePrices=true'),
  get('https://bridges.llama.fi/bridges',20000),
  get('https://api.llama.fi/hacks'),
  get('https://api.llama.fi/emissions',15000)]);
 const val=r=>r.status==='fulfilled'?r.value:null;
 const err=r=>r.status==='rejected'?String((r.reason&&r.reason.message)||'خطا'):'';
 llamaData={hist:val(hist),chains:val(chains),protos:val(protos),dexs:val(dexs),fees:val(fees),
  revenue:val(revenue),stable:val(stable),bridges:val(bridges),hacks:val(hacks),
  bridgesErr:err(bridges),emissionsErr:err(emissions)||(val(emissions)?'':'ناموجود')};
 llamaT=Date.now();llamaLoading=false;if(manual)setBtnLoading(btn,false);
 const okCount=[hist,chains,protos,dexs,fees,stable,hacks].filter(r=>r.status==='fulfilled').length;
 if(st)st.textContent='منبع: DefiLlama · آخرین دریافت: '+new Date(llamaT).toLocaleString('fa-IR')+
  ' · '+okCount+' از ۷ منبع اصلی پاسخ داد. داده‌ها ممکن است با تأخیر منتشر شوند؛ عدد ساختگی نمایش داده نمی‌شود.';
 renderDefiLlama();
 if(manual)toast(okCount?'🦙 داده‌های دیفای‌لاما بروزرسانی شد':'دریافت دیفای‌لاما ناموفق بود')}
function llamaEmpty(msg){return '<div class="loading">'+msg+'</div>'}
function renderDefiLlama(){
 if(!llamaData)return;const d=llamaData;
 // نمای کلی + نمودار TVL
 const ov=$('llama-overview');
 if(ov){const hist=(d.hist||[]).filter(x=>x&&x.tvl>0);
  const last=hist[hist.length-1],prev=hist[hist.length-2],week=hist[hist.length-8],month=hist[hist.length-31];
  const chg=(a,b)=>a&&b&&b.tvl?(a.tvl/b.tvl-1)*100:null;
  const topP=llamaProtocolFilter(d.protos,'','',5);
  ov.innerHTML='<div class="card"><h3>🦙 TVL کلی دیفای</h3>'+
   (last?'<div class="row"><span>ارزش کل قفل‌شده (TVL)</span><b>'+llamaMoney(last.tvl)+'</b></div>'+
   '<div class="row"><span>تغییر روزانه / هفتگی / ماهانه</span><b>'+llamaChg(chg(last,prev))+' · '+llamaChg(chg(last,week))+' · '+llamaChg(chg(last,month))+'</b></div>'+
   '<canvas id="llamaTvlChart" width="640" height="220" style="width:100%;height:150px"></canvas>'+
   '<p class="small">نمودار TVL کل دیفای در یک سال اخیر. TVL بالا یعنی سرمایه بیشتری در پروتکل‌ها قفل شده؛ به‌تنهایی نشانه سود یا امنیت نیست.</p>'
   :llamaEmpty('داده TVL کلی دریافت نشد؛ اینترنت/VPN را بررسی کن.'))+
   llamaLink('https://defillama.com','دیدن در DefiLlama')+'</div>'+
   '<div class="card"><h3>🏆 بزرگ‌ترین پروتکل‌ها</h3>'+
   (topP.length?topP.map((p,i)=>llamaProtoRow(p,i)).join(''):llamaEmpty('داده پروتکل‌ها دریافت نشد.'))+'</div>'+
   '<div class="card"><h3>🔓 آنلاک و انتشار توکن (Emissions)</h3><p class="small">این داده در DefiLlama پولی است'+
   (d.emissionsErr?' (پاسخ سرور: '+escHtml(d.emissionsErr)+')':'')+
   '؛ برای همین تاریخ یا عدد ساختگی نمایش داده نمی‌شود. قبل از خرید، آنلاک را از سایت رسمی پروژه بررسی کن.</p>'+
   llamaLink('https://defillama.com/unlocks','صفحه آنلاک‌ها در DefiLlama')+'</div>'}
 // زنجیره‌ها
 const ch=$('llama-chains');
 if(ch){const rows=llamaTopChains(d.chains,20),tot=(d.chains||[]).reduce((s,c)=>s+(c.tvl||0),0);
  ch.innerHTML='<div class="card"><h3>⛓️ TVL زنجیره‌ها</h3>'+
  (rows.length?rows.map((c,i)=>'<div class="row"><span>'+(i+1)+' · <b style="direction:ltr;display:inline-block">'+escHtml(c.name)+'</b>'+(c.tokenSymbol?' ('+escHtml(c.tokenSymbol)+')':'')+
   (tot?' · سهم '+(c.tvl/tot*100).toFixed(1)+'٪':'')+'</span><b>'+llamaMoney(c.tvl)+'</b></div>').join('')+
   '<p class="small">مجموع TVL زنجیره‌ها: '+llamaMoney(tot)+' · منبع: DefiLlama Chains</p>'
   :llamaEmpty('داده زنجیره‌ها دریافت نشد.'))+
  llamaLink('https://defillama.com/chains','همه زنجیره‌ها در DefiLlama')+'</div>'}
 renderLlamaProtocols();renderLlamaDexFees();renderLlamaStable();renderLlamaBridges();renderLlamaHacks();
 setLlamaTab(llamaTabCur)}
function drawLlamaChart(){
 const cv=$('llamaTvlChart');if(!cv||!llamaData||!llamaData.hist)return;
 const pts=llamaData.hist.filter(x=>x&&x.tvl>0).slice(-365);
 if(pts.length<2)return;
 const ctx=cv.getContext('2d'),W=cv.width,H=cv.height;
 ctx.clearRect(0,0,W,H);
 const vals=pts.map(p=>p.tvl),lo=Math.min(...vals),hi=Math.max(...vals),rg=(hi-lo)||1;
 ctx.beginPath();
 pts.forEach((p,i)=>{const x=i/(pts.length-1)*(W-16)+8,y=H-14-((p.tvl-lo)/rg)*(H-36);
  i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
 ctx.strokeStyle='#16c784';ctx.lineWidth=3;ctx.stroke();
 ctx.lineTo(W-8,H-8);ctx.lineTo(8,H-8);ctx.closePath();
 ctx.fillStyle='rgba(22,199,132,.16)';ctx.fill();
 ctx.fillStyle=getComputedStyle(document.body).getPropertyValue('--muted')||'#888';
 ctx.font='20px sans-serif';ctx.fillText(money(hi),10,22);ctx.fillText(money(lo),10,H-16)}
function llamaProtoRow(p,i){
 return '<div class="pool"><div class="t">'+(i+1)+' · <span style="direction:ltr;display:inline-block">'+escHtml(p.name)+'</span>'+
 (p.symbol&&p.symbol!=='-'?' <span class="badge hold">'+escHtml(p.symbol)+'</span>':'')+'</div><div class="small">'+
 'دسته: <b>'+escHtml(p.category||'—')+'</b> · شبکه: '+escHtml((p.chains||[]).slice(0,4).join('، ')||p.chain||'—')+'<br>'+
 'TVL: <b>'+llamaMoney(p.tvl)+'</b> · تغییر ۱روزه '+llamaChg(p.change_1d)+' · ۷روزه '+llamaChg(p.change_7d)+' · ماهانه '+llamaChg(p.change_1m)+
 (p.mcap?'<br>ارزش بازار توکن: <b>'+llamaMoney(p.mcap)+'</b>':'')+'<br>'+
 llamaLink(llamaProtocolUrl(p),'صفحه پروتکل در DefiLlama')+'</div></div>'}
function renderLlamaProtocols(){
 const el=$('llama-protocols');if(!el||!llamaData)return;
 const cat=($('llamaCat')||{}).value||'',q=($('llamaProtoSearch')||{}).value||'';
 const rows=llamaProtocolFilter(llamaData.protos,cat,q,30);
 el.innerHTML='<div class="card"><h3>🧩 پروتکل‌های برتر بر اساس TVL</h3>'+
 '<div class="grid2"><div><label>دسته‌بندی</label><select id="llamaCat" onchange="renderLlamaProtocols()">'+
 [['','همه دسته‌ها'],['Dexs','صرافی غیرمتمرکز (DEX)'],['Lending','وام‌دهی (Lending)'],['Liquid Staking','استیکینگ نقدشونده'],['Bridge','پل (Bridge)'],['CDP','CDP / استیبل‌کوین'],['Yield','بازدهی (Yield)'],['Derivatives','مشتقات'],['CEX','صرافی متمرکز (CEX)']]
 .map(o=>'<option value="'+o[0]+'"'+(o[0]===cat?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></div>'+
 '<div><label>جست‌وجوی پروتکل</label><input id="llamaProtoSearch" placeholder="مثلاً Aave یا Uniswap" style="direction:ltr;text-align:left" value="'+escHtml(q)+'" oninput="renderLlamaProtocols()"></div></div>'+
 (rows.length?rows.map((p,i)=>llamaProtoRow(p,i)).join('')
  :llamaEmpty(llamaData.protos?'پروتکلی با این فیلتر پیدا نشد.':'داده پروتکل‌ها دریافت نشد؛ اینترنت/VPN را بررسی کن.'))+
 '<p class="small">منبع: DefiLlama Protocols · TVL بالا امنیت را تضمین نمی‌کند؛ قبل از واریز، قرارداد و سابقه هک پروتکل را بررسی کن.</p></div>'}
function renderLlamaDexFees(){
 const el=$('llama-dexfees');if(!el||!llamaData)return;const d=llamaData;
 const dexTop=((d.dexs&&d.dexs.protocols)||[]).filter(p=>(p.total24h||0)>0)
  .sort((a,b)=>(b.total24h||0)-(a.total24h||0)).slice(0,15);
 const revBy={};((d.revenue&&d.revenue.protocols)||[]).forEach(p=>{revBy[p.slug||llamaSlug(p.name)]=p});
 const feeTop=((d.fees&&d.fees.protocols)||[]).filter(p=>(p.total24h||0)>0)
  .sort((a,b)=>(b.total24h||0)-(a.total24h||0)).slice(0,15);
 el.innerHTML='<div class="card"><h3>🔀 حجم معاملات DEXها</h3>'+
 (d.dexs?'<div class="row"><span>حجم ۲۴ساعته همه DEXها</span><b>'+llamaMoney(d.dexs.total24h)+'</b></div>'+
 '<div class="row"><span>حجم ۷روزه / ۳۰روزه</span><b>'+llamaMoney(d.dexs.total7d)+' · '+llamaMoney(d.dexs.total30d)+'</b></div>'+
 '<div class="row"><span>تغییر روزانه / هفتگی</span><b>'+llamaChg(d.dexs.change_1d)+' · '+llamaChg(d.dexs.change_7d)+'</b></div>':'')+
 (dexTop.length?dexTop.map((p,i)=>'<div class="row"><span>'+(i+1)+' · <b style="direction:ltr;display:inline-block">'+escHtml(p.displayName||p.name)+'</b></span><b>'+llamaMoney(p.total24h)+'</b></div>').join('')
  :llamaEmpty('داده حجم DEXها دریافت نشد.'))+
 llamaLink('https://defillama.com/dexs','حجم DEXها در DefiLlama')+'</div>'+
 '<div class="card"><h3>💸 کارمزد و درآمد پروتکل‌ها (۲۴ساعته)</h3>'+
 (feeTop.length?feeTop.map((p,i)=>{const r=revBy[p.slug||llamaSlug(p.name)];
   return '<div class="row"><span>'+(i+1)+' · <b style="direction:ltr;display:inline-block">'+escHtml(p.displayName||p.name)+'</b> ('+escHtml(p.category||'')+')</span><b>کارمزد '+llamaMoney(p.total24h)+
   (r&&r.total24h!=null?'<br><small>درآمد پروتکل: '+llamaMoney(r.total24h)+'</small>':'')+'</b></div>'}).join('')
  :llamaEmpty('داده کارمزد پروتکل‌ها دریافت نشد.'))+
 '<p class="small">«کارمزد» پولی است که کاربران می‌پردازند و «درآمد» سهمی است که به خود پروتکل می‌رسد؛ بقیه معمولاً به تأمین‌کنندگان نقدینگی می‌رسد. منبع: DefiLlama Fees/Revenue</p>'+
 llamaLink('https://defillama.com/fees','کارمزدها در DefiLlama')+'</div>'}
function renderLlamaStable(){
 const el=$('llama-stable');if(!el||!llamaData)return;const d=llamaData;
 const st=llamaStableStats(d.stable&&d.stable.peggedAssets);
 const chainRows=((d.stable&&d.stable.chains)||[]).filter(c=>c.totalCirculatingUSD&&c.totalCirculatingUSD.peggedUSD>0)
  .sort((a,b)=>b.totalCirculatingUSD.peggedUSD-a.totalCirculatingUSD.peggedUSD).slice(0,10);
 el.innerHTML='<div class="card"><h3>🪙 استیبل‌کوین‌ها</h3>'+
 (st.rows.length?'<div class="row"><span>ارزش بازار کل استیبل‌کوین‌ها</span><b>'+llamaMoney(st.total)+'</b></div>'+
 '<div class="row"><span>مینت/برن خالص ۲۴ساعته</span><b class="'+cls(st.net1d)+'">'+(st.net1d>=0?'🟢 مینت خالص ':'🔴 برن خالص ')+llamaMoney(Math.abs(st.net1d))+'</b></div>'+
 '<div class="row"><span>مینت/برن خالص ۷روزه</span><b class="'+cls(st.net7d)+'">'+(st.net7d>=0?'🟢 مینت خالص ':'🔴 برن خالص ')+llamaMoney(Math.abs(st.net7d))+'</b></div>'+
 st.rows.slice(0,12).map((r,i)=>'<div class="row"><span>'+(i+1)+' · <b style="direction:ltr;display:inline-block">'+escHtml(r.name)+' ('+escHtml(r.symbol)+')</b> · دامیننس '+r.dom.toFixed(1)+'٪</span><b>'+llamaMoney(r.cur)+
 '<br><small>۲۴ساعته: <span class="'+cls(r.d1)+'">'+(r.d1>=0?'+':'−')+money(Math.abs(r.d1))+'</span> · ۷روزه: <span class="'+cls(r.d7)+'">'+(r.d7>=0?'+':'−')+money(Math.abs(r.d7))+'</span></small></b></div>').join('')+
 '<p class="small">مینت خالص یعنی استیبل‌کوین جدید وارد بازار شده (معمولاً نقدینگی آماده خرید) و برن خالص یعنی خروج نقدینگی؛ به‌تنهایی سیگنال خرید یا فروش نیست.</p>'
 :llamaEmpty('داده استیبل‌کوین‌ها دریافت نشد.'))+
 (chainRows.length?'<h4>استیبل‌کوین روی زنجیره‌ها</h4>'+chainRows.map((c,i)=>'<div class="row"><span>'+(i+1)+' · <b style="direction:ltr;display:inline-block">'+escHtml(c.name)+'</b></span><b>'+llamaMoney(c.totalCirculatingUSD.peggedUSD)+'</b></div>').join(''):'')+
 llamaLink('https://defillama.com/stablecoins','استیبل‌کوین‌ها در DefiLlama')+'</div>'}
function renderLlamaBridges(){
 const el=$('llama-bridges');if(!el||!llamaData)return;const d=llamaData;
 const rows=((d.bridges&&d.bridges.bridges)||[]).filter(b=>b)
  .sort((a,b)=>((b.lastDailyVolume||b.dailyVolume||0)-(a.lastDailyVolume||a.dailyVolume||0))).slice(0,15);
 el.innerHTML='<div class="card"><h3>🌉 پل‌های بین‌زنجیره‌ای (Bridges)</h3>'+
 (rows.length?rows.map((b,i)=>'<div class="row"><span>'+(i+1)+' · <b style="direction:ltr;display:inline-block">'+escHtml(b.displayName||b.name)+'</b></span><b>حجم روزانه '+llamaMoney(b.lastDailyVolume||b.dailyVolume)+
  (b.weeklyVolume?'<br><small>حجم هفتگی: '+llamaMoney(b.weeklyVolume)+'</small>':'')+'</b></div>').join('')
  :llamaEmpty('داده پل‌ها از DefiLlama در دسترس نیست'+(d.bridgesErr?' (پاسخ سرور: '+escHtml(d.bridgesErr)+')':'')+'؛ عدد ساختگی نمایش داده نمی‌شود.'))+
 '<p class="small">پل‌ها از پرریسک‌ترین بخش‌های دیفای و هدف اصلی هک‌ها هستند؛ فقط از لینک رسمی پروژه استفاده کن و مبلغ کم را اول تست کن.</p>'+
 llamaLink('https://defillama.com/bridges','پل‌ها در DefiLlama')+'</div>'}
function renderLlamaHacks(){
 const el=$('llama-hacks');if(!el||!llamaData)return;
 const rows=llamaHackRecent(llamaData.hacks,20);
 el.innerHTML='<div class="card"><h3>🚨 هک‌ها و رخدادهای امنیتی دیفای</h3>'+
 (rows.length?rows.map(h=>'<div class="pool"><div class="t"><span style="direction:ltr;display:inline-block">'+escHtml(h.name)+'</span> · '+money(h.amount)+'</div><div class="small">'+
  'تاریخ: '+new Date(h.date*1000).toLocaleDateString('fa-IR')+' · شبکه: '+escHtml((h.chain||[]).join('، ')||'—')+
  '<br>نوع حمله: '+escHtml(h.classification||'—')+(h.technique?' · '+escHtml(h.technique):'')+
  (h.returnedFunds?' · برگشت داده‌شده: '+money(h.returnedFunds):'')+
  (h.source?'<br>'+llamaLink(h.source,'منبع خبر'):'')+'</div></div>').join('')
  :llamaEmpty('داده هک‌ها دریافت نشد.'))+
 '<p class="small">منبع: DefiLlama Hacks · هک‌های بزرگ معمولاً باعث ریزش توکن همان پروتکل و خروج TVL می‌شوند.</p>'+
 llamaLink('https://defillama.com/hacks','همه هک‌ها در DefiLlama')+'</div>'}
function renderCoinLlama(c){
 const box=$('llamaBox');if(!box||!c)return;
 const sym=c.symbol.toUpperCase();
 if(!llamaData||!llamaData.protos){
  box.innerHTML='<h4 style="margin:2px 0 6px">🦙 دیفای‌لاما این ارز</h4>'+
  '<button class="btn" onclick="loadDefiLlama(false).then(()=>renderCoinLlama(coins.find(x=>x.id===\''+c.id+'\')))">دریافت TVL و کارمزد پروتکل از DefiLlama</button>';
  return}
 const p=llamaMatchProtocol(llamaData.protos,sym,c.id);
 if(!p){box.innerHTML='<h4 style="margin:2px 0 6px">🦙 دیفای‌لاما این ارز</h4><div class="small">پروتکل دیفای مرتبطی برای '+sym+' در DefiLlama پیدا نشد؛ برای این ارز داده‌ای نیست.</div>'+
  llamaLink('https://defillama.com','جست‌وجو در DefiLlama');return}
 const fee=((llamaData.fees&&llamaData.fees.protocols)||[]).find(x=>(x.slug||llamaSlug(x.name))===(p.slug||llamaSlug(p.name)));
 const rev=((llamaData.revenue&&llamaData.revenue.protocols)||[]).find(x=>(x.slug||llamaSlug(x.name))===(p.slug||llamaSlug(p.name)));
 const dex=((llamaData.dexs&&llamaData.dexs.protocols)||[]).find(x=>(x.slug||llamaSlug(x.name))===(p.slug||llamaSlug(p.name)));
 box.innerHTML='<h4 style="margin:2px 0 6px">🦙 دیفای‌لاما: <span style="direction:ltr;display:inline-block">'+escHtml(p.name)+'</span></h4>'+
 '<div class="row"><span>دسته / شبکه‌ها</span><b>'+escHtml(p.category||'—')+' · '+escHtml((p.chains||[]).slice(0,4).join('، ')||'—')+'</b></div>'+
 '<div class="row"><span>TVL پروتکل</span><b>'+llamaMoney(p.tvl)+'</b></div>'+
 '<div class="row"><span>تغییر TVL روزانه / هفتگی</span><b>'+llamaChg(p.change_1d)+' · '+llamaChg(p.change_7d)+'</b></div>'+
 (dex?'<div class="row"><span>حجم DEX در ۲۴ساعته</span><b>'+llamaMoney(dex.total24h)+'</b></div>':'')+
 (fee?'<div class="row"><span>کارمزد ۲۴ساعته</span><b>'+llamaMoney(fee.total24h)+'</b></div>':'')+
 (rev?'<div class="row"><span>درآمد پروتکل ۲۴ساعته</span><b>'+llamaMoney(rev.total24h)+'</b></div>':'')+
 '<p class="small">منبع: DefiLlama · TVL و کارمزد بالا امنیت یا سود آینده را تضمین نمی‌کند.</p>'+
 llamaLink(llamaProtocolUrl(p),'صفحه پروتکل در DefiLlama')+
 '<button class="btn" onclick="closeModal();gotoTab(\'defillama\')">🦙 بخش کامل دیفای‌لاما</button>'}
const _gotoTabV45=gotoTab;
gotoTab=function(name){_gotoTabV45(name);if(name==='defillama')loadDefiLlama(false)};



// ===== نسخه ۴٫۷: 🌙 فعالیت در پس‌زمینه (سرویس پیش‌زمینه اندروید + آلارم هنگام بسته بودن برنامه) =====
let bgMode={on:false,interval:10,eco:true};
try{Object.assign(bgMode,JSON.parse(localStorage.getItem('bgMode')||'{}'))}catch(e){}
function bgConfig(){
 let favSyms=(typeof favs!=='undefined'?favs:[]).map(id=>{const c=(typeof coins!=='undefined'?coins:[]).find(x=>x.id===id);return c?c.symbol.toUpperCase():null}).filter(Boolean);
 // اگر فهرست ارزها هنوز نیامده، نمادهای ذخیره‌شده قبلی استفاده شود تا آلارم علاقه‌مندی از دست نرود
 try{if(favSyms.length)localStorage.setItem('favSymsCache',JSON.stringify(favSyms));
 else favSyms=JSON.parse(localStorage.getItem('favSymsCache')||'[]')}catch(e){}
 return{
  sound:typeof alarmSoundOn==='undefined'?true:!!alarmSoundOn,
  vib:typeof alarmVib==='undefined'?true:!!alarmVib,
  voice:typeof voiceAlerts==='undefined'?false:!!voiceAlerts,
  quietOn:!!sigAlarm.quietOn,quietFrom:sigAlarm.quietFrom||'23:00',quietTo:sigAlarm.quietTo||'07:00',
  cooldown:sigAlarm.cooldown||30,sens:sigAlarm.sens||'balanced',scope:sigAlarm.scope||'all',
  buy:!!sigAlarm.buy,sell:!!sigAlarm.sell,
  watch:(typeof watchlist!=='undefined'?watchlist:[]),favSyms,
  alerts:(typeof alerts!=='undefined'?alerts:[]).map(a=>({symbol:a.symbol,type:a.type,value:a.value||0,cur:a.cur||'usd',repeat:!!a.repeat})),
  holdings:(typeof holdings!=='undefined'?holdings:[]).map(h=>({sym:h.sym,sl:h.sl||0,tp:h.tp||0,trail:h.trail||0,peak:h.peak||0})),
  dca:(typeof dcaPlans!=='undefined'?dcaPlans:[]).map(d=>({sym:d.sym,due:(typeof dcaNextDue==='function'?dcaNextDue(d):0),amount:d.amountUsd||0})),
  pd:(typeof pdSettings!=='undefined'?pdSettings:{pump:true,dump:true,scope:'all'}),
   dataSaver:(typeof dataSaver!=='undefined'?!!dataSaver:false),
   telegram:(typeof tgSettings!=='undefined'?{on:!!tgSettings.on,token:tgSettings.token||'',chatId:tgSettings.chatId||'',botUsername:tgSettings.botUsername||'',detail:tgSettings.detail==='full'?'full':'summary',priority:tgSettings.priority!==false,dirState:(typeof tgDirStateLoad==='function'?tgDirStateLoad():{})}:{on:false,token:'',chatId:'',botUsername:'',detail:'summary',priority:true})
 }}
function syncBgConfig(){try{if(window.Android&&Android.syncBackgroundConfig)Android.syncBackgroundConfig(JSON.stringify(bgConfig()))}catch(e){}}
function saveBgMode(){try{localStorage.setItem('bgMode',JSON.stringify(bgMode))}catch(e){}}
function bgNativeStart(){try{
 if(window.Android&&Android.setBackgroundModeEco)Android.setBackgroundModeEco(bgMode.on,bgMode.interval||10,bgMode.eco!==false,JSON.stringify(bgConfig()));
 else if(window.Android&&Android.setBackgroundMode)Android.setBackgroundMode(bgMode.on,bgMode.interval||10,JSON.stringify(bgConfig()));
 else return false;return true}catch(e){return false}}
function setBgEco(on){bgMode.eco=!!on;saveBgMode();if(bgMode.on)bgNativeStart();
 toast(on?'🔋 حالت کم‌مصرف پس‌زمینه روشن شد':'🔋 حالت کم‌مصرف پس‌زمینه خاموش شد؛ بررسی با فاصله ثابت انجام می‌شود');
 setTimeout(refreshBgUI,700)}
function setBgMode(on){
 bgMode.on=!!on;saveBgMode();
 if(!bgNativeStart())toast('⚠️ سرویس پس‌زمینه فقط در برنامه اندرویدی کار می‌کند');
 toast(bgMode.on?'🌙 فعالیت در پس‌زمینه روشن شد؛ آلارم‌ها هنگام بسته بودن برنامه هم می‌آیند':'🌙 فعالیت در پس‌زمینه خاموش شد');
 setTimeout(refreshBgUI,700)}
function setBgInterval(v){
 bgMode.interval=Math.max(1,Math.min(60,parseInt(v)||10));saveBgMode();
 if(bgMode.on)bgNativeStart();
 toast('⏱️ فاصله بررسی پس‌زمینه: هر '+bgMode.interval+' دقیقه'+(bgMode.interval<=3?' ⚠️ مصرف باتری بیشتر می‌شود':''));
 setTimeout(refreshBgUI,700)}
function bgTestAlarm(){try{if(window.Android&&Android.scheduleTestBgAlarm){Android.scheduleTestBgAlarm();
 toast('🧪 آلارم تست تنظیم شد؛ برنامه را کامل ببند، ۱ دقیقه بعد اعلان می‌آید');setTimeout(refreshBgUI,700);return}}catch(e){}
 toast('⚠️ تست آلارم فقط در برنامه اندرویدی کار می‌کند')}
function bgExactAlarm(){try{if(window.Android&&Android.openExactAlarmSettings)Android.openExactAlarmSettings()}catch(e){}}
function bgBattery(){try{if(window.Android&&Android.openBatterySettings)Android.openBatterySettings()}catch(e){}}
function bgAutostart(){try{if(window.Android&&Android.openAutostartSettings)Android.openAutostartSettings()}catch(e){}}
function refreshBgUI(){
 const t=$('bgToggle'),sel=$('bgInterval'),st=$('bgStatus'),ecoEl=$('bgEco');if(!t)return;
 if(ecoEl)ecoEl.checked=bgMode.eco!==false;
 let native=null;try{if(window.Android&&Android.backgroundStatus)native=JSON.parse(Android.backgroundStatus())}catch(e){}
 if(native&&typeof native.enabled==='boolean'&&native.enabled!==bgMode.on){bgMode.on=native.enabled;saveBgMode()}
 t.checked=!!bgMode.on;
 if(sel)sel.value=String(bgMode.interval||10);
 if(!st)return;
 if(!native){st.textContent='وضعیت: '+(bgMode.on?'🌙 روشن (در برنامه اندرویدی فعال می‌شود)':'⚪ خاموش');return}
 const last=native.lastCheck?new Date(native.lastCheck).toLocaleString('fa-IR'):'هنوز بررسی نشده';
 const eff=native.effectiveInterval||native.interval||bgMode.interval;
 const perDay=Math.round(1440/Math.max(1,eff));
 const next=native.nextCheck&&native.nextCheck>Date.now()?new Date(native.nextCheck).toLocaleString('fa-IR'):'—';
 st.innerHTML='وضعیت: '+(native.enabled?(native.running?'🌙 <b>فعال در پس‌زمینه، حتی با بستن برنامه</b> (فقط «توقف اجباری» آن را متوقف می‌کند)':'🌙 روشن (در حال شروع…)'):'⚪ <b>خاموش</b>')
  +'<br>فاصله انتخابی: هر '+(native.interval||bgMode.interval)+' دقیقه · فاصله واقعی فعلی: هر '+eff+' دقیقه'
  +(bgMode.eco!==false?' (کم‌مصرف و تطبیقی)':' (ثابت)')+' · حدود '+perDay+' بررسی در روز'
  +(native.batteryLevel>=0?'<br>🔋 باتری گوشی: '+native.batteryLevel+'٪'+(native.charging?' (در حال شارژ)':'')+(native.powerSave?' · حالت ذخیره باتری روشن است':''):'')
  +(native.appMemoryMB?'<br>🧠 حافظه فعلی برنامه: حدود '+native.appMemoryMB+' مگابایت از سقف '+native.appMemoryMaxMB+' مگابایت':'')
  +(native.checksToday?'<br>بررسی‌های انجام‌شده امروز: '+native.checksToday:'')
  +'<br>آخرین بررسی پس‌زمینه: '+last+'<br>بررسی بعدی: '+next
  +(native.lastResult?'<br>'+native.lastResult:'')
  +'<br>باتری بدون محدودیت: '+(native.batteryExempt?'✅ اجازه داده شده':'⚠️ هنوز اجازه داده نشده؛ دکمه «اجازه باتری بدون محدودیت» را بزن تا گوشی سرویس را نکشد.')
  +'<br>🔔 اجازه اعلان: '+(native.notifPerm&&native.notifEnabled!==false?'✅ داده شده':'⚠️ داده نشده؛ در تنظیمات گوشی برای کریپتوپالس اعلان را اجازه بده، وگرنه آلارم دیده نمی‌شود.')
  +(native.channelImportance===0?'<br>⚠️ کانال اعلان آلارم‌ها در تنظیمات گوشی خاموش است؛ روشنش کن.':'')
  +'<br>⏰ آلارم دقیق اندروید: '+(native.exactAlarm?'✅ مجاز است':'⚠️ مجاز نیست؛ دکمه «اجازه آلارم دقیق» را بزن تا بررسی‌ها سر وقت انجام شود.')
  +'<br>📋 ذخیره‌شده برای پس‌زمینه: '+(native.cfgAlerts||0)+' آلارم دستی · '+(native.cfgFavs||0)+' علاقه‌مندی · '+(native.cfgHoldings||0)+' دارایی پورتفوی'
  +(native.testLog?'<br>'+native.testLog:'')}
(function(){
 refreshBgUI();syncBgConfig();
 if(bgMode.on)bgNativeStart();
 setInterval(()=>{syncBgConfig();const el=document.getElementById('tab-settings');if(el&&el.classList.contains('on'))refreshBgUI()},60000);
 window.addEventListener('pagehide',()=>{syncBgConfig()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){syncBgConfig();
   // آزادسازی حافظه هنگام رفتن به پس‌زمینه: کش‌های سنگین خالی می‌شوند؛ WebSocket زنده هم با stopLive بسته می‌شود.
   try{if(typeof pdCache!=='undefined'){pdCache.klines={};pdCache.whale={};pdCache.dex={};pdCache.arb={};pdCache.futAdv={};
     const sk=Object.keys(pdCache.social||{});if(sk.length>60)sk.slice(0,sk.length-60).forEach(k=>delete pdCache.social[k]);}}catch(e){}
   try{if(typeof indCache!=='undefined'){const ik=Object.keys(indCache);if(ik.length>24)ik.slice(0,ik.length-24).forEach(k=>delete indCache[k]);}}catch(e){}
  }else refreshBgUI()});
})();


// ===== نسخه ۴٫۹: 🇺🇸 آیکون داده‌های اقتصادی آمریکا + اخبار زنده =====
(function(){try{if(!localStorage.getItem('econPinnedV49')){
  if(typeof pinnedFeats!=='undefined'&&!pinnedFeats.includes('econ')){
    pinnedFeats=['econ',...pinnedFeats].slice(0,12);saveFeatPrefs();renderQuickStrip();}
  localStorage.setItem('econPinnedV49','1');}}catch(e){}})();
const ECON_NEWS_FEEDS=[
 ['Federal Reserve (رسمی)','https://www.federalreserve.gov/feeds/press_all.xml',false],
 ['BLS (رسمی)','https://www.bls.gov/feed/news_release.rss',false],
 ['CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/',true],
 ['Cointelegraph','https://cointelegraph.com/rss',true]];
const ECON_NEWS_KW=/(federal reserve|\bfed\b|fomc|inflation|\bcpi\b|\bppi\b|\bpce\b|jobs report|nonfarm|payroll|unemployment|jobless|interest rate|rate cut|rate hike|gdp|retail sales|treasury yield|dollar index|powell)/i;
function econNewsFilter(items,onlyEcon){
  const arr=(items||[]).filter(it=>it&&it.title&&it.link);
  return onlyEcon?arr.filter(it=>ECON_NEWS_KW.test(it.title+' '+(it.description||''))):arr;}
let econNewsLoading=false,econNewsT=0;
async function loadEconNews(manual,btn){
  const el=$('econNewsList'),st=$('econNewsStatus');if(!el)return;
  if(econNewsLoading)return;
  if(!manual&&econNewsT&&Date.now()-econNewsT<10*60000)return;
  econNewsLoading=true;if(manual&&btn)setBtnLoading(btn,true);
  if(st)st.textContent='در حال دریافت اخبار از فدرال رزرو، BLS، CoinDesk و Cointelegraph…';
  const all=[],failed=[];
  await Promise.allSettled(ECON_NEWS_FEEDS.map(async([name,url,onlyEcon])=>{
    try{const d=await fj('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(url),15000);
      if(d.status!=='ok'||!d.items||!d.items.length)throw new Error('empty');
      econNewsFilter(d.items,onlyEcon).slice(0,8).forEach(it=>all.push({name,it}));
    }catch(e){failed.push(name)}}));
  econNewsLoading=false;if(manual&&btn)setBtnLoading(btn,false);
  if(!all.length){
    el.innerHTML='<p class="small">دریافت اخبار اقتصادی ناموفق بود؛ اینترنت/VPN را بررسی و دوباره تلاش کن. خبر ساختگی نمایش داده نمی‌شود.</p>';
    if(st)st.textContent='منابع پاسخ ندادند: '+failed.join('، ');
    if(manual)toast('⚠️ دریافت اخبار اقتصادی آمریکا ناموفق بود');return;}
  econNewsT=Date.now();
  all.sort((a,b)=>new Date(String(b.it.pubDate||'').replace(' ','T'))-new Date(String(a.it.pubDate||'').replace(' ','T')));
  el.innerHTML=all.slice(0,15).map(({name,it})=>{
    const sum=(typeof newsFaSummary==='function')?newsFaSummary(it.title||''):null;
    const t=it.pubDate?new Date(String(it.pubDate).replace(' ','T')).toLocaleString('fa-IR'):'';
    let dom='';try{dom=new URL(it.link).hostname.replace(/^www\./,'')}catch(e){}
    const safe=dom&&typeof OFFICIAL_DOMAINS!=='undefined'&&OFFICIAL_DOMAINS.some(d=>dom===d||dom.endsWith('.'+d));
    return '<div class="newsItem"><div class="nt" style="direction:ltr;text-align:left">'+escHtml(it.title||'')+'</div>'+
     (sum?'<p class="small">🇮🇷 خلاصه ماشینی: '+escHtml(sum.summary)+'</p>':'')+
     '<div class="small">'+escHtml(name)+(t?' · '+t:'')+(dom?' · دامنه: <span style="direction:ltr;display:inline-block">'+escHtml(dom)+'</span>':'')+'<br>'+
     (safe?'<a href="#" onclick="event.preventDefault();openExternal(decodeURIComponent(\''+encodeURIComponent(it.link)+'\'))">🔗 متن اصلی خبر</a>'
          :'⚠️ لینک تأیید نشده و قابل کلیک نیست')+'</div></div>'}).join('')+
   '<p class="small">خلاصه فارسی ماشینی بر اساس واژه‌نامه بازار است و ممکن است دقیق نباشد؛ پیش‌بینی داده‌ها در منبع عمومی رایگان موجود نیست و عدد یا خبر ساختگی نمایش داده نمی‌شود.</p>';
  if(st)st.textContent='آخرین بروزرسانی اخبار: '+new Date(econNewsT).toLocaleString('fa-IR')+
    (failed.length?' · این منابع فعلاً پاسخ ندادند: '+failed.join('، '):' · همه منابع پاسخ دادند');
  if(manual)toast('🇺🇸 اخبار اقتصادی آمریکا بروزرسانی شد');}
const _gotoTabV49=gotoTab;
gotoTab=function(name){_gotoTabV49(name);if(name==='econ')loadEconNews(false)};
setInterval(()=>{const t=document.getElementById('tab-econ');
  if(t&&t.classList.contains('on')&&!document.hidden)loadEconNews(false)},10*60000);

// ===== نسخه ۵٫۰: 👛 کیف پول‌های معتبر =====
// WALLETGUIDE-PURE-START
const WALLET_GUIDE=[
 {id:'ledger',name:'Ledger',icon:'🔐',type:'hardware',typeFa:'سخت‌افزاری + اپ Ledger Wallet',coins:['btc','eth','sol','ton'],nets:'Bitcoin، Ethereum و شبکه‌های EVM، Solana، TON و صدها ارز دیگر',use:'نگهداری بلندمدت مبلغ اصلی با امنیت بالا؛ امضای تراکنش روی خود دستگاه.',pros:'کلید خصوصی از دستگاه بیرون نمی‌آید؛ پشتیبانی ارز و شبکه زیاد؛ اپ رسمی کامل.',cons:'هزینه خرید دستگاه؛ برای هر شبکه باید اپ همان شبکه را روی دستگاه نصب کنی.',site:'https://www.ledger.com',dl:'https://www.ledger.com/ledger-live',dlLabel:'⬇️ دانلود رسمی Ledger Wallet'},
 {id:'trezor',name:'Trezor',icon:'🛡️',type:'hardware',typeFa:'سخت‌افزاری + اپ Trezor Suite',coins:['btc','eth','sol'],nets:'Bitcoin، Ethereum و شبکه‌های EVM، Solana و ارزهای اصلی',use:'نگهداری بلندمدت با نرم‌افزار متن‌باز؛ مناسب بیت‌کوین و دارایی اصلی.',pros:'فریم‌ور و Suite متن‌باز و قابل بررسی؛ تجربه ساده و شفاف.',cons:'هزینه خرید دستگاه؛ بعضی ارزها/شبکه‌ها در Suite نیستند و کیف پول واسط می‌خواهند.',site:'https://trezor.io',dl:'https://trezor.io/trezor-suite',dlLabel:'⬇️ دانلود رسمی Trezor Suite'},
 {id:'trust',name:'Trust Wallet',icon:'📱',type:'mobile',typeFa:'نرم‌افزاری موبایل (چندشبکه‌ای)',coins:['btc','eth','sol','ton'],nets:'Bitcoin، Ethereum/BNB و EVMها، Solana، Tron، TON و شبکه‌های زیاد',use:'کیف پول روزمره موبایل برای چند ارز و چند شبکه در یک اپ.',pros:'ساده و کامل؛ ارز و شبکه زیاد؛ مرورگر dApp و سواپ داخلی.',cons:'کیف پول گرم است؛ برای مبلغ اصلی سخت‌افزاری امن‌تر است؛ سواپ داخلی کارمزد دارد.',site:'https://trustwallet.com',dl:'https://play.google.com/store/apps/details?id=com.wallet.crypto.trustapp',dlLabel:'⬇️ دانلود رسمی از Google Play'},
 {id:'metamask',name:'MetaMask',icon:'🦊',type:'mobile',typeFa:'نرم‌افزاری موبایل و افزونه مرورگر',coins:['eth'],nets:'Ethereum و همه شبکه‌های EVM (BNB، Polygon، Arbitrum، Base و…)',use:'کار با دیفای و dAppهای اتریوم و شبکه‌های EVM.',pros:'استاندارد دیفای EVM؛ اتصال به بیشتر سایت‌های Web3؛ قابل اتصال به Ledger/Trezor.',cons:'بیت‌کوین و سولانا و ترون بومی ندارد؛ مراقب سایت و افزونه جعلی باش.',site:'https://metamask.io',dl:'https://metamask.io/download/',dlLabel:'⬇️ دانلود رسمی MetaMask'},
 {id:'phantom',name:'Phantom',icon:'👻',type:'mobile',typeFa:'نرم‌افزاری موبایل و افزونه مرورگر',coins:['sol','btc','eth'],nets:'Solana (اصلی)، Ethereum و Bitcoin',use:'بهترین انتخاب روزمره برای سولانا، توکن‌های SPL و NFT سولانا.',pros:'سریع و خوش‌ساخت؛ سواپ و استیکینگ سولانا داخلی؛ هشدار تراکنش مشکوک.',cons:'تمرکزش سولاناست؛ کیف پول گرم است و مبلغ اصلی را سخت‌افزاری نگه دار.',site:'https://phantom.com',dl:'https://phantom.com/download',dlLabel:'⬇️ دانلود رسمی Phantom'},
 {id:'rabby',name:'Rabby',icon:'🐰',type:'mobile',typeFa:'نرم‌افزاری موبایل و افزونه مرورگر',coins:['eth'],nets:'Ethereum و شبکه‌های EVM زیاد',use:'دیفای EVM حرفه‌ای‌تر؛ قبل از امضا نتیجه تراکنش را شبیه‌سازی می‌کند.',pros:'هشدار ریسک و شبیه‌سازی تراکنش؛ تعویض خودکار شبکه؛ مناسب کاربر دیفای.',cons:'فقط EVM؛ برای تازه‌کار کمی شلوغ‌تر از MetaMask است.',site:'https://rabby.io',dl:'https://rabby.io/',dlLabel:'⬇️ دانلود رسمی از سایت Rabby'},
 {id:'bluewallet',name:'BlueWallet',icon:'🔵',type:'mobile',typeFa:'نرم‌افزاری موبایل (فقط بیت‌کوین)',coins:['btc'],nets:'Bitcoin و Lightning',use:'نگهداری و پرداخت بیت‌کوین روی موبایل، با پشتیبانی Lightning.',pros:'متن‌باز و تخصصی بیت‌کوین؛ فقط‌خواندنی و اتصال به سخت‌افزاری هم دارد.',cons:'فقط بیت‌کوین است؛ ارزهای دیگر را نگه نمی‌دارد.',site:'https://bluewallet.io',dl:'https://bluewallet.io/',dlLabel:'⬇️ دانلود رسمی از سایت BlueWallet'},
 {id:'electrum',name:'Electrum',icon:'⚡',type:'desktop',typeFa:'نرم‌افزاری دسکتاپ و موبایل (فقط بیت‌کوین)',coins:['btc'],nets:'Bitcoin و Lightning',use:'بیت‌کوین حرفه‌ای روی کامپیوتر؛ کنترل کارمزد و اتصال به Ledger/Trezor.',pros:'قدیمی، سبک و متن‌باز؛ کنترل کامل UTXO و کارمزد؛ مناسب کاربر حرفه‌ای.',cons:'رابطش ساده و قدیمی است؛ فقط بیت‌کوین؛ دانلود فقط از electrum.org.',site:'https://electrum.org',dl:'https://electrum.org/#download',dlLabel:'⬇️ دانلود رسمی Electrum'},
 {id:'tonkeeper',name:'Tonkeeper (Keeper)',icon:'💎',type:'mobile',typeFa:'نرم‌افزاری موبایل',coins:['ton'],nets:'TON و توکن‌های شبکه تون',use:'نگهداری TON و کار با اپ‌های شبکه تون و تلگرام.',pros:'رسمی‌ترین تجربه کاربری تون؛ سریع و ساده؛ سواپ داخلی.',cons:'فقط شبکه تون؛ مراقب اپ و ربات جعلی با اسم مشابه باش.',site:'https://tonkeeper.com',dl:'https://tonkeeper.com/',dlLabel:'⬇️ دانلود رسمی از سایت Tonkeeper'},
 {id:'safepal',name:'SafePal',icon:'🧰',type:'hardware',typeFa:'سخت‌افزاری + اپ موبایل',coins:['btc','eth','sol','ton'],nets:'Bitcoin، Ethereum/EVM، Solana، Tron، TON و شبکه‌های زیاد',use:'سخت‌افزاری اقتصادی چندشبکه‌ای با اپ موبایل کامل.',pros:'قیمت مناسب‌تر از رقبا؛ ارز و شبکه زیاد؛ اپ موبایل پرامکانات.',cons:'اعتبار و سابقه‌اش از Ledger/Trezor کمتر است؛ فقط از سایت رسمی بخر.',site:'https://www.safepal.com',dl:'https://www.safepal.com/download',dlLabel:'⬇️ دانلود رسمی SafePal'}];
function walletGuideFilter(list,filter,q){
 q=String(q||'').trim().toLowerCase();
 return (list||[]).filter(w=>{
  if(filter&&filter!=='all'){
   if(filter==='hardware'||filter==='mobile'){if(w.type!==filter)return false}
   else if(!w.coins.includes(filter))return false;}
  if(!q)return true;
  return (w.name+' '+w.typeFa+' '+w.nets+' '+w.use+' '+w.coins.join(' ')).toLowerCase().includes(q);});}
// WALLETGUIDE-PURE-END
let walletFilter='all';
function setWalletFilter(f){walletFilter=f;
 document.querySelectorAll('#walletFilters button').forEach(b=>b.classList.toggle('on',b.dataset.wf===f));
 renderWalletGuide()}
function walletLinkBtn(raw,label){
 const v=safeTradeUrl(raw);
 if(!v)return '<button class="buyNowBtn" disabled>'+escHtml(label)+' — لینک تأیید نشده ⚠️</button>';
 return '<button class="buyNowBtn" onclick="openExternal(decodeURIComponent(\''+enc(v.url)+'\'))">'+escHtml(label)+'<span class="dom2">'+escHtml(v.domain)+'</span></button>'}
function renderWalletGuide(){
 const el=$('walletGuideList');if(!el)return;
 const q=($('walletSearch')||{}).value||'';
 const items=walletGuideFilter(WALLET_GUIDE,walletFilter,q);
 const cnt=$('walletCount');if(cnt)cnt.textContent=items.length+' کیف پول معتبر نشان داده می‌شود (از '+WALLET_GUIDE.length+' کیف پول منتخب).';
 if(!items.length){el.innerHTML='<div class="card"><div class="featEmpty">🔍 کیف پولی با این فیلتر پیدا نشد؛ فیلتر یا کلمه دیگری امتحان کن.</div></div>';return}
 el.innerHTML=items.map(w=>{
  const site=safeTradeUrl(w.site);
  return '<div class="card"><h3>'+w.icon+' <span style="direction:ltr;display:inline-block">'+escHtml(w.name)+'</span></h3>'+
  '<div class="row"><span>نوع</span><b>'+escHtml(w.typeFa)+'</b></div>'+
  '<div class="row"><span>ارز و شبکه</span><b>'+escHtml(w.nets)+'</b></div>'+
  '<p class="small">🎯 <b>کاربرد:</b> '+escHtml(w.use)+'<br>✅ <b>مزایا:</b> '+escHtml(w.pros)+'<br>⚠️ <b>معایب:</b> '+escHtml(w.cons)+'</p>'+
  '<div class="row"><span>🌐 آدرس سایت رسمی</span><b style="direction:ltr">'+escHtml(site?site.domain:w.site)+'</b></div>'+
  '<button class="miniBtn" onclick="copyText(decodeURIComponent(\''+enc(w.site)+'\'))">📋 کپی آدرس رسمی</button> '+
  (site?'<button class="miniBtn" onclick="openExternal(decodeURIComponent(\''+enc(site.url)+'\'))">🌐 سایت رسمی · '+escHtml(site.domain)+'</button>':'<span class="small">⚠️ لینک سایت تأیید نشده</span>')+
  walletLinkBtn(w.dl,w.dlLabel)+'</div>'}).join('')}
const _gotoTabV50=gotoTab;
gotoTab=function(name){_gotoTabV50(name);if(name==='walletguide')renderWalletGuide()};
renderWalletGuide();

// ===== نسخه ۵٫۱: پولیش رابط کاربری (اسکلتون، انیمیشن، کشیدن برای بروزرسانی، سوایپ، باتم‌شیت، کراس‌هیر، لمس طولانی، دکمه شناور) =====
// UI51-PURE-START
function skeletonHTML(n){let h='';for(let i=0;i<(n||6);i++)h+='<div class="skelRow" aria-hidden="true"><div class="skel skelCirc"></div><div class="skelCol"><div class="skel skelLine" style="width:55%"></div><div class="skel skelLine" style="width:35%"></div></div><div class="skel skelPrice"></div></div>';return h}
function emptyStateHTML(icon,title,desc,btnLabel,btnFn){return '<div class="emptyState"><span class="esIc">'+icon+'</span><b>'+title+'</b><span>'+desc+'</span>'+(btnLabel?'<button class="btn" onclick="'+btnFn+'">'+btnLabel+'</button>':'')+'</div>'}
function errorStateHTML(desc,retryFn){return '<div class="emptyState errState"><span class="esIc">📡</span><b>اتصال برقرار نشد</b><span>'+desc+'</span><button class="btn" onclick="'+retryFn+'">🔄 تلاش دوباره</button></div>'}
function swipeTabDir(dx,dy,dt){if(dt>600||Math.abs(dx)<80||Math.abs(dy)>Math.abs(dx)*0.6)return 0;return dx<0?1:-1}
function ptrShouldRefresh(dy,threshold){return dy>=(threshold||70)}
function crosshairIndex(xRatio,n){if(!n||n<2)return 0;const i=Math.round(xRatio*(n-1));return Math.max(0,Math.min(n-1,i))}
// UI51-PURE-END
let uiAnim=true,fabAssistant=true;
try{uiAnim=localStorage.getItem('uiAnim')!=='0';fabAssistant=localStorage.getItem('fabAssistant')!=='0'}catch(e){}
const reduceMotion=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function applyUiAnim(){const on=uiAnim&&!reduceMotion;
 document.body.classList.toggle('uiAnim',on);document.body.classList.toggle('noAnim',!on);
 document.body.classList.toggle('fabOn',fabAssistant);
 const t=$('uiAnimToggle');if(t)t.checked=uiAnim;
 const f=$('fabToggle');if(f)f.checked=fabAssistant}
function setUiAnim(on){uiAnim=!!on;try{localStorage.setItem('uiAnim',on?'1':'0')}catch(e){}applyUiAnim();
 toast(on?'✨ انیمیشن‌های رابط کاربری روشن شد':'انیمیشن‌های رابط کاربری خاموش شد')}
function setFabAssistant(on){fabAssistant=!!on;try{localStorage.setItem('fabAssistant',on?'1':'0')}catch(e){}applyUiAnim();
 toast(on?'🎙️ دکمه شناور دستیار روشن شد':'دکمه شناور دستیار پنهان شد')}
function fabTap(){tapVibrate();gotoTab('assistant')}
function clearCoinSearch(){const q=$('search');if(q){q.value='';q.dispatchEvent(new Event('input',{bubbles:true}))}window.scrollTo(0,0)}
function hapticKey(){tapVibrate()}
// اسکلتون اولیه فهرست بازار
(function(){const cl=$('coinList');if(cl&&!cl.innerHTML.trim())cl.innerHTML=skeletonHTML(7)})();
// ترنزیشن نرم بین تب‌ها
const _gotoTabV51=gotoTab;
gotoTab=function(name){_gotoTabV51(name);
 const t=document.getElementById('tab-'+name);
 if(t&&uiAnim&&!reduceMotion){t.classList.remove('tabEnter');void t.offsetWidth}
 const fab=$('fabAssistant');if(fab)fab.style.display=(name==='assistant'||name==='settings')?'none':''};
// باتم‌شیت صفحه ارز: باز شدن نرم + کشیدن دستگیره به پایین برای بستن
const _openCoinV51=openCoin;
openCoin=function(id,gotoInd){const r=_openCoinV51(id,gotoInd);
 const m=$('modal');if(m){m.style.display='flex';m.classList.remove('open');void m.offsetWidth;m.classList.add('open');
  const sh=$('coinSheet');if(sh)sh.scrollTop=0}
 return r};
const _closeModalV51=closeModal;
closeModal=function(){const m=$('modal');if(m)m.classList.remove('open');_closeModalV51()};
(function(){const h=$('sheetHandle'),sh=$('coinSheet');if(!h||!sh)return;
 let y0=null;
 h.addEventListener('pointerdown',e=>{y0=e.clientY;h.setPointerCapture&&h.setPointerCapture(e.pointerId)});
 h.addEventListener('pointermove',e=>{if(y0==null)return;const dy=e.clientY-y0;
  if(dy>0)sh.style.transform='translateY('+Math.min(dy,220)+'px)'});
 const end=e=>{if(y0==null)return;const dy=e.clientY-y0;y0=null;sh.style.transform='';
  if(dy>90){hapticKey();closeModal()}};
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end)})();
// کشیدن صفحه بازار به پایین برای بروزرسانی + سوایپ بین تب‌های اصلی
const MAIN_TABS=['market','signals','pumpdump','futures','favs','portfolio','yield','menu','settings'];
function currentMainTab(){const on=document.querySelector('nav button.on');
 return on?on.dataset.tab:'market'}
(function(){let sx=0,sy=0,st=0,ptr=false,gestureBlocked=false;
 const HSTRIP='input,select,textarea,nav,#iconRail,#quickStrip,#quickStripWrap,.setNav,canvas,.searchWrap';
 const bar=()=>$('ptrBar');
 document.addEventListener('touchstart',e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;st=Date.now();
  gestureBlocked=!!(e.target.closest&&e.target.closest(HSTRIP));
  ptr=!gestureBlocked&&window.scrollY<=2&&currentMainTab()==='market'&&$('modal').style.display!=='flex'},{passive:true});
 document.addEventListener('touchmove',e=>{if(!ptr)return;const t=e.touches[0],dy=t.clientY-sy;
  if(dy>8&&Math.abs(t.clientX-sx)<dy){const b=bar();if(!b)return;
   const h=Math.min(64,dy*0.55);b.style.height=h+'px';
   b.classList.toggle('ready',ptrShouldRefresh(dy));
   $('ptrTxt').textContent=ptrShouldRefresh(dy)?'رها کن تا بروزرسانی شود 🔄':'برای بروزرسانی بکش ⬇️'}},{passive:true});
 document.addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy,dt=Date.now()-st;
  const b=bar();
  if(ptr&&ptrShouldRefresh(dy)&&Math.abs(dx)<dy){hapticKey();
   if(b){b.classList.add('spin');b.style.height='46px';$('ptrTxt').textContent='در حال بروزرسانی…'}
   Promise.resolve(loadAll(true,null)).finally(()=>{if(b){b.classList.remove('spin','ready');b.style.height='0'}});
   ptr=false;return}
  if(b){b.classList.remove('ready');b.style.height='0'}
  ptr=false;
  if(gestureBlocked||$('modal').style.display==='flex'||(e.target.closest&&e.target.closest(HSTRIP)))return;
  const dir=swipeTabDir(dx,dy,dt);if(!dir)return;
  const cur=MAIN_TABS.indexOf(currentMainTab());if(cur<0)return;
  const nx=cur+dir;if(nx<0||nx>=MAIN_TABS.length)return;
  hapticKey();gotoTab(MAIN_TABS[nx])},{passive:true})})();
// نسخه ۶٫۷: بعد از کشیدن نوارهای افقی، کلیک اشتباهی روی آیکون گرفته نمی‌شود
(function(){let dsx=0,dsy=0,dragged=false;
 document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('#quickStrip,#iconRail')){dsx=e.clientX;dsy=e.clientY;dragged=false}},{passive:true});
 document.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-dsx)>10&&Math.abs(e.clientX-dsx)>Math.abs(e.clientY-dsy))dragged=true},{passive:true});
 document.addEventListener('click',e=>{if(dragged&&e.target.closest&&e.target.closest('#quickStrip,#iconRail')){e.preventDefault();e.stopPropagation();dragged=false}},true)})();
// لمس طولانی روی ارز: گزینه‌های سریع
let quickCoinId=null,suppressClickUntil=0;
function closeQuick(){const q=$('quickSheet');if(q){q.style.display='none';q.classList.remove('open')}}
function openQuick(id){const c=coins.find(x=>x.id===id);if(!c)return;quickCoinId=id;hapticKey();
 const sym=c.symbol.toUpperCase();
 $('quickBody').innerHTML='<h3 style="margin:2px 0"><span style="direction:ltr;display:inline-block">'+c.name+'</span> <span class="small">'+sym+' · '+money(c.current_price)+'</span></h3>'
 +'<div class="quickGrid">'
 +'<button class="quickAct" onclick="quickAct(\'fav\')"><span class="qaIc">⭐</span>علاقه‌مندی</button>'
 +'<button class="quickAct" onclick="quickAct(\'alarm\')"><span class="qaIc">🔔</span>ساخت آلارم</button>'
 +'<button class="quickAct" onclick="quickAct(\'paper\')"><span class="qaIc">🧪</span>خرید آزمایشی</button>'
 +'<button class="quickAct" onclick="quickAct(\'share\')"><span class="qaIc">📤</span>اشتراک‌گذاری</button>'
 +'<button class="quickAct" onclick="quickAct(\'ind\')"><span class="qaIc">📈</span>اندیکاتورها</button>'
 +'<button class="quickAct" onclick="quickAct(\'open\')"><span class="qaIc">🪙</span>صفحه کامل ارز</button>'
 +'</div><button class="btn" onclick="closeQuick()">بستن</button>';
 const q=$('quickSheet');q.style.display='flex';q.classList.remove('open');void q.offsetWidth;q.classList.add('open')}
function quickAct(act){const c=coins.find(x=>x.id===quickCoinId);closeQuick();if(!c)return;
 const sym=c.symbol.toUpperCase();
 if(act==='fav')toggleFav(c.id);
 else if(act==='alarm')coinQuickAlarm(sym);
 else if(act==='paper')paperQuick(sym,'buy');
 else if(act==='share')shareCoinText(c.id);
 else if(act==='ind')openCoin(c.id,true);
 else openCoin(c.id)}
(function(){let timer=null,sx=0,sy=0;
 document.addEventListener('pointerdown',e=>{
  const row=e.target.closest('.coin');if(!row)return;
  if(e.target.closest('button'))return;
  let id=row.dataset.openCoin;
  if(!id){const oc=row.getAttribute('onclick')||'';const m=oc.match(/openCoin\('([^']+)'\)/);id=m&&m[1]}
  if(!id)return;sx=e.clientX;sy=e.clientY;
  clearTimeout(timer);
  timer=setTimeout(()=>{suppressClickUntil=Date.now()+700;openQuick(id)},560)});
 const cancel=()=>clearTimeout(timer);
 document.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-sx)>12||Math.abs(e.clientY-sy)>12)cancel()},{passive:true});
 document.addEventListener('pointerup',cancel);document.addEventListener('pointercancel',cancel);
 document.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.preventDefault();e.stopPropagation()}},true)})();
// کراس‌هیر نمودار قیمت: لمس روی نمودار، قیمت و زمان کندل را نشان می‌دهد
function attachCrosshair(){const cv=$('priceChart');if(!cv||cv.dataset.crossBound)return;cv.dataset.crossBound='1';
 let wrap=cv.parentElement;
 if(!wrap.classList.contains('chartWrap')){wrap=document.createElement('div');wrap.className='chartWrap';
  cv.parentNode.insertBefore(wrap,cv);wrap.appendChild(cv)}
 let tip=$('chartTip'),cross=$('chartCross');
 if(!tip){tip=document.createElement('div');tip.id='chartTip';wrap.appendChild(tip);
  cross=document.createElement('div');cross.id='chartCross';wrap.appendChild(cross)}
 const show=e=>{if(typeof drawMode!=='undefined'&&drawMode!=='none')return;
  const k=(typeof indState!=='undefined')&&indState.data;if(!k||!k.closes||k.closes.length<2)return;
  const r=cv.getBoundingClientRect(),t=e.touches&&e.touches[0]?e.touches[0]:e;
  const ratio=Math.max(0,Math.min(1,(t.clientX-r.left)/r.width));
  const N=Math.min(120,k.closes.length),off=k.closes.length-N;
  const idx=off+crosshairIndex(ratio,N),price=k.closes[idx];
  const time=k.times&&k.times[idx]?new Date(k.times[idx]).toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  tip.innerHTML='<b>'+money(price)+'</b>'+(usdtToman?'<br>'+fmt(price*usdtToman,0)+' تومان':'')+(time?'<br>'+time:'');
  tip.style.display='block';cross.style.display='block';
  const xPx=ratio*r.width;cross.style.insetInlineStart='auto';cross.style.left=xPx+'px';
  tip.style.left=Math.max(4,Math.min(r.width-130,xPx-55))+'px';tip.style.top='8px'};
 const hide=()=>{tip.style.display='none';cross.style.display='none'};
 cv.addEventListener('pointermove',show);cv.addEventListener('pointerdown',show);
 cv.addEventListener('pointerleave',hide);cv.addEventListener('pointerup',()=>setTimeout(hide,1600))}
// اتصال کراس‌هیر هر بار که صفحه ارز و نمودار ساخته می‌شود
const _openCoinV51b=openCoin;
openCoin=function(id,gotoInd){const r=_openCoinV51b(id,gotoInd);
 setTimeout(attachCrosshair,600);setTimeout(attachCrosshair,1800);return r};
applyUiAnim();
try{localStorage.removeItem('cpLastError')}catch(e){}
