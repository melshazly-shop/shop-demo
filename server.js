// Zero-dependency server. Data lives in data/db.json (auto-backup daily). Run: node server.js
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,DIR=process.env.DATA_DIR||path.join(__dirname,'data'),FILE=path.join(DIR,'db.json');
fs.mkdirSync(DIR,{recursive:true});
const TZ='Africa/Cairo',dkey=iso=>new Date(iso).toLocaleDateString('en-CA',{timeZone:TZ});
const uid=()=>crypto.randomBytes(5).toString('hex');
const hash=p=>crypto.createHash('sha256').update('shop:'+p).digest('hex');
const rank={cashier:0,manager:1,owner:2};
const CAP={cashier:0.10,manager:0.30,owner:1};
let db;
function seed(){
  db={seq:{inv:1000,bc:100000,tr:0,rc:0,st:0},
   branches:[{id:'b1',name:'الفرع الرئيسي'},{id:'b2',name:'الفرع الثاني'}],
   users:[{id:'u1',name:'صاحب المحل',username:'owner',pin:hash('1234'),role:'owner',branch:null},
          {id:'u2',name:'مدير فرع 1',username:'manager',pin:hash('1234'),role:'manager',branch:'b1'},
          {id:'u3',name:'كاشير 1',username:'cashier',pin:hash('1234'),role:'cashier',branch:'b1'}],
   products:[],variants:[],stock:{},damaged:{},sales:[],shifts:[],transfers:[],receipts:[],stocktakes:[],parked:[],corrections:[],audit:[],settings:{shop:'محل الأناقة',footer:'شكراً لزيارتكم'}};
  const demo=[['فستان سهرة','فساتين',450,890,['S','M','L'],['أسود','أحمر']],['بلوزة قطن','بلوزات',120,280,['S','M','L'],['أبيض','بيج']],['بنطلون جينز','بناطيل',200,450,['38','40','42'],['أزرق']],['طرحة حرير','إكسسوار',60,150,['حر'],['وردي','رمادي']]];
  for(const [n,c,cost,price,sz,cl] of demo){const p={id:uid(),name:n,category:c,cost,price};db.products.push(p);
    for(const s of sz)for(const k of cl){const v={id:uid(),productId:p.id,size:s,color:k,barcode:String(++db.seq.bc)};db.variants.push(v);
      db.stock['b1|'+v.id]=3+Math.floor(Math.random()*8);db.stock['b2|'+v.id]=Math.floor(Math.random()*6);}}
}
const _existed=fs.existsSync(FILE);
if(fs.existsSync(FILE))db=JSON.parse(fs.readFileSync(FILE,'utf8'));else seed();
const LIC=require('./lic.js');LIC.init(DIR,_existed);
if(!db.images)db.images={};
for(const k of ['shifts','parked','corrections','audit','damaged']) if(!db[k])db[k]=k==='damaged'?{}:[];
let dirty=true;
function save(){if(!dirty)return;dirty=false;fs.writeFileSync(FILE+'.tmp',JSON.stringify(db));fs.renameSync(FILE+'.tmp',FILE);
  const day=new Date().toISOString().slice(0,10),bk=path.join(DIR,'backup-'+day+'.json');if(!fs.existsSync(bk))fs.copyFileSync(FILE,bk);}
setInterval(()=>save(),2000);
// Optional Hugging Face dataset sync (durable demo persistence across restarts)
const HF_REPO=process.env.HF_DATA_REPO,HF_TOK=process.env.HF_TOKEN;let pushTimer=null,pushing=false;
function push(){if(!HF_REPO||!HF_TOK)return Promise.resolve();if(pushing){clearTimeout(pushTimer);pushTimer=setTimeout(push,8000);return Promise.resolve()}
  pushing=true;const body={summary:'db sync',files:[{path:'db.json',encoding:'base64',content:Buffer.from(fs.readFileSync(FILE)).toString('base64')}]};
  return fetch('https://huggingface.co/api/datasets/'+HF_REPO+'/commit/main',{method:'POST',headers:{authorization:'Bearer '+HF_TOK,'content-type':'application/json'},body:JSON.stringify(body)})
   .then(r=>{if(!r.ok)console.log('hf push',r.status)}).catch(e=>console.log('hf push fail',e.message)).finally(()=>{pushing=false})}
function schedulePush(){if(!HF_REPO||!HF_TOK)return;clearTimeout(pushTimer);pushTimer=setTimeout(push,8000)}
const _save=save;save=function(){if(!dirty)return;_save();schedulePush()};
const shutdown=sig=>{save();Promise.race([push(),new Promise(r=>setTimeout(r,4000))]).then(()=>process.exit())};
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
if(!db.sess)db.sess={};const sessions=db.sess;
const log=(u,action,detail,x={})=>{db.audit.unshift({t:new Date().toISOString(),user:u.name,userId:u.id,branch:u.branch||x.branch||null,action,detail,...x});if(db.audit.length>20000)db.audit.length=20000};
const st=(b,v)=>db.stock[b+'|'+v]||0, addst=(b,v,q)=>{db.stock[b+'|'+v]=st(b,v)+q};
const addDmg=(b,v,q)=>{db.damaged[b+'|'+v]=(db.damaged[b+'|'+v]||0)+q};
const err=(m,need)=>{throw Object.assign(new Error(m),{user:true,need})};
const isMgr=u=>u.role!=='cashier';
function branchOf(u,b){return u.role==='owner'?(b||u.branch||db.branches[0].id):u.branch}
const apFails={};
function approve(u,ap,need,why){
  if(rank[u.role]>=rank[need])return null;
  if(!ap||!ap.username)err(why||'يحتاج اعتماد مدير',need);
  const f=apFails[u.id]||{n:0,t:0};if(f.n>=5&&Date.now()-f.t<6e5)err('محاولات اعتماد كتير، استنى 10 دقايق');
  const a=db.users.find(x=>x.username===ap.username&&x.pin===hash(ap.pin||''));
  if(!a||rank[a.role]<rank[need]||(a.role==='manager'&&a.branch!==u.branch)){apFails[u.id]={n:f.n+1,t:Date.now()};err('بيانات المعتمد غير صحيحة',need)}
  apFails[u.id]={n:0,t:0};return a}
const openShift=u=>db.shifts.find(s=>s.userId===u.id&&!s.closedAt);
const pOf=vid=>{const v=db.variants.find(x=>x.id===vid);return v&&db.products.find(p=>p.id===v.productId)};
function applyLine(branch,l,sign){ // sign=-1 normal sale effect, +1 reverse
  const q=l.qty*sign; // q>0 means stock goes up
  if(l.qty<0&&l.damaged){addDmg(branch,l.variantId,-l.qty*(sign===-1?1:-1))}else addst(branch,l.variantId,q);}
const REASONS=['size','defect','changed'];
const ops={
 saveProduct(u,{product,variants}){if(!isMgr(u))err('غير مسموح');
  let p=db.products.find(x=>x.id===product.id);
  if(!p){p={id:uid()};db.products.push(p)}
  const oldPrice=p.price;
  Object.assign(p,{name:String(product.name||'').trim(),category:product.category||'',cost:+product.cost||0,price:+product.price||0});
  if(!p.name)err('اسم الصنف مطلوب');
  if(product.image){const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(String(product.image));if(!m||m[2].length>260000)err('الصورة غير صالحة أو كبيرة');db.images[p.id]=product.image;p.img=Date.now()}
  if(oldPrice!=null&&oldPrice!==p.price)log(u,'تغيير سعر',p.name+': '+oldPrice+' ← '+p.price,{kind:'price_change'});
  for(const v of variants||[]){
    let x=db.variants.find(y=>y.productId===p.id&&y.size===v.size&&y.color===v.color);
    if(!x){x={id:uid(),productId:p.id,size:v.size||'',color:v.color||'',barcode:v.barcode||String(++db.seq.bc)};db.variants.push(x)}
    if(v.qty&&v.branch)addst(v.branch,x.id,+v.qty);
  }
  log(u,'حفظ صنف',p.name);return p},
 deleteProduct(u,{id}){if(u.role!=='owner')err('للمالك فقط');const p=db.products.find(x=>x.id===id);
  db.variants=db.variants.filter(v=>v.productId!==id);db.products=db.products.filter(x=>x.id!==id);log(u,'حذف صنف',p&&p.name)},
 // ---- shifts ----
 shiftOpen(u,{float}){if(!u.branch)err('المالك مش بيفتح وردية');if(openShift(u))err('عندك وردية مفتوحة');
  const f=+float;if(isNaN(f)||f<0)err('اكتب عدّ الدرج الافتتاحي');
  const s={id:uid(),branch:u.branch,userId:u.id,user:u.name,openedAt:new Date().toISOString(),float:f,closedAt:null};
  db.shifts.push(s);log(u,'فتح وردية','عهدة '+f,{kind:'shift_open',amount:f});return s},
 shiftClose(u,{counted,note,shiftId}){let s=shiftId?db.shifts.find(x=>x.id===shiftId):openShift(u);
  if(!s||s.closedAt)err('مفيش وردية مفتوحة');
  if(s.userId!==u.id){if(!isMgr(u)||(u.role!=='owner'&&u.branch!==s.branch))err('غير مسموح')}
  const c=+counted;if(counted===''||counted==null||isNaN(c)||c<0)err('اكتب المبلغ اللي عديته في الدرج');
  const cash=db.sales.filter(x=>x.shiftId===s.id&&x.pay==='cash').reduce((a,x)=>a+x.total,0);
  s.cashSales=cash;s.expected=s.float+cash;s.counted=c;s.variance=c-s.expected;s.closedAt=new Date().toISOString();s.closedBy=u.name;s.note=note||'';
  db.parked.forEach(p=>{if(p.state==='parked'&&p.userId===s.userId){p.state='expired';p.endedAt=s.closedAt}});
  log(u,'قفل وردية','وردية '+s.user+': عدّ '+c+' / المتوقع '+s.expected+' / الفرق '+s.variance,{kind:'shift_close',amount:s.variance,branch:s.branch});
  if(s.variance!==0)log(u,'فرق درج','فرق '+s.variance+' على '+s.user,{kind:'variance',amount:s.variance,branch:s.branch,subject:s.user,subjectId:s.userId});
  return s},
 // ---- sales ----
 sale(u,{branch,items,discount,pay,ref,note,paid,approver,date,cuid,cno,off}){
  branch=branchOf(u,branch);if(!items||!items.length)err('الفاتورة فاضية');
  if(cuid){const dup=db.sales.find(x=>x.cuid===cuid);if(dup)return dup}
  let when=new Date();if(date){if(u.role!=='owner'&&!off)err('تسجيل فاتورة بتاريخ قديم للمالك فقط');when=new Date(date);if(isNaN(when))err('تاريخ غير صحيح')}
  let sh=null;if(u.role!=='owner'){sh=openShift(u);if(!sh){if(off)sh=null;else err('افتح الوردية الأول')}else if(sh.branch!==branch)err('الوردية على فرع تاني')}
  let orig=null;if(ref){orig=db.sales.find(s=>(s.no===+ref||(s.cno&&s.cno===String(ref).trim()))&&!s.ref&&!s.voidOf);if(!orig)err('فاتورة أصلية مش موجودة');if(orig.voided)err('الفاتورة دي ملغية');if(u.role!=='owner'&&orig.branch!==branch)err('فاتورة من فرع تاني')}
  let sub=0,gross=0;const lines=[],reasons=[],cum={},oos=[];let level='cashier';const up=l=>{if(off)return;if(rank[l]>rank[level])level=l};
  const overrides=[];let hasNeg=false;
  for(const it of items){const v=db.variants.find(x=>x.id===it.variantId);if(!v)err('صنف غير معروف');
    const q=+it.qty|0;if(!q)continue;const p=db.products.find(x=>x.id===v.productId);
    if(q>0){cum[v.id]=(cum[v.id]||0)+q;const short=cum[v.id]-Math.max(0,st(branch,v.id));if(short>0){if(!it.oos&&!off)err('الكمية غير متاحة: '+p.name+' '+v.size+' '+v.color);if(!off)up('manager');if(!reasons.includes('بيع بدون رصيد'))reasons.push('بيع بدون رصيد');oos.push({variantId:v.id,qty:Math.min(short,q),name:p.name+' '+v.size+' '+v.color,sync:!!off})}}
    const price=+it.price;if(isNaN(price)||price<0)err('سعر غير صحيح');
    const line={variantId:v.id,qty:q,price,cost:p.cost};
    if(q>0){gross+=price*q;if(price!==p.price){overrides.push(p.name+' '+p.price+' ← '+price);up('manager');reasons.push('تغيير سعر')}}
    if(q<0){hasNeg=true;line.reason=REASONS.includes(it.reason)?it.reason:'changed';line.damaged=!!it.damaged;
      if(orig){const sold=orig.items.filter(i=>i.variantId===v.id).reduce((a,i)=>a+i.qty,0);
        const back=db.sales.filter(s=>s.ref===orig.no&&!s.voided).flatMap(s=>s.items).filter(i=>i.variantId===v.id&&i.qty<0).reduce((a,i)=>a-i.qty,0);
        if(-q>sold-back)err('كمية المرتجع أكبر من المباعة')}}
    sub+=price*q;lines.push(line)}
  if(!lines.length)err('الفاتورة فاضية');
  const noRcpt=hasNeg&&!orig;if(noRcpt){up('manager');reasons.push('مرتجع بدون فاتورة')}
  const disc=Math.min(Math.max(+discount||0,0),Math.max(sub,0));
  if(disc>0&&gross>0){const pct=disc/gross;if(pct>CAP.manager+1e-9){up('owner');reasons.push('خصم '+Math.round(pct*100)+'%')}else if(pct>CAP[u.role]+1e-9){up('manager');reasons.push('خصم '+Math.round(pct*100)+'%')}}
  const ap=approve(u,approver,level,reasons.join(' + '));
  const total=sub-disc;let pd=(paid===''||paid==null)?total:+paid;if(isNaN(pd))err('المبلغ المدفوع غير صحيح');
  if(total>0&&pd<total)err('المدفوع أقل من إجمالي الفاتورة');if(total<=0)pd=total;
  for(const l of lines)applyLine(branch,l,-1);
  const s={id:uid(),no:++db.seq.inv,date:when.toISOString(),branch,user:u.name,userId:u.id,shiftId:sh&&sh.id,items:lines,discount:disc,total,paid:pd,change:Math.max(0,pd-total),pay:pay||'cash',ref:orig?orig.no:null,noRcpt,note:note||''};
  if(cuid){s.cuid=cuid;s.cno=cno||'';s.off=1}
  db.sales.push(s);
  const ex=ap?{approver:ap.name}:{};
  log(u,s.ref||noRcpt?'مرتجع/استبدال':'بيع','فاتورة '+s.no+' = '+s.total,{kind:'sale',amount:total,branch,...ex});
  if(disc>0)log(u,'خصم','فاتورة '+s.no+': '+disc+(ap?' (اعتماد '+ap.name+')':''),{kind:'discount',amount:disc,branch,...ex});
  oos.forEach(o=>{db.corrections.push({id:uid(),t:s.date,branch,variantId:o.variantId,qty:o.qty,saleNo:s.no,by:u.name,approver:o.sync?'مزامنة أوفلاين':ap&&ap.name,status:'open'});log(u,'بيع بدون رصيد (تصحيح مخزون مطلوب)','فاتورة '+s.no+': '+o.name+' × '+o.qty+(o.sync?' (مزامنة أوفلاين)':''),{kind:'oos_override',branch,...ex})});
  overrides.forEach(o=>log(u,'تغيير سعر في الفاتورة','فاتورة '+s.no+': '+o,{kind:'price_override',branch,...ex}));
  if(hasNeg){const rv=lines.filter(l=>l.qty<0).reduce((a,l)=>a-l.qty*l.price,0);log(u,noRcpt?'مرتجع بدون فاتورة':'مرتجع','فاتورة '+s.no+(s.ref?' على '+s.ref:'')+' قيمة '+rv+' ('+lines.filter(l=>l.qty<0).map(l=>({size:'مقاس',defect:'عيب',changed:'غيّر رأيه'}[l.reason])).join('،')+')',{kind:'return',amount:rv,branch,...ex})}
  return s},
 voidSale(u,{no,reason,approver}){const o=db.sales.find(s=>s.no===+no&&!s.voidOf);if(!o)err('الفاتورة مش موجودة');if(o.voided)err('الفاتورة ملغية قبل كده');
  if(u.role!=='owner'&&o.branch!==u.branch)err('فاتورة من فرع تاني');
  const ap=approve(u,approver,'manager','إلغاء فاتورة');if(!reason||!String(reason).trim())err('اكتب سبب الإلغاء');
  const sh=u.role==='owner'?null:openShift(u);if(u.role!=='owner'&&!sh)err('افتح الوردية الأول');
  for(const l of o.items)applyLine(o.branch,l,+1);
  const total=-o.total;const r={id:uid(),no:++db.seq.inv,date:new Date().toISOString(),branch:o.branch,user:u.name,userId:u.id,shiftId:sh&&sh.id,items:o.items.map(l=>({...l,qty:-l.qty,damaged:false})),discount:-o.discount,total,paid:total,change:0,pay:o.pay,ref:null,voidOf:o.no,note:reason};
  o.voided=true;o.voidedBy=u.name;o.voidReason=reason;db.sales.push(r);
  log(u,'إلغاء فاتورة','فاتورة '+o.no+' ('+o.total+') السبب: '+reason+(ap?' - اعتماد '+ap.name:''),{kind:'void',amount:o.total,branch:o.branch,subject:o.user,subjectId:o.userId,...(ap?{approver:ap.name}:{})});return r},
 logEvent(u,{kind,detail,amount}){if(!['line_deleted','parked_cleared'].includes(kind))err('غير مسموح');log(u,{line_deleted:'مسح سطر من الفاتورة',parked_cleared:'مسح فاتورة معلقة'}[kind],detail||'',{kind,amount:+amount||0})},
 // ---- reports ----
 report(u,{type,branch,date,shiftId}){
  const row=(sales,shifts,hideCash)=>{const live=sales.filter(s=>!s.voidOf&&!s.voided);const m={cash:0,card:0,wallet:0,instapay:0};sales.forEach(s=>{m[s.pay]=(m[s.pay]||0)+s.total});
   const r={invoices:live.filter(s=>!s.ref&&!s.noRcpt||s.items.some(i=>i.qty>0)).length,
    gross:live.reduce((a,s)=>a+s.items.filter(i=>i.qty>0).reduce((b,i)=>b+i.qty*i.price,0),0),discounts:live.reduce((a,s)=>a+s.discount,0),
    returnsN:live.filter(s=>s.items.some(i=>i.qty<0)).length,returnsV:live.reduce((a,s)=>a+s.items.filter(i=>i.qty<0).reduce((b,i)=>b-i.qty*i.price,0),0),
    voidsN:sales.filter(s=>s.voidOf).length,voidsV:sales.filter(s=>s.voidOf).reduce((a,s)=>a-s.total,0),
    net:sales.reduce((a,s)=>a+s.total,0),byMethod:m,shifts:shifts.map(s=>({id:s.id,openedAt:s.openedAt,closedAt:s.closedAt,float:s.float,...(s.closedAt?{counted:s.counted,expected:s.expected,variance:s.variance}:{})})),
    open:shifts.some(s=>!s.closedAt)};
   if(hideCash){delete r.byMethod.cash;delete r.net;r.hidden=true}return r};
  if(type==='x'){let sh=shiftId?db.shifts.find(s=>s.id===shiftId):openShift(u);if(!sh||sh.closedAt)err('مفيش وردية مفتوحة');
   if(sh.userId!==u.id&&(!isMgr(u)||(u.role!=='owner'&&u.branch!==sh.branch)))err('غير مسموح');
   const own=sh.userId===u.id;const r=row(db.sales.filter(s=>s.shiftId===sh.id),[sh],own||u.role==='cashier');r.user=sh.user;r.branch=sh.branch;r.openedAt=sh.openedAt;r.parked=db.parked.filter(p=>p.userId===sh.userId&&p.state==='parked').length;return r}
  if(!isMgr(u))err('غير مسموح');const b=u.role==='owner'?branch:u.branch;if(!b)err('اختار فرع');
  const d=date||dkey(new Date());const sales=db.sales.filter(s=>s.branch===b&&dkey(s.date)===d);
  const users=[...new Set([...sales.map(s=>s.userId),...db.shifts.filter(s=>s.branch===b&&dkey(s.openedAt)===d).map(s=>s.userId)])];
  const rows=users.map(id=>{const us=db.users.find(x=>x.id===id);const r=row(sales.filter(s=>s.userId===id),db.shifts.filter(s=>s.branch===b&&s.userId===id&&dkey(s.openedAt)===d));r.user=us?us.name:'؟';
    r.parked=db.parked.filter(p=>p.branch===b&&p.userId===id&&dkey(p.date)===d).reduce((a,p)=>{a[p.state]=(a[p.state]||0)+1;return a},{});return r});
  const tot=row(sales,db.shifts.filter(s=>s.branch===b&&dkey(s.openedAt)===d));
  return {branch:b,date:d,rows,total:tot}},
 exceptions(u,{from,to,branch}){if(u.role!=='owner')err('للمالك فقط');
  const inR=t=>{const k=dkey(t);return(!from||k>=from)&&(!to||k<=to)};const kinds=['void','discount','price_override','return','line_deleted','parked_cleared','oos_override','stock_adjust'];
  const g={};const row=(id,n)=>g[id]=g[id]||{user:n,void:0,voidV:0,discount:0,discountV:0,price_override:0,return:0,returnV:0,line_deleted:0,parked_cleared:0,oos_override:0,stock_adjust:0,varianceN:0,varianceV:0};
  db.audit.filter(a=>inR(a.t)&&(!branch||branch==='all'||a.branch===branch)).forEach(a=>{
   if(a.kind==='void'){const r=row(a.subjectId||a.userId,a.subject||a.user);r.void++;r.voidV+=a.amount||0;return}
   if(a.kind==='variance')return;if(!kinds.includes(a.kind))return;const r=row(a.userId,a.user);r[a.kind]++;if(a.kind==='stock_adjust')return;if(a.kind==='discount')r.discountV+=a.amount||0;if(a.kind==='return')r.returnV+=a.amount||0});
  db.shifts.filter(s=>s.closedAt&&inR(s.closedAt)&&(!branch||branch==='all'||s.branch===branch)&&s.variance).forEach(s=>{const r=row(s.userId,s.user);r.varianceN++;r.varianceV+=s.variance});
  const shortages=db.transfers.filter(t=>t.shortage&&inR(t.receivedAt)).map(t=>({no:t.no,from:t.from,to:t.to,short:t.shortage,ack:!!t.ack}));
  const details=db.audit.filter(a=>inR(a.t)&&kinds.includes(a.kind)&&(!branch||branch==='all'||a.branch===branch)).slice(0,80);
  return {rows:Object.values(g),shortages,details}},
 // ---- receipt / transfers ----
 receipt(u,{branch,supplier,items}){if(!isMgr(u))err('غير مسموح');branch=branchOf(u,branch);
  const r={id:uid(),no:++db.seq.rc,date:new Date().toISOString(),branch,supplier:supplier||'',user:u.name,items:[]};
  for(const it of items){const q=+it.qty|0;if(q<=0)continue;addst(branch,it.variantId,q);
    const v=db.variants.find(x=>x.id===it.variantId),p=db.products.find(x=>x.id===v.productId);
    if(it.cost!=null&&it.cost!==''){p.cost=+it.cost}r.items.push({variantId:it.variantId,qty:q,cost:+it.cost||p.cost})}
  if(!r.items.length)err('مفيش أصناف');db.receipts.push(r);log(u,'استلام بضاعة','إذن '+r.no+' من '+r.supplier);return r},
 transferCreate(u,{from,to,items}){if(!isMgr(u))err('غير مسموح');from=branchOf(u,from);if(from===to)err('اختار فرع تاني');
  const t={id:uid(),no:++db.seq.tr,date:new Date().toISOString(),from,to,user:u.name,status:'open',items:[]};
  for(const it of items){const q=+it.qty|0;if(q<=0)continue;t.items.push({variantId:it.variantId,qty:q,received:0})}
  if(!t.items.length)err('مفيش أصناف');db.transfers.push(t);log(u,'إذن تحويل مفتوح','إذن '+t.no,{kind:'transfer'});return t},
 transferSend(u,{id}){if(!isMgr(u))err('غير مسموح');const t=db.transfers.find(x=>x.id===id);if(!t||t.status!=='open')err('الإذن مش مفتوح');
  if(u.role!=='owner'&&u.branch!==t.from)err('الإرسال من الفرع المرسل فقط');
  for(const i of t.items)if(st(t.from,i.variantId)<i.qty)err('رصيد غير كافي: '+(pOf(i.variantId)||{}).name);
  for(const i of t.items)addst(t.from,i.variantId,-i.qty);t.status='sent';t.sentAt=new Date().toISOString();t.sentBy=u.name;log(u,'إرسال تحويل','إذن '+t.no,{kind:'transfer'});return t},
 transferCancel(u,{id}){if(!isMgr(u))err('غير مسموح');const t=db.transfers.find(x=>x.id===id);if(!t||t.status!=='open')err('الإلغاء قبل الإرسال فقط');
  if(u.role!=='owner'&&u.branch!==t.from)err('غير مسموح');t.status='cancelled';log(u,'إلغاء تحويل','إذن '+t.no,{kind:'transfer'});return t},
 transferReceive(u,{id,received}){if(!isMgr(u))err('غير مسموح');const t=db.transfers.find(x=>x.id===id);
  if(!t||t.status!=='sent')err('الإذن غير متاح للاستلام');if(u.role!=='owner'&&u.branch!==t.to)err('الاستلام من الفرع المستلم فقط');
  for(const it of t.items){const r=received&&received[it.variantId]!=null?+received[it.variantId]:it.qty;it.received=Math.max(0,Math.min(isNaN(r)?it.qty:r,it.qty));addst(t.to,it.variantId,it.received);}
  t.status='received';t.receivedBy=u.name;t.receivedAt=new Date().toISOString();
  t.shortage=t.items.reduce((a,i)=>a+i.qty-i.received,0);if(!t.shortage)delete t.shortage;
  log(u,'استلام تحويل','إذن '+t.no+(t.shortage?' (عجز '+t.shortage+' قطعة)':''),{kind:t.shortage?'transfer_shortage':'transfer',amount:t.shortage||0});return t},
 transferAck(u,{id}){if(u.role!=='owner')err('للمالك فقط');const t=db.transfers.find(x=>x.id===id);if(t){t.ack=true;log(u,'اطلاع على عجز تحويل','إذن '+t.no)}},
 stocktakeSubmit(u,{branch,counts,category,label,full}){branch=branchOf(u,branch);if(!branch)err('اختار فرع');
  const s={id:uid(),no:++db.seq.st,date:new Date().toISOString(),branch,user:u.name,userId:u.id,category:category||'',label:label||'',full:!!full,status:'pending',lines:[]};
  const seen=new Set();
  for(const c of counts||[]){const cnt=+c.counted;if(isNaN(cnt)||cnt<0)continue;if(seen.has(c.variantId))continue;seen.add(c.variantId);const sys=st(branch,c.variantId);s.lines.push({variantId:c.variantId,system:sys,counted:cnt,diff:cnt-sys})}
  if(full){if(!category)err('الجرد الكامل لازم يتحدد بقسم');for(const v of db.variants){const p=db.products.find(x=>x.id===v.productId);if(p&&p.category===category&&!seen.has(v.id)&&st(branch,v.id)!==0){const sys=st(branch,v.id);s.lines.push({variantId:v.id,system:sys,counted:0,diff:-sys,uncounted:true})}}}
  if(!s.lines.length)err('مفيش أصناف اتعدت');
  db.stocktakes.push(s);log(u,'جرد مرسل للاعتماد','جرد '+s.no+(category?' قسم '+category:'')+(label?' ('+label+')':'')+(full?' — جرد كامل للقسم':' — جرد جزئي'),{kind:'stocktake',branch});return s},
 stocktakeApprove(u,{id}){if(!isMgr(u))err('اعتماد الجرد للمدير فقط');const s=db.stocktakes.find(x=>x.id===id);if(!s||s.status!=='pending')err('الجرد مش مستني اعتماد');
  if(u.role!=='owner'&&u.branch!==s.branch)err('غير مسموح');
  let adj=0;for(const l of s.lines){const now=st(s.branch,l.variantId);l.appliedDelta=l.diff;l.before=now;addst(s.branch,l.variantId,l.diff);adj+=Math.abs(l.diff)}
  s.status='approved';s.approvedBy=u.name;s.approvedAt=new Date().toISOString();log(u,'اعتماد جرد وتعديل الرصيد','جرد '+s.no+': تعديل '+adj+' قطعة (عجز '+s.lines.filter(l=>l.diff<0).reduce((a,l)=>a-l.diff,0)+' / زيادة '+s.lines.filter(l=>l.diff>0).reduce((a,l)=>a+l.diff,0)+') عدّ: '+s.user,{kind:'stock_adjust',amount:adj,branch:s.branch});return s},
 stocktakeReject(u,{id}){if(!isMgr(u))err('للمدير فقط');const s=db.stocktakes.find(x=>x.id===id);if(!s||s.status!=='pending')err('الجرد مش مستني اعتماد');
  if(u.role!=='owner'&&u.branch!==s.branch)err('غير مسموح');s.status='rejected';s.approvedBy=u.name;s.approvedAt=new Date().toISOString();log(u,'رفض جرد','جرد '+s.no,{kind:'stocktake',branch:s.branch});return s},
 // ---- parked sales ----
 parkSale(u,{branch,cart,label}){branch=branchOf(u,branch);if(!cart||!cart.length)err('الفاتورة فاضية');
  const p={id:uid(),branch,userId:u.id,user:u.name,date:new Date().toISOString(),label:label||'',cart,state:'parked'};db.parked.push(p);return p},
 resumePark(u,{id}){const p=db.parked.find(x=>x.id===id);if(!p||p.state!=='parked')err('الفاتورة المعلقة مش موجودة');if(u.role!=='owner'&&p.branch!==u.branch)err('غير مسموح');p.state='resumed';p.endedAt=new Date().toISOString();return p},
 clearPark(u,{id}){const p=db.parked.find(x=>x.id===id);if(!p||p.state!=='parked')err('الفاتورة المعلقة مش موجودة');if(u.role!=='owner'&&p.branch!==u.branch)err('غير مسموح');
  p.state='cleared';p.endedAt=new Date().toISOString();const amt=p.cart.reduce((a,x)=>a+x.price*x.qty,0);log(u,'مسح فاتورة معلقة',(p.label||'معلقة')+' ('+p.cart.length+' سطر) بقيمة '+amt+' — صاحبها '+p.user,{kind:'parked_cleared',amount:amt,branch:p.branch,subject:p.user,subjectId:p.userId});return p},
 syncSales(u,{sales}){if(!sales||!sales.length)err('مفيش فواتير');if(sales.length>500)err('عدد الفواتير كبير');
  const out=[];for(const s of sales){try{const dup=s.cuid&&db.sales.find(x=>x.cuid===s.cuid);
    if(dup){out.push({cuid:s.cuid,ok:1,no:dup.no,dup:1});continue}
    const r=ops.sale(u,{branch:s.branch,items:s.items,discount:s.discount,pay:s.pay,paid:s.paid,note:s.note,date:s.date,cuid:s.cuid,cno:s.cno,off:1});
    out.push({cuid:s.cuid,ok:1,no:r.no})}catch(e){out.push({cuid:s.cuid,ok:0,error:e.user?e.message:'خطأ في السيستم'})}}
  const okN=out.filter(x=>x.ok&&!x.dup).length;if(okN)log(u,'مزامنة فواتير أوفلاين',okN+' فاتورة من جهاز '+(sales[0].cno||'').split('-')[0]);return {results:out}},
 correctionResolve(u,{id,note}){if(!isMgr(u))err('للمدير فقط');const c=db.corrections.find(x=>x.id===id);if(!c||c.status!=='open')err('غير موجود');if(u.role!=='owner'&&u.branch!==c.branch)err('غير مسموح');
  c.status='resolved';c.resolvedBy=u.name;c.resolvedAt=new Date().toISOString();c.note=note||'';log(u,'تصحيح مخزون تم','بيع بدون رصيد فاتورة '+c.saleNo,{kind:'stock_adjust',branch:c.branch})},
 saveUser(u,{user}){if(u.role!=='owner')err('للمالك فقط');let x=db.users.find(y=>y.id===user.id);
  if(!x){if(db.users.some(y=>y.username===user.username))err('اسم المستخدم موجود');x={id:uid()};db.users.push(x)}
  Object.assign(x,{name:user.name,username:user.username,role:user.role,branch:user.role==='owner'?null:user.branch});if(user.pin)x.pin=hash(user.pin);log(u,'حفظ مستخدم',x.name)},
 deleteUser(u,{id}){if(u.role!=='owner')err('للمالك فقط');if(id===u.id)err('مينفعش تحذف نفسك');db.users=db.users.filter(x=>x.id!==id)},
 saveBranch(u,{branch}){if(u.role!=='owner')err('للمالك فقط');let b=db.branches.find(x=>x.id===branch.id);if(!b){b={id:uid()};db.branches.push(b)}b.name=branch.name},
 saveSettings(u,{settings}){if(u.role!=='owner')err('للمالك فقط');Object.assign(db.settings,settings)},
 changePin(u,{pin}){if(!pin||pin.length<4)err('الرقم السري 4 أرقام على الأقل');u.pin=hash(pin);log(u,'تغيير الرقم السري','')}
};
function expireParked(){const today=dkey(new Date());db.parked.forEach(p=>{if(p.state==='parked'&&dkey(p.date)!==today){p.state='expired';p.endedAt=new Date().toISOString()}})}
function view(u){expireParked();
  const own=u.role==='owner',mine=b=>own||b===u.branch;
  const sh=openShift(u);
  return {me:{id:u.id,name:u.name,role:u.role,branch:u.branch},branches:db.branches,settings:db.settings,
   myShift:sh?{id:sh.id,openedAt:sh.openedAt,float:sh.float}:null,
   products:isMgr(u)?db.products:db.products.map(p=>({...p,cost:undefined})),variants:db.variants,
   stock:own?db.stock:Object.fromEntries(Object.entries(db.stock).filter(([k])=>k.startsWith(u.branch+'|'))),
   damaged:isMgr(u)?(own?db.damaged:Object.fromEntries(Object.entries(db.damaged).filter(([k])=>k.startsWith(u.branch+'|')))):{},
   sales:db.sales.filter(s=>mine(s.branch)&&(u.role!=='cashier'||new Date(s.date)>Date.now()-864e5*3)).slice(-5000).map(s=>u.role==='cashier'?{...s,items:s.items.map(i=>({...i,cost:undefined}))}:s),
   shifts:db.shifts.filter(s=>(isMgr(u)?mine(s.branch):s.userId===u.id)).slice(-200).map(s=>s.closedAt?s:{id:s.id,branch:s.branch,userId:s.userId,user:s.user,openedAt:s.openedAt,float:s.float,closedAt:null}),
   parked:db.parked.filter(p=>p.state==='parked'&&mine(p.branch)),corrections:isMgr(u)?db.corrections.filter(c=>c.status==='open'&&mine(c.branch)):[],
   transfers:db.transfers.filter(t=>mine(t.from)||mine(t.to)),receipts:isMgr(u)?db.receipts.filter(r=>mine(r.branch)):[],stocktakes:db.stocktakes.filter(r=>isMgr(u)?mine(r.branch):r.userId===u.id).slice(-60),
   lic:LIC.status(),audit:own?db.audit.slice(0,300):[],users:own?db.users.map(x=>({id:x.id,name:x.name,username:x.username,role:x.role,branch:x.branch})):[]};
}
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
const fails={};
http.createServer((req,res)=>{
  const send=(c,o)=>{res.writeHead(c,{'content-type':'application/json;charset=utf-8'});res.end(JSON.stringify(o))};
  if(req.url.startsWith('/img/')){if(!LIC.ok()){res.writeHead(402);return res.end()}const pid=req.url.slice(5).split('?')[0];const d=db.images[pid];const m=d&&/^data:(image\/[a-z]+);base64,(.*)$/.exec(d);if(!m){res.writeHead(404);return res.end()}res.writeHead(200,{'content-type':m[1],'cache-control':'public,max-age=31536000,immutable'});return res.end(Buffer.from(m[2],'base64'))}
  if(!req.url.startsWith('/api/')){let f=req.url.split('?')[0];if(f==='/')f='/index.html';const PUBD=fs.existsSync(path.join(__dirname,'public'))?path.join(__dirname,'public'):__dirname;if(PUBD===__dirname&&!['/index.html','/app.css','/app.js','/sw.js'].includes(f)){res.writeHead(404);return res.end()}
    const p=path.join(PUBD,path.normalize(f));
    if(!p.startsWith(PUBD)||!fs.existsSync(p)){res.writeHead(404);return res.end()}
    res.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream','cache-control':'no-cache'});return fs.createReadStream(p).pipe(res)}
  let body='';req.on('data',d=>{body+=d;if(body.length>5e6)req.destroy()});req.on('end',()=>{
    try{const j=body?JSON.parse(body):{};
      if(req.url==='/api/license')return send(200,LIC.status());
      if(req.url==='/api/activate'){const ip=req.socket.remoteAddress;if((fails['a'+ip]||0)>=8)return send(429,{error:'محاولات كتير، استنى شوية'});const r=LIC.activate(j.code);if(!r.ok){fails['a'+ip]=(fails['a'+ip]||0)+1;setTimeout(()=>fails['a'+ip]=0,6e5);return send(400,{error:r.error})}return send(200,r.status)}
      if(!LIC.ok())return send(402,{error:'النظام مقفول. محتاج كود تفعيل',locked:true,lic:LIC.status()});
      if(req.url==='/api/login'){const ip=req.socket.remoteAddress;if((fails[ip]||0)>=10)return send(429,{error:'محاولات كتير، استنى شوية'});
        const u=db.users.find(x=>x.username===j.username&&x.pin===hash(j.pin));
        if(!u){fails[ip]=(fails[ip]||0)+1;setTimeout(()=>fails[ip]=0,6e5);return send(401,{error:'بيانات الدخول غلط'})}
        const t=crypto.randomBytes(16).toString('hex');sessions[t]=u.id;dirty=true;return send(200,{token:t})}
      const u=db.users.find(x=>x.id===sessions[(req.headers.authorization||'').replace('Bearer ','')]);
      if(!u)return send(401,{error:'سجل دخول من جديد'});
      if(req.url==='/api/live'){if(u.role!=='owner')return send(403,{error:'للمالك فقط'});const td=dkey(new Date());
        const sm=a=>a.filter(s=>!s.ref).reduce((o,s)=>{o.total+=s.total;o.n++;o.units+=s.items.reduce((x,i)=>x+(i.qty>0?i.qty:0),0);return o},{total:0,n:0,units:0});
        const today=db.sales.filter(s=>dkey(s.date)===td);const t=sm(today);const net=today.reduce((a,s)=>a+s.total,0);
        return send(200,{now:new Date().toISOString(),today:{total:t.total,net,n:t.n,units:t.units,atv:t.n?t.total/t.n:0,upt:t.n?t.units/t.n:0},
          byBranch:db.branches.map(b=>{const x=sm(today.filter(s=>s.branch===b.id));return{id:b.id,name:b.name,total:x.total,n:x.n}}),
          latest:db.sales.slice(-25).reverse().map(s=>({no:s.no,date:s.date,branch:s.branch,user:s.user,total:s.total,pay:s.pay,units:s.items.reduce((x,i)=>x+i.qty,0),ref:s.ref||null}))})}
      if(req.url==='/api/data')return send(200,view(u));
      if(req.url==='/api/op'){const f=ops[j.op];if(!f)return send(400,{error:'عملية غير معروفة'});const r=f(u,j.data||{});dirty=true;return send(200,{result:r,data:view(u)})}
      send(404,{error:'not found'});
    }catch(e){send(e.user?400:500,{error:e.user?e.message:'خطأ في السيستم',need:e.need});if(!e.user)console.error(e)}});
}).listen(PORT,()=>console.log('http://localhost:'+PORT));
