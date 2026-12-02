'use strict';
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
let D=null,token=localStorage.tok||'',view='dash',BR=null,S={},LIC=null;
const $=s=>document.querySelector(s),esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>(Math.round((+n||0)*100)/100).toLocaleString('en-US'),egp=n=>fmt(n)+' ج.م';
const dt=s=>new Date(s).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'});
const dd=s=>new Date(s).toLocaleDateString('ar-EG',{year:'numeric',month:'2-digit',day:'2-digit'});
const tt=s=>new Date(s).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true});
const dts=s=>new Date(s).toLocaleString('ar-EG',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true});
const day=s=>{const d=new Date(s);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function toast(m,e){const t=$('#toast');t.textContent=m;t.className=e?'e':'';t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',2600)}
let ON=true;
async function api(url,body){if(window.__foff){const e0=new Error('مفيش اتصال بالسيرفر');e0.net=1;throw e0}
  let r;try{r=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token},body:JSON.stringify(body||{})})}catch(x){ON=false;badg();const e=new Error('مفيش اتصال بالسيرفر — الشغل أوفلاين');e.net=1;throw e}
  const j=await r.json().catch(()=>null);
  if(r.status>=502&&r.status<=504||!j){ON=false;badg();const e=new Error('مفيش اتصال بالسيرفر — الشغل أوفلاين');e.net=1;throw e}
  ON=true;
  if(r.status===402){LIC=(j&&j.lic)||{state:'locked'};D=null;render();throw new Error(j.error)}
  if(r.status===401&&url!=='/api/login'){token='';localStorage.tok='';D=null;render();throw new Error(j.error)}if(!r.ok){const er=new Error(j.error||'خطأ');er.need=j.need;throw er}return j}
async function op(name,data,ok){try{const j=await api('/api/op',{op:name,data});D=j.data;LIC=D.lic||LIC;idx();cache();if(ok!==false)toast(ok||'تم الحفظ ✓');return j.result}catch(e){if(!e.need)toast(e.message,1);throw e}}
function askApprover(need,why){return new Promise(res=>{modal('<h3>اعتماد '+(need==='owner'?'المالك':'مدير')+'</h3><p class="mute">'+esc(why||'')+'</p><div class="f"><input id="ax" placeholder="اسم دخول المدير" autocapitalize="none"></div><div class="f"><input id="ay" type="password" placeholder="الرقم السري" inputmode="numeric"></div><div class="row"><button class="btn gold" id="aok">اعتماد</button><button class="btn ghost" id="ano">إلغاء</button></div>');
  const done=v=>{closeModal();res(v)};$('#aok').onclick=()=>done({username:$('#ax').value.trim(),pin:$('#ay').value});$('#ano').onclick=()=>done(null);$('#modal').onclick=e=>{if(e.target.id==='modal')done(null)};$('#ay').onkeydown=e=>{if(e.key==='Enter')$('#aok').click()};setTimeout(()=>$('#ax').focus(),50)})}
async function opA(name,data,ok){let d={...data};for(let i=0;i<4;i++){try{return await op(name,d,ok)}catch(e){if(!e.need)throw e;const ap=await askApprover(e.need,e.message);if(!ap)throw e;d={...data,approver:ap}}}throw new Error('تم إلغاء العملية')}
async function load(){D=await api('/api/data');LIC=D.lic||LIC;cache()}
const Q={get:()=>{try{return JSON.parse(localStorage.q||'[]')}catch(e){return[]}},set:q=>localStorage.q=JSON.stringify(q)};
function devId(){if(!localStorage.devId)localStorage.devId=Math.random().toString(36).slice(2,5).toUpperCase();return localStorage.devId}
function cache(){try{localStorage.cache=JSON.stringify({at:Date.now(),D,lic:LIC})}catch(e){}}
function licOkOffline(c){if(!c||!c.lic)return false;const L=c.lic;if(L.state==='locked')return false;
  if(L.daysLeft!=null&&L.state!=='demo'&&L.daysLeft-(Date.now()-c.at)/864e5<0)return false;return true}
function badg(){const q=Q.get();let b=document.querySelector('#offb');
  if(!ON||q.length){if(!b){b=document.createElement('div');b.id='offb';b.onclick=()=>trySync();document.body.appendChild(b)}
    b.className=ON?'sync':'off';
    b.textContent=!ON?'🔴 أوفلاين'+(q.length?' — '+q.length+' فاتورة مستنية رفع':''):'🟠 '+q.length+' فاتورة مستنية رفع';
    b.style.display='block'}else if(b)b.style.display='none'}
let syncing=false;
async function trySync(){const q=Q.get();if(!q.length||!token||syncing)return;syncing=true;try{await trySync2(q)}finally{syncing=false}}
async function trySync2(q){
  let j;try{j=await api('/api/op',{op:'syncSales',data:{sales:q}})}catch(e){return}
  const res=(j.result&&j.result.results)||[];const done=res.filter(r=>r.ok).map(r=>r.cuid);
  Q.set(q.filter(s=>!done.includes(s.cuid)));
  D=j.data;LIC=D.lic||LIC;idx();cache();badg();
  const dups=res.filter(r=>r.dup).length,fails=res.filter(r=>!r.ok).length;
  toast('اتزامنت '+done.length+' فاتورة أوفلاين'+(dups?' — '+dups+' مكررة اتخطت':'')+(fails?' — '+fails+' محتاجة مراجعة':''));render()}
window.addEventListener('online',()=>{ON=true;badg();trySync()});
window.addEventListener('offline',()=>{ON=false;badg()});
setInterval(()=>{if(ON&&Q.get().length)trySync()},30000);
let V={},P={};
function idx(){V={};P={};D.products.forEach(p=>P[p.id]=p);D.variants.forEach(v=>V[v.id]=v)}
const vn=id=>{const v=V[id];if(!v)return'؟';const p=P[v.productId];return esc(p?p.name:'؟')+' <span class="mute">'+esc(v.size)+(v.color?' / '+esc(v.color):'')+'</span>'};
const vt=id=>{const v=V[id];return v?(P[v.productId]||{}).name+' '+v.size+' '+v.color:''};
const role=()=>D.me.role,isMgr=()=>role()!=='cashier',isOwner=()=>role()==='owner';
const myBranch=()=>BR||D.me.branch||D.branches[0].id;
const bname=id=>(D.branches.find(b=>b.id===id)||{}).name||'';
const stock=(b,v)=>D.stock[b+'|'+v]||0;
function modal(html){$('#modal').innerHTML='<div class="mbox">'+html+'</div>';$('#modal').onclick=e=>{if(e.target.id==='modal')closeModal()}}
function closeModal(){$('#modal').innerHTML=''}
function picker(id,onPick,opts={}){const el=$('#'+id);el.innerHTML='<input placeholder="'+(opts.ph||'امسح الباركود أو اكتب اسم الصنف')+'" autocomplete="off"><div class="res" style="display:none"></div>';
  const inp=el.querySelector('input'),res=el.querySelector('.res');
  const show=q=>{q=q.trim().toLowerCase();if(!q){res.style.display='none';return[]}
    const m=D.variants.filter(v=>v.barcode===q||vt(v.id).toLowerCase().includes(q)||v.barcode.includes(q)).slice(0,30);
    res.style.display=m.length?'block':'none';res.innerHTML=m.map(v=>'<div data-id="'+v.id+'">'+pimg(v.productId)+'<b class="sp">'+vn(v.id)+'</b><span class="mute num">'+(opts.noStock?'':'متاح '+stock(opts.branch?opts.branch():myBranch(),v.id))+'</span></div>').join('');return m};
  inp.oninput=()=>show(inp.value);
  inp.onkeydown=e=>{if(e.key==='Enter'){const q=inp.value.trim();const ex=D.variants.find(v=>v.barcode===q);const m=ex?[ex]:show(q);if(ex||m.length===1){onPick((ex||m[0]).id);inp.value='';res.style.display='none'}else if(!m.length&&q)toast('مش لاقي الصنف',1);e.preventDefault()}};
  res.onclick=e=>{const d=e.target.closest('[data-id]');if(d){onPick(d.dataset.id);inp.value='';res.style.display='none';inp.focus()}};
  setTimeout(()=>inp.focus(),50);}
const C128="212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232,2331112".split(',');
function barcodeSVG(text,h=40){const codes=[104];let sum=104;[...text].forEach((c,i)=>{const v=c.charCodeAt(0)-32;codes.push(v);sum+=v*(i+1)});codes.push(sum%103,106);
  let x=10,out='';codes.forEach(c=>{[...C128[c]].forEach((w,i)=>{w=+w;if(i%2===0)out+='<rect x="'+x+'" y="0" width="'+w+'" height="'+h+'"/>';x+=w})});x+=10;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+x+' '+h+'" preserveAspectRatio="none" style="width:100%;height:'+h*0.9+'px" fill="#000">'+out+'</svg>'}
function printHTML(html,css){const w=window.open('','_blank','width=420,height=640');if(!w){toast('اسمح بالنوافذ المنبثقة للطباعة',1);return}
  w.document.write('<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>body{font-family:Tahoma,Arial,sans-serif;margin:0}'+css+'</style></head><body>'+html+'<script>setTimeout(()=>{print()},300)<\/script></body></html>');w.document.close()}
function printLabels(list){
  const html=list.flatMap(x=>Array(x.n).fill(x.id)).map(id=>{const v=V[id],p=P[v.productId];return '<div class="lb"><div class="sh">'+esc(D.settings.shop)+'</div><div class="nm">'+esc(p.name)+'</div><div class="sz">'+esc(v.size)+(v.color?' - '+esc(v.color):'')+'</div>'+barcodeSVG(v.barcode,40)+'<div class="bc">'+v.barcode+'</div><div class="pr">'+fmt(p.price)+' ج.م</div></div>'}).join('');
  printHTML(html,'.lb{width:50mm;height:30mm;padding:1.5mm 2mm;box-sizing:border-box;page-break-after:always;text-align:center;overflow:hidden}.sh{font-size:7pt;color:#555}.nm{font-size:9pt;font-weight:bold;white-space:nowrap;overflow:hidden}.sz{font-size:8pt}.bc{font-size:7pt;letter-spacing:1px}.pr{font-size:11pt;font-weight:bold}@page{size:50mm 30mm;margin:0}')}
function receiptHTML(s){const rows=s.items.map(i=>'<tr><td>'+(V[i.variantId]?'<span class="num">'+V[i.variantId].barcode+'</span><br>':'')+vn(i.variantId).replace(/<[^>]+>/g,' ')+'</td><td>'+i.qty+' × '+fmt(i.price)+'</td><td>'+fmt(i.price*i.qty)+'</td></tr>').join('');
  return '<div class="r"><h2>'+esc(D.settings.shop)+'</h2><div class="c">'+esc(bname(s.branch))+'</div><div class="m"><div>فاتورة رقم: <b>'+s.no+'</b>'+(s.cno&&String(s.no)!==String(s.cno)?' <span style="font-size:9pt">('+esc(s.cno)+')</span>':'')+(s.ref?' (مرتجع/استبدال عن '+s.ref+')':'')+'</div>'+(s.off?'<div style="border:1px dashed #000;padding:2px;margin:3px 0">فاتورة أوفلاين — هتترفع للسيستم لما النت يرجع</div>':'')+'<div>الكاشير: <b>'+esc(s.user)+'</b></div><div>التاريخ: <b>'+dd(s.date)+'</b></div><div>الوقت: <b>'+tt(s.date)+'</b></div></div><hr><table>'+rows+'</table><hr>'+(s.discount?'<div class="l"><span>الخصم</span><span>'+fmt(s.discount)+'</span></div>':'')+'<div class="l big"><span>الإجمالي</span><span>'+fmt(s.total)+' ج.م</span></div><div class="l"><span>طريقة الدفع</span><span>'+((PAYS.find(p=>p[0]===s.pay)||[])[1]||s.pay)+'</span></div>'+(s.paid!=null?'<div class="l"><span>المدفوع</span><span>'+fmt(s.paid)+'</span></div><div class="l big"><span>الباقي</span><span>'+fmt(s.change||0)+' ج.م</span></div>':'')+'<hr><div class="c">'+esc(D.settings.footer)+'</div></div>'}
const RCSS='.r{width:72mm;padding:4mm;font-size:11pt}h2{text-align:center;margin:4px 0}.c{text-align:center;font-size:10pt}.m{font-size:10pt;margin:6px 0}table{width:100%;font-size:10pt}td:nth-child(n+2){text-align:left;white-space:nowrap}.l{display:flex;justify-content:space-between;margin:3px 0}.big{font-weight:bold;font-size:13pt}hr{border:0;border-top:1px dashed #000}@page{margin:0}';
function printReceipt(s){printHTML(receiptHTML(s),RCSS)}
function receiptModal(s){modal((s.paid!=null&&s.change>0?'<div style="text-align:center;margin-bottom:10px"><div class="mute">الباقي للعميل</div><div class="total" style="color:var(--green)">'+fmt(s.change)+' ج.م</div></div>':'<div style="text-align:center;margin-bottom:10px"><b class="pos">✓ تمت الفاتورة #'+s.no+'</b></div>')+'<style>'+RCSS.replace('@page{margin:0}','')+'.r{border:1px solid var(--line);margin:0 auto;background:#fff}</style>'+receiptHTML(s)+'<div class="row" style="margin-top:14px;justify-content:center"><button class="btn gold" id="rp">طباعة</button><button class="btn ghost" id="rn">فاتورة جديدة</button></div>');
  $('#rp').onclick=()=>printReceipt(s);$('#rn').onclick=()=>{closeModal();render();}}
function csvOut(name,rows){const t='\ufeff'+rows.map(r=>r.map(c=>'"'+String(c==null?'':c).replace(/"/g,'""')+'"').join(',')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv;charset=utf-8'}));a.download=name+'.csv';a.click()}
function csvParse(t){const rows=[];let r=[],c='',q=false;t=t.replace(/^\ufeff/,'');for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){c+='"';i++}else q=false}else c+=ch}else if(ch=='"')q=true;else if(ch==','||ch==';'||ch=='\t'){r.push(c);c=''}else if(ch=='\n'){r.push(c);rows.push(r);r=[];c=''}else if(ch!='\r')c+=ch}
  if(c||r.length){r.push(c);rows.push(r)}return rows.filter(r=>r.some(x=>x.trim()))}
function pickFile(cb){const i=document.createElement('input');i.type='file';i.accept='.csv,.txt';i.onchange=()=>{const f=i.files[0];if(f){const r=new FileReader();r.onload=()=>cb(r.result);r.readAsText(f,'utf-8')}};i.click()}
function lockScreen(){const app=$('#app');const L=LIC||{};
  const why=L.reason==='expired'?'الاشتراك الشهري خلص':L.reason==='tampered'?'النسخة محتاجة تفعيل':'خلصت فترة التجربة المجانية (7 أيام)';
  app.innerHTML='<div class="login card" style="max-width:460px;text-align:center"><div style="font-size:42px">🔒</div><div class="brand">'+why+'</div><p class="mute">لتكملة الشغل محتاج كود تفعيل.<br>ابعت رقم التركيب ده لمزود النظام وهيبعتلك الكود.</p><div class="mute" style="margin-top:14px">رقم التركيب</div><div class="total" id="iid" style="direction:ltr;letter-spacing:2px;margin:6px 0 10px">'+esc(L.installId||'')+'</div><button class="btn ghost" id="cp">نسخ الرقم</button><div class="f" style="margin-top:18px"><label>كود التفعيل</label><textarea id="ac" rows="3" style="direction:ltr;font-size:15px" placeholder="الصق الكود هنا"></textarea></div><button class="btn big gold" id="go">تفعيل</button></div>';
  $('#cp').onclick=()=>{try{navigator.clipboard.writeText(L.installId);toast('تم نسخ الرقم ✓')}catch(e){toast(L.installId)}};
  $('#go').onclick=async()=>{try{const r=await fetch('/api/activate',{method:'POST',body:JSON.stringify({code:$('#ac').value})});const j=await r.json();if(!r.ok){toast(j.error||'خطأ',1);return}LIC=j;toast('تم التفعيل ✓ شكراً لثقتكم');D=null;setTimeout(()=>location.reload(),900)}catch(e){toast('مشكلة في الاتصال',1)}}}
function licPill(){if(!LIC||!isMgr())return'';if(LIC.state==='trial')return '<div class="lic-pill'+(LIC.daysLeft<=2?' warn':'')+'">تجربة مجانية: باقي '+LIC.daysLeft+' يوم</div>';if(LIC.state==='active'&&LIC.type==='monthly'&&LIC.daysLeft<=5)return '<div class="lic-pill warn">الاشتراك ينتهي بعد '+LIC.daysLeft+' يوم</div>';return''}
const pimg=(pid,big)=>{const p=P[pid];if(!p)return'';return p.img?'<img class="th'+(big?' big':'')+'" alt="" src="/img/'+pid+'?v='+p.img+'">':'<span class="th ph'+(big?' big':'')+'">'+esc((p.name||'?').slice(0,1))+'</span>'};
function shrinkImg(file){return new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;r.onload=()=>{const im=new Image();im.onerror=rej;im.onload=()=>{const k=Math.min(1,480/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.72))};im.src=r.result};r.readAsDataURL(file)})}
const NAV=[['dash','▦','الرئيسية'],['pos','◉','الكاشير'],['shift','◷','الوردية','ns'],['products','◈','الأصناف'],['stock','▤','المخزون'],['grid','⊞','شبكة المقاسات'],['transfer','⇄','التحويلات',1],['receive','⬇','استلام بضاعة',1],['count','✓','الجرد'],['reports','◔','التقارير',1],['kpi','◑','مؤشرات الأداء',1],['live','●','مباشر','o'],['z','Σ','تقرير Z',1],['exc','⚠','الاستثناءات','o'],['settings','✦','الإعدادات']];
function render(){const app=$('#app');
  if(LIC&&LIC.state==='locked'){lockScreen();return}
  if(!D){app.innerHTML='<div class="login card"><div class="brand">إدارة المحل</div><p class="mute">سجل دخول للمتابعة</p><div class="f"><input id="lu" placeholder="اسم المستخدم" autocapitalize="none"></div><div class="f"><input id="lp" type="password" placeholder="الرقم السري" inputmode="numeric"></div><button class="btn big" id="lb">دخول</button></div>';
    const go=async()=>{try{const j=await api('/api/login',{username:$('#lu').value.trim(),pin:$('#lp').value});token=j.token;localStorage.tok=token;await load();idx();view='dash';render();trySync()}catch(e){toast(e.message,1)}};$('#lb').onclick=go;$('#lp').onkeydown=e=>{if(e.key==='Enter')go()};return}
  const items=NAV.filter(n=>!n[3]||(n[3]===1&&isMgr())||(n[3]==='ns'&&!isOwner())||(n[3]==='o'&&isOwner()));
  const nav=items.map((n,i)=>'<button class="nav '+(i>3?'extra ':'')+(view===n[0]?'on':'')+'" data-v="'+n[0]+'"><i>'+n[1]+'</i>'+n[2]+'</button>').join('');
  const sheet='<div class="sheet" id="sheet"><div class="sheet-in"><div class="sheet-h">كل الشاشات<button id="sheetx">✕</button></div><div class="sheet-g">'+items.map(n=>'<button class="snav" data-v="'+n[0]+'"><i>'+n[1]+'</i>'+esc(n[2])+'</button>').join('')+'</div></div></div>';
  app.innerHTML='<div class="layout"><div class="side"><div class="brand">'+esc(D.settings.shop)+'</div>'+nav+'<button class="nav morebtn" id="morebtn"><i>☰</i>المزيد</button>'+licPill()+'<div class="who">'+esc(D.me.name)+'<br><a href="#" id="lo" style="color:#f0dcae">خروج</a></div></div><div class="main" id="main"></div></div>'+sheet;
  app.querySelectorAll('.nav[data-v],.snav').forEach(b=>b.onclick=()=>{view=b.dataset.v;S={};$('#toast').style.display='none';render()});$('#lo').onclick=e=>{e.preventDefault();token='';localStorage.tok='';D=null;render()};
  $('#morebtn').onclick=()=>$('#sheet').classList.add('open');$('#sheetx').onclick=()=>$('#sheet').classList.remove('open');$('#sheet').onclick=e=>{if(e.target.id==='sheet')$('#sheet').classList.remove('open')};
  (VIEWS[view]||VIEWS.dash)($('#main'));badg()}
function head(t,extra=''){return '<div class="top"><h1>'+t+'</h1>'+extra+'</div>'}
function branchSel(){if(!isOwner())return'';return '<select id="bsel" style="width:auto">'+D.branches.map(b=>'<option value="'+b.id+'"'+(b.id===myBranch()?' selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select>'}
function bindBranch(fn){const s=$('#bsel');if(s)s.onchange=()=>{BR=s.value;fn()}}
const saleProfit=s=>s.items.reduce((a,i)=>a+(i.price-(i.cost||0))*i.qty,0)-s.discount;
function sumSales(list){return{total:list.reduce((a,s)=>a+s.total,0),n:list.filter(s=>!s.ref&&!s.voidOf&&!s.voided).length,profit:list.reduce((a,s)=>a+saleProfit(s),0)}}
const PAYS=[['cash','كاش'],['card','فيزا'],['wallet','محفظة'],['instapay','انستاباي']];
const VIEWS={};
VIEWS.dash=m=>{const own=isOwner();const today=day(new Date()),mon=today.slice(0,7);
  const all=D.sales;const tds=all.filter(s=>day(s.date)===today),mds=all.filter(s=>day(s.date).startsWith(mon));
  const T=sumSales(tds),M=sumSales(mds);
  const low=[];const brs=own?D.branches:D.branches.filter(b=>b.id===D.me.branch);
  D.variants.forEach(v=>brs.forEach(b=>{const q=stock(b.id,v.id);if(q<=2)low.push([b.id,v.id,q])}));
  const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return day(d)});
  const dv=days.map(d=>all.filter(s=>day(s.date)===d).reduce((a,s)=>a+s.total,0)),mx=Math.max(...dv,1);
  const cnt={};mds.forEach(s=>s.items.forEach(i=>{if(i.qty>0)cnt[i.variantId]=(cnt[i.variantId]||0)+i.qty}));
  const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const pend=D.transfers.filter(t=>t.status==='sent'&&(own||t.to===D.me.branch));
  const byB=brs.map(b=>[b.name,sumSales(tds.filter(s=>s.branch===b.id)).total]);
  m.innerHTML=head('أهلاً '+esc(D.me.name.split(' ')[0])+'','<button class="btn gold" onclick="view=\'pos\';render()">◉ فاتورة جديدة</button>')+
  (pend.length&&isMgr()?'<div class="alert" onclick="view=\'transfer\';render()">عندك '+pend.length+' إذن تحويل في الطريق — اضغط للمراجعة</div>':'')+
  (own?D.transfers.filter(t=>t.shortage&&!t.ack).map(t=>'<div class="alert" style="background:#f7e4e0;border-color:#e3b9b2;color:#8a2f25" onclick="view=\'transfer\';render()">عجز في تحويل #'+t.no+': '+t.shortage+' قطعة ('+esc(bname(t.from))+' ← '+esc(bname(t.to))+') — اضغط للمراجعة</div>').join(''):'')+
  (D.transfers.some(t=>t.status==='sent')?'<div class="mute" style="margin-bottom:10px">في الطريق بين الفروع: '+D.transfers.filter(t=>t.status==='sent').reduce((a,t)=>a+t.items.reduce((b,i)=>b+i.qty,0),0)+' قطعة</div>':'')+
  '<div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><div class="l">مبيعات اليوم</div><div class="v">'+egp(T.total)+'</div><div class="s">'+T.n+' فاتورة</div></div>'+
  '<div class="card kpi"><div class="l">مبيعات الشهر</div><div class="v">'+egp(M.total)+'</div><div class="s">'+M.n+' فاتورة</div></div>'+
  (isMgr()?'<div class="card kpi"><div class="l">ربح الشهر (تقديري)</div><div class="v">'+egp(M.profit)+'</div><div class="s">بعد التكلفة والخصم</div></div>':'<div class="card kpi"><div class="l">متوسط الفاتورة اليوم</div><div class="v">'+egp(T.n?T.total/T.n:0)+'</div></div>')+
  '<div class="card kpi"><div class="l">أصناف ناقصة</div><div class="v '+(low.length?'neg':'')+'">'+low.length+'</div><div class="s">رصيد 2 أو أقل</div></div></div>'+
  '<div class="grid g2"><div class="card"><h3>مبيعات آخر 7 أيام</h3><div class="bars">'+dv.map((v,i)=>'<div><span style="font-size:11px">'+(v?fmt(v):'')+'</span><b style="height:'+Math.max(3,v/mx*110)+'px"></b>'+days[i].slice(5)+'</div>').join('')+'</div></div>'+
  '<div class="card"><h3>الأكثر مبيعاً هذا الشهر</h3>'+(top.length?'<table>'+top.map(([id,q])=>'<tr><td>'+vn(id)+'</td><td class="num"><b>'+q+'</b> قطعة</td></tr>').join('')+'</table>':'<div class="empty">لسه مفيش مبيعات</div>')+'</div>'+
  (own&&brs.length>1?'<div class="card"><h3>مبيعات اليوم لكل فرع</h3><table>'+byB.map(r=>'<tr><td>'+esc(r[0])+'</td><td class="num"><b>'+egp(r[1])+'</b></td></tr>').join('')+'</table></div>':'')+
  '<div class="card"><h3>تحتاج توريد</h3>'+(low.length?'<div class="tw"><table>'+low.slice(0,8).map(([b,v,q])=>'<tr><td>'+vn(v)+'</td><td>'+esc(bname(b))+'</td><td><span class="tag '+(q?'y':'r')+'">'+(q?'باقي '+q:'خلصان')+'</span></td></tr>').join('')+'</table></div>'+(low.length>8?'<div class="mute" style="padding-top:8px">و '+(low.length-8)+' صنف تاني</div>':''):'<div class="empty">كل الأصناف متوفرة ✓</div>')+'</div></div>'+
  '<div class="card" style="margin-top:14px"><h3>آخر العمليات</h3><div class="tw"><table><tr><th>فاتورة</th><th>الفرع</th><th>الكاشير</th><th>الوقت</th><th>الإجمالي</th></tr>'+all.slice(-6).reverse().map(s=>'<tr><td>#'+s.no+(s.ref?' <span class="tag y">مرتجع</span>':'')+'</td><td>'+esc(bname(s.branch))+'</td><td>'+esc(s.user)+'</td><td>'+dts(s.date)+'</td><td class="num '+(s.total<0?'neg':'')+'">'+egp(s.total)+'</td></tr>').join('')+'</table></div></div>'};

function openCard(m,title){m.innerHTML=head(title)+'<div class="card" style="max-width:420px;margin:30px auto;text-align:center"><h3>افتح الوردية</h3><p class="mute">عدّ الفلوس اللي في الدرج دلوقتي واكتب المبلغ</p><input id="fl" type="number" inputmode="decimal" placeholder="العهدة الافتتاحية" style="text-align:center;font-size:20px"><button class="btn big gold" id="fo" style="margin-top:14px">فتح الوردية</button></div>';
  $('#fo').onclick=async()=>{try{await op('shiftOpen',{float:$('#fl').value},'تم فتح الوردية ✓');view='pos';render()}catch(e){}}}
const RSN=[['size','مقاس / ألوان'],['defect','عيب'],['changed','غيّر رأيه']];
VIEWS.pos=m=>{
  if(!isOwner()&&!D.myShift){openCard(m,'الكاشير');return}
  S.cart=S.cart||[];S.mode=S.mode||'sale';
  m.innerHTML=head('الكاشير',branchSel()+'<div class="seg"><button data-m="sale" class="'+(S.mode==='sale'?'on':'')+'">بيع</button><button data-m="ret" class="'+(S.mode==='ret'?'on':'')+'">مرتجع / استبدال</button></div>'+(S.mode==='sale'?'<button class="btn ghost sm" id="hold">⏸ تعليق</button>':'')+'<button class="btn ghost sm" id="vb">إلغاء فاتورة</button>')+
  '<div class="pos-wrap"><div class="card"><div id="rf"></div><div id="pk"></div><div id="rl"></div></div><div class="card" id="cart"></div></div>';
  bindBranch(()=>{S.cart=[];render()});
  const hb=$('#hold');if(hb)hb.onclick=async()=>{if(!S.cart.length){toast('الفاتورة فاضية — امسح الأصناف الأول',1);return}const label=prompt('اسم للفاتورة المعلقة (اختياري — مثال: عميلة الفستان الأحمر)','');if(label===null)return;try{await op('parkSale',{branch:myBranch(),cart:S.cart,label},'الفاتورة اتعلقت ✓');S.cart=[];S.disc=0;S.paid=null;render()}catch(e){toast(e.message,1)}};
  m.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{S.mode=b.dataset.m;S.cart=[];S.orig=null;S.noRcpt=false;render()});
  $('#vb').onclick=()=>{modal('<h3>إلغاء فاتورة</h3><p class="mute">يحتاج اعتماد مدير. الإلغاء بيرجّع القطع للمخزون وبيتسجل في سجل العمليات.</p><div class="f"><label>رقم الفاتورة</label><input id="vn" inputmode="numeric"></div><div class="f"><label>السبب</label><input id="vr"></div><div class="row"><button class="btn red" id="vo">إلغاء الفاتورة</button><button class="btn ghost" onclick="closeModal()">رجوع</button></div>');
    $('#vo').onclick=async()=>{const no=$('#vn').value,reason=$('#vr').value;closeModal();try{await opA('voidSale',{no,reason},'تم إلغاء الفاتورة ✓');render()}catch(e){toast(e.message,1)}}};
  const br=()=>myBranch();
  if(S.mode==='sale'&&!S.orig){
    const parks=D.parked.filter(p=>p.state==='parked'&&p.branch===myBranch());
    $('#rf').innerHTML=parks.length?'<div class="mute" style="margin-bottom:6px">فواتير معلقة:</div>'+parks.map(p=>'<span class="pchip" data-pk="'+p.id+'">⏸ '+esc(p.label||p.user)+' · '+p.cart.length+' سطر<b data-cl="'+p.id+'" title="مسح">✕</b></span>').join(''):'';
    $('#rf').querySelectorAll('[data-pk]').forEach(ch=>ch.onclick=async e=>{if(e.target.dataset.cl)return;const p=D.parked.find(x=>x.id===ch.dataset.pk);if(!p)return;
      if(S.cart.length&&!confirm('الفاتورة المفتوحة دلوقتي هتتفضى وهتفتح المعلقة مكانها. كمل؟'))return;
      try{const r=await op('resumePark',{id:p.id},'رجعت الفاتورة المعلقة');S.cart=(r&&r.cart)||p.cart;S.disc=0;S.paid=null;render()}catch(er){toast(er.message,1)}});
    $('#rf').querySelectorAll('[data-cl]').forEach(x=>x.onclick=async e=>{e.stopPropagation();if(!confirm('مسح الفاتورة المعلقة نهائي؟ (بيترصد في الاستثناءات)'))return;try{await op('clearPark',{id:x.dataset.cl},'اتمسحت');render()}catch(er){toast(er.message,1)}})}
  if(S.mode==='ret'){
    $('#rf').innerHTML='<div class="row f"><input id="rno" placeholder="رقم الفاتورة الأصلية" inputmode="numeric" style="flex:1" value="'+(S.orig?S.orig.no:'')+'"><button class="btn" id="rgo">فتح</button></div>'+(S.noRcpt?'<div class="tag y" style="margin-bottom:8px">مرتجع بدون فاتورة — بيحتاج اعتماد مدير</div>':(S.orig?'':'<button class="btn ghost sm" id="nr" style="margin-bottom:8px">مرتجع بدون فاتورة</button>'));
    $('#rgo').onclick=()=>{const o=D.sales.find(s=>s.no===+$('#rno').value&&!s.ref&&!s.voidOf);if(!o){toast('الفاتورة مش موجودة (أو أقدم من 3 أيام: محتاج مدير)',1);return}if(o.voided){toast('الفاتورة دي ملغية',1);return}S.orig=o;S.noRcpt=false;S.cart=[];render()};
    const nr=$('#nr');if(nr)nr.onclick=()=>{S.noRcpt=true;S.cart=[];render()};
    if(S.orig)renderRet()}
  function renderRet(){const o=S.orig;const back={};D.sales.filter(s=>s.ref===o.no&&!s.voided).forEach(s=>s.items.forEach(i=>{if(i.qty<0)back[i.variantId]=(back[i.variantId]||0)-i.qty}));
    const gross=o.items.filter(i=>i.qty>0).reduce((a,i)=>a+i.qty*i.price,0),k=gross?1-o.discount/gross:1;
    $('#rl').innerHTML='<div class="mute" style="margin:8px 0">فاتورة #'+o.no+' — '+dts(o.date)+' — '+esc(o.user)+(o.discount?' — (الاسترداد بعد توزيع الخصم)':'')+'<br>اضغط «رجّع» على كل قطعة راجعة</div><table>'+o.items.filter(i=>i.qty>0).map(i=>{const left=i.qty-(back[i.variantId]||0);const pr=Math.round(i.price*k*100)/100;
      return '<tr><td><b class="num" style="font-size:13px">'+V[i.variantId].barcode+'</b><br>'+vn(i.variantId)+'</td><td class="num">'+fmt(pr)+'</td><td>'+(left>0?'<button class="btn sm ghost" data-r="'+i.variantId+'" data-p="'+pr+'" data-l="'+left+'">رجّع ('+left+')</button>':'<span class="tag">اترجع</span>')+'</td></tr>'}).join('')+'</table><div class="mute" style="margin:10px 0 4px">للاستبدال: ضيف الصنف الجديد من فوق</div>';
    $('#rl').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const id=b.dataset.r;const ex=S.cart.find(c=>c.id===id&&c.qty<0);if(ex){if(-ex.qty<+b.dataset.l)ex.qty--;else toast('وصلت للحد',1)}else S.cart.push({id,qty:-1,price:+b.dataset.p,max:+b.dataset.l,reason:'size',damaged:false});drawCart()})}
  if(S.mode==='sale'||S.orig||S.noRcpt){picker('pk',id=>{const v=V[id];
      if(S.noRcpt){S.cart.push({id,qty:-1,price:P[v.productId].price,reason:'size',damaged:false});drawCart();return}
      const inCart=S.cart.filter(c=>c.id===id&&c.qty>0).reduce((a,c)=>a+c.qty,0);if(stock(br(),id)<=inCart){if(confirm('الرصيد خلصان في الفرع. البيع بدون رصيد بيحتاج اعتماد مدير وبيترصد كتصحيح مخزون — كمل؟')){S.cart.push({id,qty:1,price:P[v.productId].price,oos:1});drawCart()}return}
      S.cart.push({id,qty:1,price:P[v.productId].price});drawCart()},{branch:br})}
  const logLine=x=>api('/api/op',{op:'logEvent',data:{kind:'line_deleted',detail:'فاتورة مفتوحة: '+vt(x.id)+' × '+Math.abs(x.qty)+' بسعر '+x.price,amount:Math.abs(x.price*x.qty)}}).catch(()=>{});
  function drawCart(){const c=S.cart;const sub=c.reduce((a,x)=>a+x.price*x.qty,0);S.disc=S.disc||0;const disc=Math.min(S.disc,Math.max(sub,0));const tot=sub-disc;
    const rows=c.map((x,i)=>{const neg=x.qty<0,can=!neg||S.noRcpt,ov=!neg&&x.price!==P[V[x.id].productId].price;
      return '<tr><td class="mute">'+(i+1)+'</td><td>'+pimg(V[x.id].productId,1)+'<span class="cd"><b class="num" style="font-size:12px;color:var(--mute)">'+V[x.id].barcode+'</b><br>'+vn(x.id)+(x.oos?' <span class="tag r">بدون رصيد</span>':'')+'</span></td><td class="num">'+(can?'<button class="pbtn'+(ov?' ov':'')+'" data-pr="'+i+'">'+fmt(x.price)+'</button>':fmt(x.price))+'</td><td><span class="qty"><button data-d="'+i+'" data-k="-1">−</button><b class="num '+(neg?'neg':'')+'">'+(neg?'↩ ':'')+Math.abs(x.qty)+'</b><button data-d="'+i+'" data-k="1">+</button></span></td><td class="num '+(neg?'neg':'')+'">'+fmt(x.price*x.qty)+'</td><td><button style="border:0;background:none;color:var(--red);cursor:pointer" data-x="'+i+'">✕</button></td></tr>'+
      (neg?'<tr class="rr"><td></td><td colspan="5"><select data-rs="'+i+'" style="width:auto;padding:5px 8px">'+RSN.map(r=>'<option value="'+r[0]+'"'+(x.reason===r[0]?' selected':'')+'>'+r[1]+'</option>').join('')+'</select> <label style="display:inline-flex;gap:5px;align-items:center;margin:0 8px"><input type="checkbox" data-dm="'+i+'" style="width:auto"'+(x.damaged?' checked':'')+'> تالف (مش راجع للمخزون)</label></td></tr>':'')}).join('');
    const lbl=tot<0?'يُرد للعميل':(S.orig?'الفرق المطلوب دفعه':'الإجمالي');
    $('#cart').innerHTML='<h3>الفاتورة'+(S.orig?' (على فاتورة #'+S.orig.no+')':S.noRcpt?' (مرتجع بدون فاتورة)':'')+'</h3>'+(c.length?'<div class="mute" style="margin-bottom:6px">'+c.length+' سطر — '+c.reduce((a,x)=>a+Math.abs(x.qty),0)+' قطعة</div><div class="cl"><table><tr><th>#</th><th>الكود / الوصف</th><th>السعر</th><th>العدد</th><th>الإجمالي</th><th></th></tr>'+rows+'</table></div>':'<div class="empty">امسح باركود أو ابحث عن صنف</div>')+
      '<div class="row" style="margin:12px 0"><span class="sp">الخصم</span><input id="disc" type="number" min="0" style="width:110px" value="'+(S.disc||'')+'" placeholder="0"></div>'+
      '<div class="row" style="margin-bottom:12px"><span class="sp">الدفع</span><div class="seg" style="flex-wrap:wrap">'+PAYS.map(([k,n])=>'<button data-p="'+k+'" class="'+((S.pay||'cash')===k?'on':'')+'">'+n+'</button>').join('')+'</div></div>'+
      (tot>0?'<div class="row" style="margin-bottom:12px"><span class="sp">المدفوع</span><input id="paid" type="number" min="0" inputmode="decimal" style="width:130px" value="'+(S.paid==null?'':S.paid)+'" placeholder="'+fmt(tot)+'"></div>':'')+
      '<div class="row"><span class="sp mute">'+lbl+'</span><span class="total">'+egp(Math.abs(tot))+'</span></div>'+(tot>0&&S.paid!=null&&S.paid!==''?(S.paid>=tot?'<div class="row" style="margin-top:10px;background:#e3f1e9;padding:10px 14px;border-radius:10px"><span class="sp">الباقي للعميل</span><b class="num" style="font-size:22px;color:var(--green)">'+fmt(S.paid-tot)+' ج.م</b></div>':'<div class="row neg" style="margin-top:10px"><span class="sp">ناقص</span><b class="num">'+fmt(tot-S.paid)+' ج.م</b></div>'):'')+'<button class="btn big gold" id="fin" style="margin-top:14px"'+(c.length?'':' disabled')+'>إتمام الفاتورة</button>';
    const C=$('#cart');
    C.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const i=+b.dataset.d,x=c[i],k=+b.dataset.k;
      if(x.qty>0){if(k>0){const inC=c.filter(y=>y.id===x.id&&y.qty>0).reduce((a,y)=>a+y.qty,0);if(!x.oos&&stock(br(),x.id)<=inC){if(confirm('الرصيد خلصان في الفرع. البيع بدون رصيد بيحتاج اعتماد مدير — كمل؟'))x.oos=1;else return}}x.qty+=k;if(x.qty<=0){c.splice(i,1);logLine({...x,qty:1})}}
      else{if(k>0){if(x.max&&-x.qty>=x.max){toast('وصلت للحد',1);return}x.qty--}else{x.qty++;if(x.qty>=0){c.splice(i,1);logLine({...x,qty:-1})}}}drawCart()});
    C.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const x=c[+b.dataset.x];c.splice(+b.dataset.x,1);logLine(x);drawCart()});
    C.querySelectorAll('[data-pr]').forEach(b=>b.onclick=()=>{const x=c[+b.dataset.pr];const n=prompt('السعر الجديد للقطعة (تغيير السعر بيحتاج اعتماد مدير)',x.price);if(n!==null&&n!==''&&!isNaN(+n)&&+n>=0){x.price=+n;drawCart()}});
    C.querySelectorAll('[data-rs]').forEach(s=>s.onchange=()=>{const x=c[+s.dataset.rs];x.reason=s.value;if(s.value==='defect')x.damaged=true;drawCart()});
    C.querySelectorAll('[data-dm]').forEach(s=>s.onchange=()=>{c[+s.dataset.dm].damaged=s.checked});
    C.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{S.pay=b.dataset.p;drawCart()});
    $('#disc').onchange=e=>{S.disc=+e.target.value||0;drawCart()};
    const pd=$('#paid');if(pd)pd.oninput=e=>{S.paid=e.target.value===''?null:+e.target.value;drawCart();$('#paid').focus()};
    $('#fin').onclick=async()=>{const payload={branch:br(),items:c.map(x=>({variantId:x.id,qty:x.qty,price:x.price,reason:x.reason,damaged:x.damaged,oos:x.oos?1:0})),discount:S.disc,pay:S.pay||'cash',paid:S.paid,ref:S.orig&&S.orig.no};
      try{const s=await opA('sale',payload,false);
      S.cart=[];S.disc=0;S.paid=null;S.orig=null;S.noRcpt=false;render();receiptModal(s)}catch(e){
        if(e&&e.net){if(c.some(x=>x.qty<0)){toast('المرتجع والاستبدال محتاجين اتصال',1);return}queueSale(payload);return}
        if(e&&e.message)toast(e.message,1)}}}
  function queueSale(d){const q=Q.get();const cno=devId()+'-'+((+localStorage.cnoSeq||0)+1);localStorage.cnoSeq=(+localStorage.cnoSeq||0)+1;
    const cuid=devId()+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    q.push({...d,cuid,cno,date:new Date().toISOString()});Q.set(q);
    (d.items||[]).forEach(i=>{if(i.qty>0){const k=d.branch+'|'+i.variantId;D.stock[k]=(D.stock[k]||0)-i.qty}});cache();
    const c=S.cart;const sub=c.reduce((a,x)=>a+x.price*x.qty,0);const disc=Math.min(S.disc||0,Math.max(sub,0));const total=sub-disc;const pd=(S.paid==null||S.paid==='')?total:+S.paid;
    const s={id:cuid,cuid,cno,no:cno,date:new Date().toISOString(),branch:d.branch,user:D.me.name,items:c.map(x=>({variantId:x.id,qty:x.qty,price:x.price,cost:0})),discount:disc,total,paid:pd,change:Math.max(0,pd-total),pay:d.pay||'cash',off:1};
    S.cart=[];S.disc=0;S.paid=null;S.orig=null;S.noRcpt=false;render();badg();
    toast('اتحفظت أوفلاين '+cno+' — هتترفع لما النت يرجع');receiptModal(s)}
  drawCart()};

function prodTotal(pid,b){return D.variants.filter(v=>v.productId===pid).reduce((a,v)=>a+(b?stock(b,v.id):D.branches.reduce((x,br)=>x+stock(br.id,v.id),0)),0)}
VIEWS.products=m=>{const q=(S.q||'').toLowerCase();const list=D.products.filter(p=>!q||(p.name+p.category).toLowerCase().includes(q)||D.variants.some(v=>v.productId===p.id&&v.barcode===q));
  m.innerHTML=head('الأصناف',(isMgr()?'<button class="btn" id="np">+ صنف جديد</button><button class="btn ghost" id="imp">استيراد Excel</button><button class="btn ghost" id="exp">تصدير</button>':''))+
  '<div class="card"><input id="q" placeholder="ابحث بالاسم أو القسم أو الباركود" value="'+esc(S.q||'')+'" style="margin-bottom:12px"><div class="tw"><table><tr><th>الصنف</th><th>القسم</th>'+(isMgr()?'<th>التكلفة</th>':'')+'<th>السعر</th><th>المتغيرات</th><th>الرصيد</th><th></th></tr>'+
  list.map(p=>'<tr><td>'+pimg(p.id)+'<b>'+esc(p.name)+'</b></td><td>'+esc(p.category)+'</td>'+(isMgr()?'<td class="num">'+fmt(p.cost)+'</td>':'')+'<td class="num">'+fmt(p.price)+'</td><td class="mute">'+D.variants.filter(v=>v.productId===p.id).length+'</td><td class="num"><b>'+prodTotal(p.id,isOwner()?null:D.me.branch)+'</b></td><td>'+(isMgr()?'<button class="btn sm ghost" data-e="'+p.id+'">فتح</button>':'')+'</td></tr>').join('')+'</table></div>'+(list.length?'':'<div class="empty">مفيش أصناف</div>')+'</div>';
  $('#q').oninput=e=>{S.q=e.target.value;const pos=e.target.selectionStart;VIEWS.products(m);const n=$('#q');n.focus();n.setSelectionRange(pos,pos)};
  if(!isMgr())return;$('#np').onclick=()=>prodForm();m.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>prodForm(P[b.dataset.e]));
  $('#exp').onclick=()=>csvOut('الأصناف',[['الاسم','القسم','التكلفة','السعر','المقاس','اللون','الباركود'],...D.variants.map(v=>{const p=P[v.productId];return[p.name,p.category,p.cost,p.price,v.size,v.color,v.barcode]})]);
  $('#imp').onclick=()=>{modal('<h3>استيراد أصناف من Excel</h3><p class="mute">احفظ الملف كـ CSV بالأعمدة دي بالترتيب: الاسم، القسم، التكلفة، السعر، المقاس، اللون، الكمية (اختياري). الصف الأول عناوين. الكمية بتتضاف على فرعك الحالي. <a href="#" id="tpl">تحميل نموذج</a></p><button class="btn" id="pf">اختيار ملف</button> <button class="btn ghost" onclick="closeModal()">إلغاء</button>');
    $('#tpl').onclick=e=>{e.preventDefault();csvOut('نموذج-الأصناف',[['الاسم','القسم','التكلفة','السعر','المقاس','اللون','الكمية'],['فستان سهرة','فساتين',450,890,'M','أسود',5]])};
    $('#pf').onclick=()=>pickFile(async t=>{const rows=csvParse(t).slice(1);const g={};rows.forEach(r=>{const k=(r[0]||'').trim();if(!k)return;(g[k]=g[k]||{product:{name:k,category:r[1],cost:r[2],price:r[3]},variants:[]}).variants.push({size:(r[4]||'').trim(),color:(r[5]||'').trim(),qty:+r[6]||0,branch:myBranch()})});
      let n=0;for(const k in g){const ex=D.products.find(p=>p.name===k);if(ex)g[k].product.id=ex.id;await op('saveProduct',g[k],false);n++}toast('تم استيراد '+n+' صنف ✓');closeModal();render()})}};
function prodForm(p){const vs=p?D.variants.filter(v=>v.productId===p.id):[];const brs=D.branches;
  S.pimg=null;modal('<h3>'+(p?'تعديل صنف':'صنف جديد')+'</h3><div class="row" style="margin-bottom:12px"><div id="ipv">'+(p?pimg(p.id,1):'<span class="th ph big">📷</span>')+'</div><div><label class="btn ghost sm" style="cursor:pointer">📷 '+(p&&p.img?'تغيير الصورة':'إضافة صورة')+'<input type="file" id="pimgf" accept="image/*" style="display:none"></label><div class="mute" style="font-size:12px;margin-top:4px">من الكاميرا أو المعرض</div></div></div><div class="grid g2"><div class="f"><label>اسم الصنف</label><input id="pn" value="'+esc(p?p.name:'')+'"></div><div class="f"><label>القسم</label><input id="pc" value="'+esc(p?p.category:'')+'" list="cats"><datalist id="cats">'+[...new Set(D.products.map(x=>x.category))].map(c=>'<option>'+esc(c)+'</option>').join('')+'</datalist></div><div class="f"><label>سعر التكلفة</label><input id="pcost" type="number" value="'+(p?p.cost:'')+'"></div><div class="f"><label>سعر البيع</label><input id="pp" type="number" value="'+(p?p.price:'')+'"></div></div>'+
  '<div class="grid g2"><div class="f"><label>مقاسات '+(p?'جديدة ':'')+'(مفصولة بفاصلة)</label><input id="ps" placeholder="S, M, L"></div><div class="f"><label>ألوان '+(p?'جديدة ':'')+'(مفصولة بفاصلة)</label><input id="pk2" placeholder="أسود, أحمر"></div></div><div class="mute" style="margin-bottom:10px">هيتعمل باركود تلقائي لكل مقاس ولون. الكميات بتتضاف من «استلام بضاعة».</div>'+
  (vs.length?'<div class="tw"><table><tr><th>المقاس</th><th>اللون</th><th>الباركود</th><th>الرصيد</th><th></th></tr>'+vs.map(v=>'<tr><td>'+esc(v.size)+'</td><td>'+esc(v.color)+'</td><td class="num">'+v.barcode+'</td><td class="num">'+brs.map(b=>esc(b.name)+': <b>'+stock(b.id,v.id)+'</b>').join(' · ')+'</td><td><button class="btn sm ghost" data-l="'+v.id+'">ليبل</button></td></tr>').join('')+'</table></div>':'')+
  '<div class="row" style="margin-top:14px"><button class="btn" id="psave">حفظ</button>'+(p?'<button class="btn ghost" id="plab">طباعة ليبل لكل الأرصدة</button>':'')+(p&&isOwner()?'<button class="btn red sm" id="pdel">حذف</button>':'')+'<button class="btn ghost" onclick="closeModal()">إغلاق</button></div>');
  $('#pimgf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{S.pimg=await shrinkImg(f);$('#ipv').innerHTML='<img class="th big" src="'+S.pimg+'">'}catch(x){toast('مش قادر أقرأ الصورة',1)}};
  document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const n=+prompt('عدد النسخ؟','1');if(n>0)printLabels([{id:b.dataset.l,n}])});
  if(p){$('#plab').onclick=()=>printLabels(vs.map(v=>({id:v.id,n:Math.max(1,stock(myBranch(),v.id))})));const d=$('#pdel');if(d)d.onclick=async()=>{if(confirm('حذف الصنف وكل متغيراته؟')){await op('deleteProduct',{id:p.id});closeModal();render()}}}
  $('#psave').onclick=async()=>{const sz=$('#ps').value.split(/[,،]/).map(x=>x.trim()).filter(Boolean),cl=$('#pk2').value.split(/[,،]/).map(x=>x.trim()).filter(Boolean);
    const vv=[];const hasNew=sz.length||cl.length||!p;
    if(hasNew){const S1=sz.length?sz:(vs.length?[...new Set(vs.map(v=>v.size))]:['حر']),C1=cl.length?cl:(vs.length&&!sz.length?[]:(vs.length?[...new Set(vs.map(v=>v.color))]:['']));S1.forEach(s=>(C1.length?C1:['']).forEach(c=>vv.push({size:s,color:c})))}
    try{await op('saveProduct',{product:{id:p&&p.id,name:$('#pn').value,category:$('#pc').value,cost:$('#pcost').value,price:$('#pp').value,image:S.pimg||undefined},variants:vv});closeModal();render()}catch(e){}}}

VIEWS.stock=m=>{const q=(S.q||'').toLowerCase(),brs=isOwner()?D.branches:D.branches.filter(b=>b.id===D.me.branch);
  const list=D.variants.filter(v=>!q||vt(v.id).toLowerCase().includes(q)||v.barcode===q).filter(v=>!S.low||brs.some(b=>stock(b.id,v.id)<=2));
  m.innerHTML=head('المخزون','<label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" id="lw" style="width:auto"'+(S.low?' checked':'')+'> الناقص فقط</label>')+'<div class="card"><input id="q" placeholder="ابحث بالصنف أو الباركود" value="'+esc(S.q||'')+'" style="margin-bottom:12px"><div class="tw"><table><tr><th>الصنف</th><th>الباركود</th>'+brs.map(b=>'<th>'+esc(b.name)+'</th>').join('')+(brs.length>1?'<th>الإجمالي</th>':'')+'</tr>'+
   list.slice(0,300).map(v=>'<tr><td>'+vn(v.id)+'</td><td class="num mute">'+v.barcode+'</td>'+brs.map(b=>{const n=stock(b.id,v.id);return '<td class="num"><span class="tag '+(n<=0?'r':n<=2?'y':'g')+'">'+n+'</span></td>'}).join('')+(brs.length>1?'<td class="num"><b>'+brs.reduce((a,b)=>a+stock(b.id,v.id),0)+'</b></td>':'')+'</tr>').join('')+'</table></div></div>';
  $('#lw').onchange=e=>{S.low=e.target.checked;render()};$('#q').oninput=e=>{S.q=e.target.value;const pos=e.target.selectionStart;VIEWS.stock(m);const n=$('#q');n.focus();n.setSelectionRange(pos,pos)};
  if(isMgr()&&D.corrections.length){m.insertAdjacentHTML('beforeend','<div class="card" style="margin-top:14px"><h3>تصحيحات مخزون مفتوحة (بيع بدون رصيد)</h3><p class="mute" style="margin-top:0">كاشير باع صنف رصيده صفر باعتماد مدير — راجع الرصيد الفعلي وبعدين اقفل التصحيح.</p><div class="tw"><table><tr><th>التاريخ</th><th>الصنف</th><th>الكمية</th><th>فاتورة</th><th>الكاشير</th><th>اعتماد</th><th></th></tr>'+
    D.corrections.map(c=>'<tr><td class="mute num">'+dts(c.t)+'</td><td>'+vn(c.variantId)+'</td><td class="num">'+c.qty+'</td><td class="num">#'+c.saleNo+'</td><td>'+esc(c.by)+'</td><td>'+esc(c.approver||'')+'</td><td><button class="btn sm gold" data-cr="'+c.id+'">تم التصحيح</button></td></tr>').join('')+'</table></div></div>');
    m.querySelectorAll('[data-cr]').forEach(b=>b.onclick=async()=>{const note=prompt('ملاحظة التصحيح (اختياري)','');if(note===null)return;try{await op('correctionResolve',{id:b.dataset.cr,note},'اتقفل التصحيح ✓');render()}catch(e){toast(e.message,1)}})}};

VIEWS.grid=m=>{const br=myBranch();
  m.innerHTML=head('شبكة المقاسات والألوان',branchSel())+D.products.map(p=>{
    const vs=D.variants.filter(v=>v.productId===p.id);if(!vs.length)return'';
    const sizes=[...new Set(vs.map(v=>v.size))],colors=[...new Set(vs.map(v=>v.color))];
    const find=(s,c)=>vs.find(v=>v.size===s&&v.color===c);
    return '<div class="card" style="margin-bottom:14px"><h3 style="display:flex;align-items:center;margin-top:0">'+pimg(p.id)+'<span>'+esc(p.name)+' <span class="mute" style="font-size:12px;font-weight:400">'+esc(p.category||'')+'</span></span></h3><div class="tw"><table style="text-align:center"><tr><th>المقاس \\ اللون</th>'+colors.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr>'+
    sizes.map(s=>'<tr><td><b>'+esc(s)+'</b></td>'+colors.map(c=>{const v=find(s,c);if(!v)return '<td class="mute">—</td>';const n=stock(br,v.id);return '<td class="num"><span class="tag '+(n<=0?'r':n<=2?'y':'g')+'">'+n+'</span></td>'}).join('')+'</tr>').join('')+'</table></div></div>'}).join('');
  bindBranch(()=>render())};

VIEWS.transfer=m=>{S.items=S.items||[];const live=D.transfers.filter(t=>t.status==='open'||t.status==='sent');const mineTo=t=>isOwner()||t.to===D.me.branch,mineFrom=t=>isOwner()||t.from===D.me.branch;
  const from=myBranch();const transit=D.transfers.filter(t=>t.status==='sent').reduce((a,t)=>a+t.items.reduce((b,i)=>b+i.qty,0),0);
  const stTag=t=>({open:'<span class="tag">مسودة</span>',sent:'<span class="tag y">في الطريق</span>',cancelled:'<span class="tag">ملغي</span>',received:t.shortage?'<span class="tag r">استلام بعجز '+t.shortage+'</span>':'<span class="tag g">تم الاستلام</span>'}[t.status]);
  m.innerHTML=head('تحويل بين الفروع',branchSel())+
  '<div class="card kpi" style="margin-bottom:14px"><div class="l">في الطريق دلوقتي</div><div class="v">'+transit+' قطعة</div></div>'+
  (live.length?'<div class="card" style="margin-bottom:14px"><h3>أذون مفتوحة / في الطريق</h3>'+live.map(t=>'<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="sp"><b>إذن #'+t.no+'</b> '+stTag(t)+' من '+esc(bname(t.from))+' إلى '+esc(bname(t.to))+' <span class="mute">('+t.items.reduce((a,i)=>a+i.qty,0)+' قطعة)</span></div>'+
    (t.status==='open'&&mineFrom(t)?'<button class="btn sm gold" data-s="'+t.id+'">إرسال</button><button class="btn sm ghost" data-c="'+t.id+'">إلغاء</button>':'')+
    (t.status==='sent'?(mineTo(t)?'<button class="btn sm gold" data-r="'+t.id+'">استلام</button>':'<span class="mute">مستني الفرع المستلم</span>'):'')+'</div>').join('')+'</div>':'')+
  '<div class="card"><h3>إذن تحويل جديد</h3><div class="row f"><span>من <b>'+esc(bname(from))+'</b> إلى</span><select id="to" style="width:auto">'+D.branches.filter(b=>b.id!==from).map(b=>'<option value="'+b.id+'">'+esc(b.name)+'</option>').join('')+'</select></div><div id="pk"></div><div id="tl"></div><div class="row" style="margin-top:12px"><button class="btn" id="tgo">إرسال الآن</button><button class="btn ghost" id="tdr">حفظ كمسودة</button></div></div>'+
  '<div class="card" style="margin-top:14px"><h3>السجل</h3><div class="tw"><table><tr><th>إذن</th><th>من</th><th>إلى</th><th>القطع</th><th>الحالة</th><th></th></tr>'+D.transfers.slice().reverse().slice(0,30).map(t=>'<tr><td>#'+t.no+'</td><td>'+esc(bname(t.from))+'</td><td>'+esc(bname(t.to))+'</td><td class="num">'+t.items.reduce((a,i)=>a+i.qty,0)+'</td><td>'+stTag(t)+(t.shortage&&!t.ack&&isOwner()?' <button class="btn sm ghost" data-a="'+t.id+'">تم الاطلاع</button>':'')+'</td><td><button class="btn sm ghost" data-v="'+t.id+'">تفاصيل</button></td></tr>').join('')+'</table></div></div>';
  bindBranch(()=>{S.items=[];render()});
  const draw=()=>{$('#tl').innerHTML=S.items.length?'<table style="margin-top:10px">'+S.items.map((x,i)=>'<tr><td>'+vn(x.id)+'</td><td><span class="qty"><button data-d="'+i+'" data-k="-1">−</button><b>'+x.qty+'</b><button data-d="'+i+'" data-k="1">+</button></span></td></tr>').join('')+'</table>':'';
    $('#tl').querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const x=S.items[+b.dataset.d];x.qty=Math.min(stock(from,x.id),x.qty+ +b.dataset.k);if(x.qty<=0)S.items.splice(+b.dataset.d,1);draw()})};
  picker('pk',id=>{const x=S.items.find(i=>i.id===id);if(x)x.qty=Math.min(stock(from,id),x.qty+1);else if(stock(from,id)>0)S.items.push({id,qty:1});else toast('مفيش رصيد',1);draw()},{branch:()=>from});draw();
  const mk=async send=>{try{const t=await op('transferCreate',{from,to:$('#to').value,items:S.items.map(i=>({variantId:i.id,qty:i.qty}))},false);if(send)await op('transferSend',{id:t.id},'تم إرسال التحويل ✓');else toast('اتحفظت مسودة ✓');S.items=[];render()}catch(e){}};
  $('#tgo').onclick=()=>mk(true);$('#tdr').onclick=()=>mk(false);
  m.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{try{await op('transferSend',{id:b.dataset.s},'تم الإرسال ✓');render()}catch(e){}});
  m.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{if(confirm('إلغاء الإذن؟')){try{await op('transferCancel',{id:b.dataset.c},'تم الإلغاء');render()}catch(e){}}});
  m.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{await op('transferAck',{id:b.dataset.a},'تم');render()});
  m.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const t=D.transfers.find(x=>x.id===b.dataset.r);
    modal('<h3>استلام إذن #'+t.no+'</h3><p class="mute">اكتب الكمية اللي استلمتها فعلاً. أي فرق هيتسجل وهيظهر للمالك.</p><table>'+t.items.map(i=>'<tr><td>'+vn(i.variantId)+'</td><td class="mute">مرسل '+i.qty+'</td><td style="width:90px"><input type="number" min="0" max="'+i.qty+'" value="'+i.qty+'" data-q="'+i.variantId+'"></td></tr>').join('')+'</table><div class="row" style="margin-top:14px"><button class="btn gold" id="rok">تأكيد الاستلام</button><button class="btn ghost" onclick="closeModal()">إلغاء</button></div>');
    $('#rok').onclick=async()=>{const r={};document.querySelectorAll('[data-q]').forEach(i=>r[i.dataset.q]=+i.value);try{await op('transferReceive',{id:t.id,received:r},'تم الاستلام ✓');closeModal();render()}catch(e){}}});
  m.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const t=D.transfers.find(x=>x.id===b.dataset.v);modal('<h3>إذن #'+t.no+' '+stTag(t)+'</h3><div class="mute">'+esc(bname(t.from))+' ← '+esc(bname(t.to))+' — '+dts(t.date)+' — '+esc(t.user)+'</div><table>'+t.items.map(i=>'<tr><td>'+vn(i.variantId)+'</td><td class="num">'+i.qty+'</td><td class="num '+(t.status==='received'&&i.received!==i.qty?'neg':'')+'">'+(t.status==='received'?'استلم '+i.received:'')+'</td></tr>').join('')+'</table><button class="btn ghost" onclick="closeModal()" style="margin-top:12px">إغلاق</button>')})};

VIEWS.receive=m=>{S.items=S.items||[];const br=myBranch();
  m.innerHTML=head('استلام بضاعة (إذن توريد)',branchSel())+'<div class="grid g2"><div class="card"><div class="f"><label>المورد / المصنع</label><input id="sup" value="'+esc(S.sup||'')+'"></div><div id="pk"></div><div id="tl"></div></div><div class="card"><h3>آخر الأذون</h3><table>'+D.receipts.slice().reverse().slice(0,8).map(r=>'<tr><td>#'+r.no+'</td><td>'+esc(r.supplier)+'</td><td>'+esc(bname(r.branch))+'</td><td class="num">'+r.items.reduce((a,i)=>a+i.qty,0)+' قطعة</td><td class="mute">'+dt(r.date)+'</td></tr>').join('')+'</table></div></div>';
  bindBranch(()=>{S.items=[];render()});$('#sup').oninput=e=>S.sup=e.target.value;
  const draw=()=>{$('#tl').innerHTML=S.items.length?'<table style="margin-top:10px"><tr><th>الصنف</th><th>الكمية</th><th>التكلفة</th></tr>'+S.items.map((x,i)=>'<tr><td>'+vn(x.id)+'</td><td style="width:80px"><input type="number" min="1" value="'+x.qty+'" data-q="'+i+'"></td><td style="width:100px"><input type="number" value="'+x.cost+'" data-c="'+i+'"></td></tr>').join('')+'</table><button class="btn gold" id="rgo" style="margin-top:12px">حفظ الإذن وإضافة للمخزون</button>':'';
    $('#tl').querySelectorAll('[data-q]').forEach(i=>i.onchange=()=>S.items[+i.dataset.q].qty=+i.value);$('#tl').querySelectorAll('[data-c]').forEach(i=>i.onchange=()=>S.items[+i.dataset.c].cost=+i.value);
    const g=$('#rgo');if(g)g.onclick=async()=>{try{await op('receipt',{branch:br,supplier:S.sup,items:S.items.map(i=>({variantId:i.id,qty:i.qty,cost:i.cost}))},'تم الاستلام ✓');
      if(confirm('طباعة ليبل باركود للأصناف المستلمة؟'))printLabels(S.items.map(i=>({id:i.id,n:i.qty})));S.items=[];render()}catch(e){}}};
  picker('pk',id=>{const x=S.items.find(i=>i.id===id);if(x)x.qty++;else S.items.push({id,qty:1,cost:P[V[id].productId].cost});draw()},{noStock:1});draw()};

VIEWS.count=m=>{const br=myBranch();S.cnt=S.cnt||{};S.cat=S.cat||'';S.lab=S.lab||'';
  const cats=[...new Set(D.products.map(x=>x.category).filter(Boolean))];
  m.innerHTML=head('جرد المخزون',branchSel())+'<div class="card"><div class="row" style="margin-bottom:10px;align-items:flex-end"><div><label>القسم</label><select id="cc"><option value="">كل الأقسام</option>'+cats.map(c=>'<option'+(S.cat===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div><div><label>مكان / رف (اختياري)</label><input id="cl" value="'+esc(S.lab)+'" style="width:110px"></div><label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" id="cf" style="width:auto"'+(S.full?' checked':'')+'> جرد كامل (اللي ما اتعدش في القسم = صفر)</label></div><p class="mute" style="margin-top:0">امسح كل قطعة بالباركود (كل مسحة = قطعة)، راجع الفروق، وبعدين ابعت الجرد. الكاشير بيبعت للمدير يعتمد، والمدير يقدر يعتمد على طول.</p><div id="pk"></div><div id="tl"></div></div>';
  bindBranch(()=>{S.cnt={};render()});
  $('#cc').onchange=e=>{S.cat=e.target.value};$('#cl').oninput=e=>S.lab=e.target.value;$('#cf').onchange=e=>S.full=e.target.checked;
  const lines=()=>Object.keys(S.cnt).map(id=>({variantId:id,counted:S.cnt[id]}));
  const draw=()=>{const ids=Object.keys(S.cnt);
    $('#tl').innerHTML=ids.length?'<div class="row" style="margin:12px 0"><span class="tag g">تم عد '+ids.reduce((a,i)=>a+S.cnt[i],0)+' قطعة</span></div><div class="tw"><table><tr><th>الصنف</th><th>الرصيد بالسيستم</th><th>العد الفعلي</th><th>الفرق</th></tr>'+
      ids.map(id=>{const c=S.cnt[id],s=stock(br,id),d=c-s;return '<tr><td>'+vn(id)+'</td><td class="num">'+s+'</td><td style="width:90px"><input type="number" min="0" value="'+c+'" data-c="'+id+'"></td><td class="num"><span class="tag '+(d<0?'r':d>0?'y':'g')+'">'+(d>0?'زيادة '+d:d<0?'عجز '+(-d):'مطابق')+'</span></td></tr>'}).join('')+'</table></div><div class="row" style="margin-top:12px"><button class="btn gold" id="ap">إرسال الجرد'+(isMgr()?'':' للمدير')+'</button><button class="btn ghost" id="exc">تصدير الفروق</button></div>':'<div class="empty">امسح الأصناف اللي اتعدت</div>';
    $('#tl').querySelectorAll('[data-c]').forEach(i=>i.onchange=()=>{S.cnt[i.dataset.c]=Math.max(0,+i.value);draw()});
    const ex=$('#exc');if(ex)ex.onclick=()=>csvOut('فروق-الجرد',[['الصنف','النظام','الفعلي','الفرق'],...lines().map(l=>[vt(l.variantId),stock(br,l.variantId),l.counted,l.counted-stock(br,l.variantId)])]);
    const ap=$('#ap');if(ap)ap.onclick=async()=>{try{const s=await op('stocktakeSubmit',{branch:br,counts:lines(),category:S.cat,label:S.lab,full:!!S.full},'تم إرسال الجرد ✓');
      if(isMgr()&&s&&s.id&&confirm('اعتماد الجرد دلوقتي وتعديل الرصيد؟'))await op('stocktakeApprove',{id:s.id},'تم اعتماد الجرد وتعديل الرصيد ✓');
      S.cnt={};render()}catch(e){}}};
  picker('pk',id=>{S.cnt[id]=(S.cnt[id]||0)+1;draw()},{noStock:1});draw();
  const pend=D.stocktakes.filter(s=>s.branch===br&&s.status==='pending').reverse();
  if(pend.length){m.insertAdjacentHTML('beforeend','<div class="card" style="margin-top:14px"><h3>جرد مستني اعتماد</h3><div class="tw"><table><tr><th>#</th><th>التاريخ</th><th>عدّ</th><th>النطاق</th><th>القطع</th><th>الفروق</th>'+(isMgr()?'<th></th>':'')+'</tr>'+
    pend.map(s=>'<tr><td>#'+s.no+'</td><td>'+dt(s.date)+'</td><td>'+esc(s.user)+'</td><td>'+esc(s.category||'الكل')+(s.label?' ('+esc(s.label)+')':'')+(s.full?' <span class="tag y">كامل</span>':'')+'</td><td class="num">'+s.lines.reduce((a,l)=>a+l.counted,0)+'</td><td><span class="tag r">عجز '+s.lines.filter(l=>l.diff<0).reduce((a,l)=>a-l.diff,0)+'</span> <span class="tag y">زيادة '+s.lines.filter(l=>l.diff>0).reduce((a,l)=>a+l.diff,0)+'</span></td>'+(isMgr()?'<td style="white-space:nowrap"><button class="btn sm gold" data-a="'+s.id+'">اعتماد</button> <button class="btn sm ghost" data-r="'+s.id+'">رفض</button></td>':'')+'</tr>').join('')+'</table></div></div>');
    m.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{if(!confirm('اعتماد الجرد وتعديل الرصيد؟'))return;try{await op('stocktakeApprove',{id:b.dataset.a},'تم الاعتماد ✓');render()}catch(e){}});
    m.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{if(!confirm('رفض الجرد؟'))return;try{await op('stocktakeReject',{id:b.dataset.r},'تم الرفض');render()}catch(e){}})}
  const h=D.stocktakes.filter(s=>s.branch===br&&s.status!=='pending').slice(-5).reverse();
  if(h.length)m.insertAdjacentHTML('beforeend','<div class="card" style="margin-top:14px"><h3>جرد سابق</h3><table>'+h.map(s=>'<tr><td>#'+s.no+'</td><td>'+dt(s.date)+'</td><td>'+esc(s.user)+'</td><td>'+(s.status==='approved'?'<span class="tag g">معتمد</span>':'<span class="tag r">مرفوض</span>')+'</td><td><span class="tag r">عجز '+s.lines.filter(l=>l.diff<0).reduce((a,l)=>a-l.diff,0)+'</span> <span class="tag y">زيادة '+s.lines.filter(l=>l.diff>0).reduce((a,l)=>a+l.diff,0)+'</span></td></tr>').join('')+'</table></div>')};


VIEWS.live=m=>{m.innerHTML=head('<span class="pulse"></span> مباشر الآن','<span class="mute" id="lt">بيتحدث تلقائي</span>')+'<div id="lv"><div class="empty">جاري التحميل…</div></div>';
  const bn=id=>bname(id),pay=p=>((PAYS.find(x=>x[0]===p)||[])[1]||p);
  const draw=j=>{const t=j.today;
    $('#lv').innerHTML='<div class="grid g4" style="margin-bottom:14px"><div class="card kp"><div class="mute">مبيعات النهارده</div><div class="v">'+egp(t.total)+'</div></div><div class="card kp"><div class="mute">عدد الفواتير</div><div class="v">'+t.n+'</div></div><div class="card kp"><div class="mute">متوسط الفاتورة</div><div class="v">'+egp(t.atv)+'</div></div><div class="card kp"><div class="mute">قطع في الفاتورة</div><div class="v">'+(Math.round(t.upt*10)/10)+'</div></div></div>'+
    '<div class="grid g2"><div class="card"><h3>الفروع النهارده</h3>'+j.byBranch.map(b=>'<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="sp">'+esc(b.name)+' <span class="mute">('+b.n+' فاتورة)</span></span><b>'+egp(b.total)+'</b></div>').join('')+'</div>'+
    '<div class="card"><h3>آخر الفواتير</h3><div class="tw"><table>'+j.latest.map((s,i)=>'<tr class="'+(S.seen&&!S.seen[s.no]?'flash':'')+'"><td class="num">#'+s.no+'</td><td>'+esc(bn(s.branch))+'</td><td>'+esc(s.user)+'</td><td class="mute num">'+new Date(s.date).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})+'</td><td class="num"><b'+(s.total<0?' style="color:var(--red)"':'')+'>'+fmt(s.total)+'</b></td><td class="mute">'+(s.ref?'مرتجع':pay(s.pay))+'</td></tr>').join('')+'</table></div></div></div>';
    S.seen={};j.latest.forEach(s=>S.seen[s.no]=1);const l=$('#lt');if(l)l.textContent='آخر تحديث '+new Date().toLocaleTimeString('ar-EG')};
  const tick=async()=>{if(view!=='live')return;try{draw(await api('/api/live'))}catch(e){}if(view==='live')setTimeout(tick,4000)};tick()};

VIEWS.kpi=m=>{const mode=S.km||'day';S.kd=S.kd||day(new Date());S.kmn=S.kmn||day(new Date()).slice(0,7);
  const key=s=>mode==='day'?day(s.date):day(s.date).slice(0,7);const cur=mode==='day'?S.kd:S.kmn;
  const shift=(k,n)=>{if(mode==='day'){const d=new Date(k+'T12:00:00');d.setDate(d.getDate()+n);return day(d)}const [y,mo]=k.split('-').map(Number);const d=new Date(y,mo-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
  const prev=shift(cur,-1);const brs=isOwner()?D.branches:D.branches.filter(b=>b.id===D.me.branch);
  const calc=(k,f)=>{const a=D.sales.filter(s=>!s.ref&&key(s)===k&&f(s));const n=a.length,tot=a.reduce((x,s)=>x+s.total,0),u=a.reduce((x,s)=>x+s.items.reduce((y,i)=>y+(i.qty>0?i.qty:0),0),0);return{n,tot,atv:n?tot/n:0,upt:n?u/n:0}};
  const dl=(a,b,f)=>{if(!b)return a?'<span class="tag g">جديد</span>':'<span class="mute">-</span>';const p=(a-b)/b*100;return '<span class="tag '+(p>=0?'g':'r')+'" dir="ltr">'+(p>=0?'▲ ':'▼ ')+Math.abs(Math.round(p))+'%</span>'};
  const row=(name,f)=>{const c=calc(cur,f),p=calc(prev,f);return{name,c,p}};
  const rowsB=brs.map(b=>row(b.name,s=>s.branch===b.id));const us=[...new Set(D.sales.filter(s=>!s.ref&&key(s)===cur&&brs.some(b=>b.id===s.branch)).map(s=>s.user))];
  const rowsC=us.map(u=>row(u,s=>s.user===u&&brs.some(b=>b.id===s.branch)));const all=row('الإجمالي',s=>brs.some(b=>b.id===s.branch));
  const mx=Math.max(1,...[...rowsB,...rowsC].map(r=>r.c.atv));
  const tbl=(rows,title)=>'<div class="card" style="margin-top:14px"><h3>'+title+'</h3><div class="tw"><table><tr><th></th><th>متوسط الفاتورة</th><th></th><th>قطع/فاتورة</th><th></th><th>الفواتير</th></tr>'+(rows.length?rows.map(r=>'<tr><td><b>'+esc(r.name)+'</b></td><td class="num">'+egp(r.c.atv)+'<div class="bar"><i style="width:'+Math.round(r.c.atv/mx*100)+'%"></i></div></td><td>'+dl(r.c.atv,r.p.atv)+'</td><td class="num">'+(Math.round(r.c.upt*10)/10)+'</td><td>'+dl(r.c.upt,r.p.upt)+'</td><td class="num">'+r.c.n+'</td></tr>').join(''):'<tr><td colspan="6" class="empty">مفيش مبيعات في الفترة دي</td></tr>')+'</table></div></div>';
  const lbl=mode==='day'?new Date(cur+'T12:00:00').toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'}):new Date(cur+'-15T12:00:00').toLocaleDateString('ar-EG',{month:'long',year:'numeric'});
  m.innerHTML=head('مؤشرات الأداء','<div class="row"><button class="btn sm '+(mode==='day'?'':'ghost')+'" data-m="day">يومي</button><button class="btn sm '+(mode==='month'?'':'ghost')+'" data-m="month">شهري</button></div>')+
   '<div class="row" style="justify-content:center;margin-bottom:14px"><button class="btn sm ghost" id="pv">▶</button><b style="min-width:190px;text-align:center">'+lbl+'</b><button class="btn sm ghost" id="nx">◀</button></div>'+
   '<div class="grid g3"><div class="card kp"><div class="mute">متوسط الفاتورة (ATV)</div><div class="v">'+egp(all.c.atv)+'</div>'+dl(all.c.atv,all.p.atv)+' <span class="mute">عن '+(mode==='day'?'اليوم اللي قبله':'الشهر اللي قبله')+'</span></div><div class="card kp"><div class="mute">قطع في الفاتورة (UPT)</div><div class="v">'+(Math.round(all.c.upt*10)/10)+'</div>'+dl(all.c.upt,all.p.upt)+'</div><div class="card kp"><div class="mute">عدد الفواتير</div><div class="v">'+all.c.n+'</div>'+dl(all.c.n,all.p.n)+'</div></div>'+
   (brs.length>1?tbl(rowsB,'حسب الفرع'):'')+tbl(rowsC,'حسب الكاشير');
  m.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{S.km=b.dataset.m;render()});
  $('#pv').onclick=()=>{if(mode==='day')S.kd=shift(cur,-1);else S.kmn=shift(cur,-1);render()};$('#nx').onclick=()=>{if(mode==='day')S.kd=shift(cur,1);else S.kmn=shift(cur,1);render()}};

VIEWS.reports=m=>{const to=S.to||day(new Date()),fr=S.fr||to.slice(0,8)+'01',bf=S.b||'all';
  const sales=D.sales.filter(s=>day(s.date)>=fr&&day(s.date)<=to&&(bf==='all'||s.branch===bf));
  const grp=(keyf)=>{const g={};sales.forEach(s=>s.items.forEach(i=>{const k=keyf(s,i);const o=g[k]=g[k]||{q:0,rev:0,profit:0};o.q+=i.qty;o.rev+=i.qty*i.price;o.profit+=(i.price-(i.cost||0))*i.qty}));return Object.entries(g).sort((a,b)=>b[1].rev-a[1].rev)};
  const T=sumSales(sales);const brs=bf==='all'?D.branches:D.branches.filter(b=>b.id===bf);
  const lastSale={};D.sales.forEach(s=>s.items.forEach(i=>{if(i.qty>0)lastSale[i.variantId]=s.date}));
  const dead=D.variants.filter(v=>brs.reduce((a,b)=>a+stock(b.id,v.id),0)>0&&(!lastSale[v.id]||Date.now()-new Date(lastSale[v.id])>30*864e5));
  const low=D.variants.filter(v=>brs.some(b=>stock(b.id,v.id)<=2));
  const tbl=(rows,h)=>'<div class="tw"><table><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+rows+'</table></div>';
  const bySale=grp((s,i)=>i.variantId);const byB=grp(s=>bname(s.branch)),byC=grp(s=>s.user),byCat=grp((s,i)=>(P[V[i.variantId].productId]||{}).category||'-');
  const sr=a=>a.map(([k,o])=>'<tr><td>'+(V[k]?vn(k):esc(k))+'</td><td class="num">'+o.q+'</td><td class="num">'+fmt(o.rev)+'</td>'+(isMgr()?'<td class="num">'+fmt(o.profit)+'</td>':'')+'</tr>').join('');
  const H=['','القطع','المبيعات'].concat(isMgr()?['الربح']:[]);
  m.innerHTML=head('التقارير','<button class="btn ghost" id="ex">تصدير Excel</button>')+'<div class="card row" style="margin-bottom:14px"><div><label>من</label><input type="date" id="fr" value="'+fr+'"></div><div><label>إلى</label><input type="date" id="to" value="'+to+'"></div>'+(isOwner()?'<div><label>الفرع</label><select id="rb"><option value="all">كل الفروع</option>'+D.branches.map(b=>'<option value="'+b.id+'"'+(bf===b.id?' selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select></div>':'')+
  '<div class="sp"></div><div><span class="mute">الإجمالي</span> <b class="total">'+egp(T.total)+'</b><div class="mute">'+T.n+' فاتورة'+(isMgr()?' — ربح '+egp(T.profit):'')+'</div></div></div>'+
  '<div class="grid g2"><div class="card"><h3>حسب الفرع</h3>'+tbl(sr(byB),H)+'</div><div class="card"><h3>حسب الكاشير</h3>'+tbl(sr(byC),H)+'</div><div class="card"><h3>حسب القسم</h3>'+tbl(sr(byCat),H)+'</div><div class="card"><h3>الأكثر مبيعاً</h3>'+tbl(sr(bySale.slice(0,10)),H)+'</div>'+
  '<div class="card"><h3>راكد (بدون بيع 30 يوم)</h3>'+(dead.length?tbl(dead.slice(0,30).map(v=>'<tr><td>'+vn(v.id)+'</td><td class="num">'+brs.reduce((a,b)=>a+stock(b.id,v.id),0)+'</td></tr>').join(''),['','الرصيد']):'<div class="empty">مفيش راكد ✓</div>')+'</div>'+
  '<div class="card"><h3>ناقص (2 أو أقل)</h3>'+(low.length?tbl(low.slice(0,30).map(v=>'<tr><td>'+vn(v.id)+'</td>'+brs.map(b=>'<td class="num">'+stock(b.id,v.id)+'</td>').join('')+'</tr>').join(''),['',...brs.map(b=>esc(b.name))]):'<div class="empty">✓</div>')+'</div></div>';
  const ch=()=>{S.fr=$('#fr').value;S.to=$('#to').value;const r=$('#rb');if(r)S.b=r.value;render()};['fr','to','rb'].forEach(i=>{const e=$('#'+i);if(e)e.onchange=ch});
  $('#ex').onclick=()=>csvOut('تقرير-مبيعات-'+fr+'-'+to,[['فاتورة','التاريخ','الفرع','الكاشير','الصنف','الكمية','السعر','خصم الفاتورة','إجمالي الفاتورة','الدفع','مرتجع عن'],...sales.flatMap(s=>s.items.map(i=>[s.no,dt(s.date),bname(s.branch),s.user,vt(i.variantId),i.qty,i.price,s.discount,s.total,s.pay,s.ref||'']))])};

VIEWS.settings=m=>{m.innerHTML=head('الإعدادات')+'<div class="grid g2"><div class="card"><h3>المحل</h3><div class="f"><label>اسم المحل (يظهر على الفاتورة والليبل)</label><input id="sn" value="'+esc(D.settings.shop)+'"></div><div class="f"><label>سطر أسفل الفاتورة</label><input id="sf" value="'+esc(D.settings.footer)+'"></div><button class="btn" id="ss"'+(isOwner()?'':' disabled')+'>حفظ</button></div>'+
  '<div class="card"><h3>رقمي السري</h3><div class="f"><input id="np" type="password" placeholder="رقم سري جديد" inputmode="numeric"></div><button class="btn" id="cp">تغيير</button></div></div>'+
  (isOwner()?'<div class="card" style="margin-top:14px"><div class="row"><h3 class="sp">المستخدمين</h3><button class="btn sm" id="nu">+ مستخدم</button></div><table><tr><th>الاسم</th><th>الدخول</th><th>الصلاحية</th><th>الفرع</th><th></th></tr>'+D.users.map(u=>'<tr><td>'+esc(u.name)+'</td><td>'+esc(u.username)+'</td><td>'+({owner:'مالك',manager:'مدير فرع',cashier:'كاشير'}[u.role])+'</td><td>'+esc(bname(u.branch))+'</td><td><button class="btn sm ghost" data-u="'+u.id+'">تعديل</button></td></tr>').join('')+'</table></div>'+
  '<div class="card" style="margin-top:14px"><div class="row"><h3 class="sp">الفروع</h3><button class="btn sm" id="nb">+ فرع</button></div>'+D.branches.map(b=>'<div class="row" style="padding:6px 0"><span class="sp">'+esc(b.name)+'</span><button class="btn sm ghost" data-b="'+b.id+'">تسمية</button></div>').join('')+'</div>'+
  '<div class="card" style="margin-top:14px"><h3>التفعيل</h3><p class="mute" style="margin-top:0">'+({trial:'تجربة مجانية — باقي '+(D.lic.daysLeft||0)+' يوم',demo:'نسخة تجريبية',active:D.lic.type==='lifetime'?'مفعّل مدى الحياة ✓':'اشتراك شهري — ينتهي بعد '+(D.lic.daysLeft||0)+' يوم'}[D.lic.state]||'')+'</p><div class="row"><span class="mute">رقم التركيب</span><b class="num" style="direction:ltr;letter-spacing:2px">'+esc(D.lic.installId||'')+'</b></div><div class="f" style="margin-top:12px"><label>كود تفعيل / تجديد</label><textarea id="lc" rows="2" style="direction:ltr" placeholder="الصق الكود هنا"></textarea></div><button class="btn gold" id="lg">تفعيل</button></div>'+
  '<div class="card" style="margin-top:14px"><h3>سجل العمليات (الخصم، التعديل، الحذف…)</h3><div class="tw"><table><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>التفاصيل</th></tr>'+D.audit.slice(0,60).map(a=>'<tr><td class="mute num">'+dt(a.t)+'</td><td>'+esc(a.user)+'</td><td>'+esc(a.action)+'</td><td>'+esc(a.detail)+'</td></tr>').join('')+'</table></div></div>':'');
  $('#cp').onclick=async()=>{try{await op('changePin',{pin:$('#np').value},'تم تغيير الرقم السري ✓');$('#np').value=''}catch(e){}};
  if(!isOwner())return;$('#lg').onclick=async()=>{try{const r=await fetch('/api/activate',{method:'POST',body:JSON.stringify({code:$('#lc').value})});const j=await r.json();if(!r.ok){toast(j.error||'خطأ',1);return}toast('تم التفعيل ✓');await load();idx();render()}catch(e){toast('مشكلة في الاتصال',1)}};$('#ss').onclick=()=>op('saveSettings',{settings:{shop:$('#sn').value,footer:$('#sf').value}}).then(render);
  const uf=u=>{u=u||{role:'cashier'};modal('<h3>'+(u.id?'تعديل':'مستخدم جديد')+'</h3><div class="f"><label>الاسم</label><input id="un" value="'+esc(u.name||'')+'"></div><div class="f"><label>اسم الدخول</label><input id="uu" value="'+esc(u.username||'')+'" autocapitalize="none"></div><div class="f"><label>الرقم السري '+(u.id?'(سيبه فاضي لو مش هتغيره)':'')+'</label><input id="up" type="password"></div><div class="f"><label>الصلاحية</label><select id="ur"><option value="cashier">كاشير</option><option value="manager">مدير فرع</option><option value="owner">مالك</option></select></div><div class="f"><label>الفرع</label><select id="ub">'+D.branches.map(b=>'<option value="'+b.id+'">'+esc(b.name)+'</option>').join('')+'</select></div><div class="row"><button class="btn" id="us">حفظ</button>'+(u.id?'<button class="btn red sm" id="ud">حذف</button>':'')+'<button class="btn ghost" onclick="closeModal()">إغلاق</button></div>');
    $('#ur').value=u.role;if(u.branch)$('#ub').value=u.branch;
    $('#us').onclick=async()=>{try{await op('saveUser',{user:{id:u.id,name:$('#un').value,username:$('#uu').value,pin:$('#up').value,role:$('#ur').value,branch:$('#ub').value}});closeModal();render()}catch(e){}};
    const d=$('#ud');if(d)d.onclick=async()=>{if(confirm('حذف المستخدم؟')){try{await op('deleteUser',{id:u.id});closeModal();render()}catch(e){}}}};
  $('#nu').onclick=()=>uf();m.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>uf(D.users.find(x=>x.id===b.dataset.u)));
  $('#nb').onclick=async()=>{const n=prompt('اسم الفرع الجديد');if(n){await op('saveBranch',{branch:{name:n}});render()}};
  m.querySelectorAll('[data-b]').forEach(b=>b.onclick=async()=>{const n=prompt('الاسم الجديد',bname(b.dataset.b));if(n){await op('saveBranch',{branch:{id:b.dataset.b,name:n}});render()}})};
// ---- shift / Z / X / exceptions ----
function zCard(r,title){const M=r.byMethod||{};const mm=(k,n)=>M[k]==null?'':'<tr><td>'+n+'</td><td class="num">'+egp(M[k])+'</td></tr>';
  const pk=typeof r.parked==='number'?r.parked+' معلقة حالياً':Object.entries(r.parked||{}).map(([k,v])=>({parked:'معلقة',expired:'انتهت آخر اليوم',cleared:'اتمسحت',resumed:'اتكملت'}[k]||k)+' '+v).join(' · ');
  return '<div class="card"><h3>'+title+'</h3><table><tr><td>عدد الفواتير</td><td class="num">'+r.invoices+'</td></tr><tr><td>المبيعات قبل الخصم</td><td class="num">'+egp(r.gross)+'</td></tr><tr><td>الخصومات</td><td class="num">'+egp(r.discounts)+'</td></tr><tr><td>المرتجعات</td><td class="num">'+r.returnsN+' / '+egp(r.returnsV)+'</td></tr><tr><td>فواتير ملغية</td><td class="num">'+r.voidsN+' / '+egp(r.voidsV)+'</td></tr>'+(r.net!=null?'<tr><td><b>صافي الحركة</b></td><td class="num"><b>'+egp(r.net)+'</b></td></tr>':'')+'</table>'+
  '<h4 style="margin:14px 0 6px">حسب طريقة الدفع</h4><table>'+mm('cash','كاش')+mm('card','فيزا')+mm('wallet','محفظة')+mm('instapay','انستاباي')+'</table>'+(r.hidden?'<div class="mute" style="font-size:12px">الكاش مخفي لحد قفل الوردية (عدّ الدرج بدون ما تشوف المتوقع)</div>':'')+
  (r.shifts&&r.shifts.length?'<h4 style="margin:14px 0 6px">الورديات</h4><table><tr><th>فتح</th><th>العهدة</th><th>العدّ</th><th>المتوقع</th><th>الفرق</th></tr>'+r.shifts.map(s=>'<tr><td class="mute">'+dts(s.openedAt)+'</td><td class="num">'+fmt(s.float)+'</td>'+(s.closedAt?'<td class="num">'+fmt(s.counted)+'</td><td class="num">'+fmt(s.expected)+'</td><td class="num"><span class="tag '+(s.variance===0?'g':'r')+'">'+(s.variance>0?'زيادة ':s.variance<0?'عجز ':'مطابق')+(s.variance?fmt(Math.abs(s.variance)):'')+'</span></td>':'<td colspan="3"><span class="tag y">مفتوحة</span></td>')+'</tr>').join('')+'</table>':'')+(pk?'<div class="mute" style="margin-top:10px;font-size:13px">فواتير معلقة: '+pk+'</div>':'')+'</div>'}
VIEWS.shift=m=>{const sh=D.myShift;
  if(!sh){openCard(m,'الوردية');return}
  const others=isMgr()?D.shifts.filter(s=>!s.closedAt&&s.userId!==D.me.id):[];
  const closed=D.shifts.filter(s=>s.closedAt).slice(-8).reverse();
  m.innerHTML=head('الوردية')+'<div class="grid g2"><div class="card"><h3>وردية مفتوحة</h3><div class="mute">من '+dts(sh.openedAt)+' — العهدة '+egp(sh.float)+'</div><div class="row" style="margin:14px 0"><button class="btn ghost" id="xr">تقرير X (معاينة بدون قفل)</button></div>'+
   '<h4 style="margin:18px 0 6px">قفل الوردية</h4><p class="mute" style="margin-top:0">عدّ الفلوس اللي في الدرج واكتب المبلغ. السيستم هيقارن بعد ما تأكد.</p><input id="cc" type="number" inputmode="decimal" placeholder="المبلغ اللي في الدرج" style="font-size:20px;text-align:center"><button class="btn big" id="cl" style="margin-top:12px">قفل الوردية</button></div>'+
   '<div class="card"><h3>آخر الورديات المقفولة</h3>'+(closed.length?'<table>'+closed.map(s=>'<tr><td>'+esc(s.user)+'</td><td class="mute">'+dts(s.closedAt)+'</td><td><span class="tag '+(s.variance===0?'g':'r')+'">'+(s.variance===0?'مطابق':(s.variance>0?'زيادة ':'عجز ')+fmt(Math.abs(s.variance)))+'</span></td></tr>').join('')+'</table>':'<div class="empty">لسه مفيش</div>')+'</div></div>'+
   (others.length?'<div class="card" style="margin-top:14px"><h3>ورديات مفتوحة لمستخدمين تانيين</h3><table>'+others.map(s=>'<tr><td>'+esc(s.user)+'</td><td class="mute">'+dts(s.openedAt)+'</td><td><button class="btn sm ghost" data-x="'+s.id+'">X</button> <button class="btn sm" data-z="'+s.id+'">قفل</button></td></tr>').join('')+'</table></div>':'');
  $('#xr').onclick=async()=>{try{const r=await op('report',{type:'x'},false);modal('<h3>تقرير X (مؤقت — لم تُقفل الوردية)</h3>'+zCard(r,esc(r.user))+'<button class="btn ghost" onclick="closeModal()" style="margin-top:12px">إغلاق</button>')}catch(e){}};
  const closeIt=async id=>{const el=$('#cc');const counted=id?prompt('المبلغ اللي اتعد في الدرج:'):el.value;if(counted===''||counted==null){toast('اكتب المبلغ اللي عديته',1);return}if(!confirm('تأكيد قفل الوردية بمبلغ '+counted+' ؟ (مفيش رجوع)'))return;
    try{const s=await op('shiftClose',{counted,shiftId:id},false);modal('<h3>تم قفل الوردية</h3><table><tr><td>المبلغ المعدود</td><td class="num">'+egp(s.counted)+'</td></tr><tr><td>المتوقع (عهدة + كاش − مرتجع كاش)</td><td class="num">'+egp(s.expected)+'</td></tr><tr><td><b>الفرق</b></td><td class="num"><span class="tag '+(s.variance===0?'g':'r')+'">'+(s.variance===0?'مطابق ✓':(s.variance>0?'زيادة ':'عجز ')+egp(Math.abs(s.variance)))+'</span></td></tr></table><button class="btn gold" id="mo" style="margin-top:14px">تم</button>');$('#mo').onclick=()=>{closeModal();render()}}catch(e){}};
  $('#cl').onclick=()=>closeIt();
  m.querySelectorAll('[data-x]').forEach(b=>b.onclick=async()=>{try{const r=await op('report',{type:'x',shiftId:b.dataset.x},false);modal('<h3>تقرير X — '+esc(r.user)+'</h3>'+zCard(r,'وردية مفتوحة')+'<button class="btn ghost" onclick="closeModal()" style="margin-top:12px">إغلاق</button>')}catch(e){}});
  m.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>closeIt(b.dataset.z))};
VIEWS.z=async m=>{const date=S.zd||day(new Date());const brs=isOwner()?D.branches:D.branches.filter(b=>b.id===D.me.branch);
  m.innerHTML=head('تقرير Z اليومي','<input type="date" id="zd" value="'+date+'" style="width:auto"><button class="btn ghost" id="zp">طباعة</button>')+'<div id="zb"><div class="empty">...</div></div>';
  $('#zd').onchange=e=>{S.zd=e.target.value;render()};
  let html='';for(const b of brs){try{const r=await op('report',{type:'z',branch:b.id,date},false);
    html+='<h2 style="margin:18px 0 10px">'+esc(b.name)+' — '+r.date+'</h2>'+(r.rows.length?'<div class="grid g2">'+r.rows.map(x=>zCard(x,'الكاشير: '+esc(x.user))).join('')+'</div><div style="margin-top:14px">'+zCard(r.total,'إجمالي الفرع لليوم')+'</div>':'<div class="card empty">مفيش حركة</div>')}catch(e){html+='<div class="card neg">'+esc(e.message)+'</div>'}}
  $('#zb').innerHTML=html;$('#zp').onclick=()=>printHTML('<div style="padding:10px">'+html+'</div>','table{width:100%;font-size:11pt}.card{border:1px solid #999;padding:8px;margin:8px 0}.grid{display:block}.num{text-align:left}.tag{border:1px solid #999;padding:0 4px}')};
VIEWS.exc=async m=>{const to=S.ex_to||day(new Date()),from=S.ex_fr||(()=>{const d=new Date();d.setDate(d.getDate()-6);return day(d)})(),bf=S.ex_b||'all';
  m.innerHTML=head('تقرير الاستثناءات')+'<div class="card row" style="margin-bottom:14px"><div><label>من</label><input type="date" id="ef" value="'+from+'"></div><div><label>إلى</label><input type="date" id="et" value="'+to+'"></div><div><label>الفرع</label><select id="eb"><option value="all">كل الفروع</option>'+D.branches.map(b=>'<option value="'+b.id+'"'+(bf===b.id?' selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select></div></div><div id="eo"><div class="empty">...</div></div>';
  const ch=()=>{S.ex_fr=$('#ef').value;S.ex_to=$('#et').value;S.ex_b=$('#eb').value;render()};['ef','et','eb'].forEach(i=>$('#'+i).onchange=ch);
  try{const r=await op('exceptions',{from,to,branch:bf},false);const c=(n,v,bad)=>'<td class="num">'+(n?'<span class="tag '+(bad?'r':'y')+'">'+n+'</span>'+(v?'<div class="mute" style="font-size:11px">'+fmt(v)+'</div>':''):'<span class="mute">0</span>')+'</td>';
    $('#eo').innerHTML='<div class="card"><div class="tw"><table><tr><th>المستخدم</th><th>إلغاء بعد الدفع</th><th>سطور ممسوحة</th><th>خصومات</th><th>تغيير سعر</th><th>مرتجعات</th><th>معلقة اتمسحت</th><th>بيع بدون رصيد</th><th>تصحيح مخزون</th><th>فروق الدرج</th></tr>'+
      (r.rows.length?r.rows.map(x=>'<tr><td><b>'+esc(x.user)+'</b></td>'+c(x.void,x.voidV,1)+c(x.line_deleted)+c(x.discount,x.discountV)+c(x.price_override,0,1)+c(x.return,x.returnV)+c(x.parked_cleared)+c(x.oos_override,0,1)+c(x.stock_adjust)+c(x.varianceN,x.varianceV,1)+'</tr>').join(''):'<tr><td colspan="10" class="empty">مفيش استثناءات في الفترة دي ✓</td></tr>')+'</table></div></div>'+
      (r.shortages.length?'<div class="card" style="margin-top:14px"><h3>عجز في تحويلات الفروع</h3><table>'+r.shortages.map(s=>'<tr><td>إذن #'+s.no+'</td><td>'+esc(bname(s.from))+' ← '+esc(bname(s.to))+'</td><td><span class="tag r">عجز '+s.short+' قطعة</span></td></tr>').join('')+'</table></div>':'')+
      '<div class="card" style="margin-top:14px"><h3>آخر التفاصيل (مين / إمتى / إيه)</h3><div class="tw"><table><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>التفاصيل</th><th>اعتماد</th></tr>'+r.details.map(a=>'<tr><td class="mute num">'+dts(a.t)+'</td><td>'+esc(a.user)+'</td><td>'+esc(a.action)+'</td><td>'+esc(a.detail)+'</td><td>'+esc(a.approver||'')+'</td></tr>').join('')+'</table></div></div>'}catch(e){$('#eo').innerHTML='<div class="card neg">'+esc(e.message)+'</div>'}};
(async()=>{let c=null;try{c=JSON.parse(localStorage.cache||'null')}catch(e){}
  try{LIC=await (await fetch('/api/license',{method:'POST'})).json()}catch(e){}
  if(token&&!(LIC&&LIC.state==='locked')){try{await load();idx()}catch(e){D=null;
    if(e&&e.net&&c&&licOkOffline(c)&&c.D){D=c.D;LIC=c.lic;ON=false;try{idx()}catch(e2){D=null}}}}
  if(!LIC&&c&&c.lic)LIC=c.lic;render();badg()})();
setInterval(()=>{if(D&&!document.querySelector('#modal .mbox')&&['dash','transfer'].includes(view)&&document.activeElement.tagName!=='INPUT')load().then(()=>{idx();render()}).catch(()=>{})},60000);
