/* LabMart app logic. Planted bugs are marked BUG n and only run when Bug hunt is on. */
(()=>{
/* ---------- helpers ---------- */
const KEY='labmart-data-v1',PKEY='labmart-progress';
const load=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v||f()}catch(e){return f()}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(PKEY,JSON.stringify(P))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const DAY=86400000,MIN=60000;
// Money is kept in cents, like real shops do, so sums never drift
const money=c=>(c<0?'−':'')+'$'+(Math.abs(c)/100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const fmtDate=t=>new Date(t).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
const fmtDT=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const uid=p=>p+Math.random().toString(36).slice(2,8);
const ICON={shop:'<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>',cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.2a2 2 0 002 1.6h7.6a2 2 0 002-1.6L21 7H6"/>',orders:'<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',account:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',heart:'<path d="M12 21s-8-5.3-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.7-8 11-8 11z"/>'};
const svg=(k,c='')=>`<svg viewBox="0 0 24 24" class="${c}" aria-hidden="true">${ICON[k]}</svg>`;
const CATICON={Clothing:'<path d="M8 3l-5 3 2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 01-8 0z"/>',Shoes:'<path d="M3 16V8h5l2 3 6 2c3 1 5 2 5 4v1H3z"/><path d="M3 18h18"/>',Home:'<path d="M5 8h11v7a5 5 0 01-5 5h-1a5 5 0 01-5-5z"/><path d="M16 10h2a2 2 0 010 4h-2"/><path d="M8 3v2M11 3v2M14 3v2"/>',Electronics:'<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',Outdoors:'<path d="M3 20l6-11 4 7 3-4 5 8z"/><circle cx="17" cy="6" r="2"/>'};

/* ---------- catalog ---------- */
// [id, name, category, price, was, rating, reviews, stock (number, or per size), colour, added days ago, description]
const CL={S:0,M:0,L:0,XL:0};
const RAW=[
 ['p1','Linen shirt','Clothing',4800,0,4.5,38,{S:3,M:0,L:5,XL:2},'#B59E7E',40,'Breathable washed linen with a relaxed fit.'],
 ['p2','Everyday tee','Clothing',1800,2400,4.2,112,{S:10,M:12,L:8,XL:0},'#5B7DB1',90,'Soft organic cotton. The one you wear every day.'],
 ['p3','Rain jacket','Clothing',12900,0,4.7,54,{S:2,M:4,L:1,XL:3},'#D19A1E',12,'Waterproof shell with taped seams and a packable hood.'],
 ['p4','Hoodie','Clothing',5600,0,4.4,77,{S:6,M:6,L:6,XL:6},'#6F8562',60,'Heavyweight brushed fleece hoodie.'],
 ['p5','Denim jacket','Clothing',8900,0,4.1,21,{S:0,M:2,L:0,XL:1},'#3E5A80',150,'Classic trucker jacket in rigid denim.'],
 ['p6','Trail runner','Shoes',11900,0,4.6,140,{8:4,9:0,10:6,11:2},'#C9503A',8,'Grippy trail shoe with a rock plate.'],
 ['p7','Canvas sneaker','Shoes',5900,6900,4.3,63,{8:5,9:5,10:5,11:5},'#7F93A8',200,'Low-top canvas sneaker with a gum sole.'],
 ['p8','Leather boot','Shoes',18900,0,4.8,29,{8:0,9:0,10:0,11:0},'#7B4B2A',30,'Goodyear-welted boot that lasts for years.'],
 ['p9','Ceramic mug','Home',1400,0,4.6,210,40,'#C97C62',300,'Stoneware mug, 350 ml. Dishwasher safe.'],
 ['p10','Pour-over kettle','Home',6400,0,4.5,48,12,'#4A4A4A',45,'Gooseneck kettle for a precise pour.'],
 ['p11','Desk lamp','Home',7900,0,4.2,35,9,'#C9A227',20,'Dimmable LED lamp with a warm light mode.'],
 ['p12','Linen throw','Home',7200,0,4.7,19,6,'#A6927E',70,'Stonewashed linen throw, 130 × 170 cm.'],
 ['p13','Scented candle','Home',1900,2400,4.4,88,25,'#B07AA1',110,'Soy candle, cedar and fig. 40 hours.'],
 ['p14','Plant pot','Home',2800,0,4.0,15,0,'#5E8C5B',5,'Glazed pot with a drainage tray.'],
 ['p15','Wireless earbuds','Electronics',9900,0,4.3,301,3,'#2E3440',15,'Noise-cancelling earbuds with 24 h battery.'],
 ['p16','Phone stand','Electronics',1900,0,4.1,44,50,'#8592A0',120,'Aluminium stand with adjustable angle.'],
 ['p17','USB-C charger','Electronics',2900,0,4.5,160,30,'#5E81AC',80,'65 W charger for laptop and phone.'],
 ['p18','Bluetooth speaker','Electronics',7900,9900,4.6,97,7,'#B5505A',25,'Waterproof speaker with deep bass.'],
 ['p19','Mechanical keyboard','Electronics',10900,0,4.7,66,4,'#4C566A',3,'Hot-swappable keyboard with quiet switches.'],
 ['p20','Water bottle','Outdoors',3200,0,4.8,420,60,'#0E8F7E',250,'Insulated steel bottle, 750 ml.'],
 ['p21','Yoga mat','Outdoors',4500,0,4.4,51,11,'#7F6CB5',55,'Non-slip natural rubber mat.'],
 ['p22','Daypack','Outdoors',8500,0,4.6,72,8,'#3B6E5A',18,'22 L daypack with a laptop sleeve.'],
 ['p23','Camping mug','Outdoors',2200,0,4.2,30,18,'#8AA370',95,'Enamel mug that goes on the fire.'],
 ['p24','Sun hat','Outdoors',2600,3200,3.9,12,5,'#C4925F',35,'Wide-brim hat with UPF 50.']
];
const CATS=['Clothing','Shoes','Home','Electronics','Outdoors'];
const PROD={};RAW.forEach(([id,name,cat,price,was,rating,count,stock,color,age,desc])=>PROD[id]={id,name,cat,price,was,rating,count,stock,color,age,desc,sized:typeof stock==='object'});
const PER_PAGE=8,MAX_QTY=10;
const inv=id=>D.inv[id];                       // live stock and price (the lab can change them)
const priceOf=id=>inv(id).price;
const stockOf=(id,size)=>{const s=inv(id).stock;return typeof s==='object'?(size?s[size]||0:Object.values(s).reduce((a,b)=>a+b,0)):s};
const pimg=(p,badge)=>`<div class="pimg" style="background:${p.color}">${badge||''}<svg viewBox="0 0 24 24">${CATICON[p.cat]}</svg></div>`;
const stars=r=>'★★★★★'.slice(0,Math.round(r))+'☆☆☆☆☆'.slice(0,5-Math.round(r));

/* ---------- rules ---------- */
const TAX=0.0825,FREE_OVER=7500,STD=599,EXP=1499,EXP_PLUS=999;
const COUPONS={SAVE10:{pct:10,min:5000,label:'10% off orders of $50 or more'},FREESHIP:{ship:true,label:'Free standard shipping'},WELCOME15:{pct:15,first:true,label:'15% off your first order'},SPRING5:{pct:5,expired:'Mar 31',label:'5% off (expired)'}};

/* ---------- seed ---------- */
const seedInv=()=>{const o={};RAW.forEach(r=>o[r[0]]={price:r[3],stock:typeof r[7]==='object'?{...r[7]}:r[7]});return o};
const stages=t=>({placed:t,packed:t+1*MIN,shipped:t+3*MIN,out:t+6*MIN,delivered:t+10*MIN});
const mkOrder=(no,t,lines,ship,opts)=>{const o=Object.assign({no,at:t,lines,ship,coupon:null,addr:null,card:'Visa •• 4242',times:stages(t)},opts||{});Object.assign(o,totals(o.lines,o.coupon,ship,o.plus));return o};
const seed=()=>{const now=Date.now();
 const avaAddr={id:'ad1',name:'Ava Brooks',line1:'18 Harbor Street',city:'Portland',state:'OR',zip:'97201',phone:'5035550142',def:true};
 const D0={user:null,cart:[],seq:104830,inv:seedInv(),reviews:{
   p9:[{by:'Ava B.',r:5,title:'My daily mug',body:'Holds heat well and feels good in the hand. Bought two.',t:now-9*DAY},{by:'Sam K.',r:4,title:'Nice glaze',body:'Lovely colour, slightly smaller than I expected.',t:now-40*DAY}],
   p15:[{by:'Jo L.',r:4,title:'Great sound',body:'Noise cancelling is strong. The case is a bit bulky.',t:now-6*DAY},{by:'Ren T.',r:3,title:'Fit is tricky',body:'Sound is good but they fall out when I run.',t:now-21*DAY}],
   p6:[{by:'Ben O.',r:5,title:'Grip for days',body:'Wore them on wet rocks all weekend. No slips.',t:now-30*DAY}]},
  users:{
   ava:{name:'Ava Brooks',email:'ava@mart.test',pw:'Mart@123',plus:false,addresses:[avaAddr],cards:[{id:'cd1',label:'Visa •• 4242',exp:'08/29'}],wishlist:['p11','p22'],saved:[],
    cart:[{pid:'p9',size:null,qty:2,price:1400},{pid:'p15',size:null,qty:1,price:9900}],
    orders:[]},
   ben:{name:'Ben Ortiz',email:'ben@mart.test',pw:'Mart@123',plus:true,addresses:[{id:'ad2',name:'Ben Ortiz',line1:'402 Pine Avenue',city:'Austin',state:'TX',zip:'78701',phone:'5125550188',def:true}],cards:[{id:'cd2',label:'Mastercard •• 4444',exp:'02/28'}],wishlist:[],saved:[],cart:[],orders:[]},
   cara:{name:'Cara Diaz',email:'cara@mart.test',pw:'Mart@123',plus:false,addresses:[],cards:[],wishlist:[],saved:[],cart:[],orders:[]}}};
 D0.users.ava.orders=[
  mkOrder('LM-104812',now-12*DAY,[{pid:'p9',size:null,qty:2,price:1400},{pid:'p12',size:null,qty:1,price:7200}],'standard',{addr:avaAddr}),
  mkOrder('LM-104826',now-2*DAY,[{pid:'p20',size:null,qty:1,price:3200}],'express',{addr:avaAddr,times:{placed:now-2*DAY,packed:now-2*DAY+3600000,shipped:now-DAY,out:now+5*MIN,delivered:now+10*MIN}})];
 D0.users.ben.orders=[mkOrder('LM-104790',now-45*DAY,[{pid:'p6',size:'10',qty:1,price:11900}],'standard',{plus:true,addr:D0.users.ben.addresses[0],card:'Mastercard •• 4444'})];
 return D0};
let D,P=load(PKEY,()=>({bug:false,scen:{},found:{},guide:true,tab:'screen',net:'normal'}));
const B=()=>P.bug;

/* ---------- cart maths ---------- */
// subtotal → discount → shipping → tax on (subtotal − discount) → total
function totals(lines,code,ship,plus){
 const sub=lines.reduce((s,l)=>s+l.price*l.qty,0),c=code&&COUPONS[code];
 const disc=c&&c.pct?Math.round(sub*c.pct/100):0;
 const goods=sub-disc;
 let shipping=0;if(lines.length){if(ship==='express')shipping=plus?EXP_PLUS:EXP;else shipping=(plus||goods>=FREE_OVER||(c&&c.ship))?0:STD}
 const tax=Math.round((B()?sub:goods)*TAX); // BUG 3: tax is worked out before the discount
 return {sub,disc,shipping,tax,total:goods+shipping+tax}}

/* ---------- delivery dates ---------- */
// Dispatch: the same day if ordered before 2 pm on a weekday, otherwise the next weekday.
// Arrival: 5 business days after dispatch (standard) or 2 (express). Weekends don't count.
const weekend=d=>d.getDay()===0||d.getDay()===6;
function dispatchDay(t){const d=new Date(t);if(weekend(d)||d.getHours()>=14){do{d.setDate(d.getDate()+1)}while(weekend(d))}d.setHours(12,0,0,0);return d}
function eta(t,method){const d=dispatchDay(t),n=method==='express'?2:5,countWeekends=B()&&method==='express';let k=0; // BUG 5: express counts weekends
 while(k<n){d.setDate(d.getDate()+1);if(countWeekends||!weekend(d))k++}return d.getTime()}

/* ---------- state ---------- */
D=load(KEY,seed);
const U=()=>D.user?D.users[D.user]:null;
const cart=()=>U()?U().cart:D.cart;
const cartCount=()=>cart().reduce((s,l)=>s+l.qty,0);
let coupon=null,lastRemoved=null,ck={step:1,addr:null,ship:'standard',card:null,newCard:null,placing:false},shopQ={q:'',cat:'',sort:'featured',sale:false,stock:false,page:1},priceNotes=[];

/* ---------- fake network ---------- */
const NET={normal:400,slow:2500,fail:600};
function call(btn,errEl,fn,onFail){
 const b=typeof btn==='string'?$(btn):btn;if(b){b.disabled=true;b.setAttribute('aria-busy','true');b.dataset.label=b.textContent;b.textContent='Working…'}
 if(errEl)show(errEl,'');
 setTimeout(()=>{
  if(b&&document.body.contains(b)){b.disabled=false;b.removeAttribute('aria-busy');b.textContent=b.dataset.label}
  if(P.net==='fail'){const m='Something went wrong (500). Please try again.';if(errEl)show(errEl,m);else toast(m);if(onFail)onFail();return}
  fn();save();
 },NET[P.net]);
}

/* ---------- routing: #shop?q=…&cat=…&sort=…&page=…, #product/p9, #cart, #checkout, #orders, #orders/LM-104812, #account, #login?next=… ---------- */
const NAV=[['shop','Shop'],['cart','Cart'],['orders','Orders'],['account','Account']];
const NEEDS_LOGIN=['checkout','orders','account'];
let route='shop',arg='',query={},lastRoute='';
const go=h=>{location.hash=h};
function resolve(){
 const h=(location.hash||'#shop').slice(1),[path,qs]=h.split('?');[route,arg]=path.split('/');arg=arg||'';
 query=Object.fromEntries(new URLSearchParams(qs||''));
 if(!['shop','product','cart','checkout','orders','account','login'].includes(route))route='shop';
 if(route==='product'&&!PROD[arg])route='shop';
 if(NEEDS_LOGIN.includes(route)&&!U()){return go('login?next='+encodeURIComponent(path))}
 if(route==='login'&&U())return go('shop');
 if(route==='shop')shopQ={q:query.q||'',cat:CATS.includes(query.cat)?query.cat:'',sort:query.sort||'featured',sale:query.sale==='1',stock:query.stock==='1',page:Math.max(1,parseInt(query.page)||1)};
 if(route==='checkout'&&!cart().length)return go('cart');
 if(path!==lastRoute){pSize=null;pQty=1;pRate=0;if(route!=='cart'&&route!=='checkout')priceNotes=[];lastRoute=path}
 if(route==='cart'||route==='checkout'){const changed=checkPrices();if(route==='checkout'){if(changed)return go('cart');priceNotes=[]}} // prices changed: show the cart first
 render();scrollTo(0,0);
}
const shopHash=o=>{const q=Object.assign({},shopQ,o),p=new URLSearchParams();if(q.q)p.set('q',q.q);if(q.cat)p.set('cat',q.cat);if(q.sort!=='featured')p.set('sort',q.sort);if(q.sale)p.set('sale','1');if(q.stock)p.set('stock','1');if(q.page>1)p.set('page',q.page);const s=p.toString();return 'shop'+(s?'?'+s:'')};

/* ---------- views ---------- */
const V={};
V.login=()=>`<div class="auth gut"><div class="logo"><i></i><span>LabMart<small>Good things, shipped fast</small></span></div>
 <div class="card"><h1 class="h1">Sign in</h1><p class="sub">${query.next==='checkout'?'Sign in to check out. Your cart comes with you.':'Track orders, save addresses and check out faster.'}</p>
 <form id="loginForm" class="stack" novalidate>
  <div><label class="l" for="lEmail">Email</label><input class="inp" id="lEmail" type="email" data-testid="login-email" autocomplete="username" autocapitalize="none"></div>
  <div><label class="l" for="lPw">Password</label><input class="inp" id="lPw" type="password" data-testid="login-password" autocomplete="current-password"></div>
  <div class="alert e" id="lErr" role="alert" data-testid="login-error" hidden></div>
  <button class="btn pri wide" id="lGo" data-testid="login-submit">Sign in</button></form></div>
 <div class="labfill" aria-label="Lab: fill a test account">Lab: fill
  <button type="button" data-fill="ava" data-testid="fill-ava">Ava · regular</button>
  <button type="button" data-fill="ben" data-testid="fill-ben">Ben · Plus</button>
  <button type="button" data-fill="cara" data-testid="fill-cara">Cara · new</button></div>
 <p class="hint" style="text-align:center;margin-top:10px">All test passwords are <code>Mart@123</code>. <a href="#shop" data-testid="login-continue-shopping">Continue shopping</a></p></div>`;

/* Shop */
function shopList(){const q=shopQ.q.trim().toLowerCase();
 let list=Object.values(PROD).filter(p=>(!shopQ.cat||p.cat===shopQ.cat)&&(!q||p.name.toLowerCase().includes(q)||p.cat.toLowerCase().includes(q))&&(!shopQ.sale||p.was)&&(!shopQ.stock||stockOf(p.id)>0));
 const by={featured:null,'price-asc':(a,b)=>priceOf(a.id)-priceOf(b.id),'price-desc':(a,b)=>priceOf(b.id)-priceOf(a.id),rating:(a,b)=>ratingOf(b)-ratingOf(a)||countOf(b)-countOf(a),newest:(a,b)=>a.age-b.age}[shopQ.sort];
 if(B()&&shopQ.sort.startsWith('price')){const k=p=>money(priceOf(p.id));list.sort((a,b)=>shopQ.sort==='price-asc'?k(a).localeCompare(k(b)):k(b).localeCompare(k(a)))} // BUG 4: prices sorted as text, so $109 comes before $14
 else if(by)list.sort(by);
 return list}
const card=p=>{const st=stockOf(p.id),pr=priceOf(p.id);return `<a class="pc" href="#product/${p.id}" data-testid="product-card" data-id="${p.id}" data-price="${pr}">${pimg(p,st===0?'<span class="badge">Sold out</span>':p.was?`<span class="badge sale">−${Math.round((1-pr/p.was)*100)}%</span>`:'')}
 <div class="info"><span class="cat">${p.cat}</span><span class="nm" data-testid="product-name">${esc(p.name)}</span><span class="stars">${stars(ratingOf(p))}<small>${ratingOf(p).toFixed(1)} (${countOf(p)})</small></span><span class="price"><span class="now${p.was?' sale':''}" data-testid="product-price">${money(pr)}</span>${p.was?`<s>${money(p.was)}</s>`:''}</span></div></a>`};
V.shop=()=>{const list=shopList(),pages=Math.max(1,Math.ceil(list.length/PER_PAGE)),pg=Math.min(shopQ.page,pages),from=(pg-1)*PER_PAGE,show=list.slice(from,from+PER_PAGE);
 return `<div class="shop"><aside class="filters" aria-label="Filters">
  <div class="wide2"><h3>Category</h3><div class="cats">${[['','All products'],...CATS.map(c=>[c,c])].map(([k,l])=>`<button data-cat="${k}" data-testid="cat-${k||'all'}" aria-pressed="${shopQ.cat===k}">${l}<span>${k?Object.values(PROD).filter(p=>p.cat===k).length:RAW.length}</span></button>`).join('')}</div></div>
  <div><h3>Show</h3><div class="showf"><label class="chk"><input type="checkbox" id="fSale" data-testid="filter-sale" ${shopQ.sale?'checked':''}>On sale</label><label class="chk"><input type="checkbox" id="fStock" data-testid="filter-in-stock" ${shopQ.stock?'checked':''}>In stock only</label></div></div>
 </aside>
 <section><div class="shopbar"><form id="searchForm" class="grow" role="search"><input class="inp" type="search" id="q" data-testid="search" placeholder="Search products" value="${esc(shopQ.q)}" aria-label="Search products"></form>
  <select class="inp" id="sort" data-testid="sort" aria-label="Sort by" style="width:auto">${[['featured','Featured'],['price-asc','Price: low to high'],['price-desc','Price: high to low'],['rating','Top rated'],['newest','Newest']].map(([k,l])=>`<option value="${k}" ${shopQ.sort===k?'selected':''}>${l}</option>`).join('')}</select></div>
  <p class="count" data-testid="result-count">${list.length?`Showing ${from+1}–${from+show.length} of ${list.length} products`:'No products found'}${shopQ.q?` for “${esc(shopQ.q)}”`:''}</p>
  ${show.length?`<div class="grid mt" data-testid="product-grid">${show.map(card).join('')}</div>`:`<div class="card mt empty" data-testid="no-results">No products match. <button class="btn link" id="clearF" data-testid="clear-filters">Clear filters</button></div>`}
  ${pages>1?`<nav class="pager" aria-label="Pages"><button data-page="${pg-1}" data-testid="page-prev" ${pg===1?'disabled':''} aria-label="Previous page">‹</button>${Array.from({length:pages},(_,i)=>`<button data-page="${i+1}" data-testid="page-${i+1}" ${pg===i+1?'aria-current="page"':''}>${i+1}</button>`).join('')}<button data-page="${pg+1}" data-testid="page-next" ${pg===pages?'disabled':''} aria-label="Next page">›</button></nav>`:''}
 </section></div>`};

/* Product */
let pSize=null,pQty=1,pRate=0;
const reviews=id=>D.reviews[id]||[];
// Shoppers' new reviews (they carry a uid) count toward the average; seeded ones are already in it
const mine=id=>reviews(id).filter(x=>x.uid);
const countOf=p=>p.count+mine(p.id).length;
const ratingOf=p=>{const m=mine(p.id);return m.length?Math.round((p.rating*p.count+m.reduce((t,x)=>t+x.r,0))/countOf(p)*10)/10:p.rating};
const canReview=id=>{const u=U();return !!u&&u.orders.some(o=>status(o)==='delivered'&&o.lines.some(l=>l.pid===id))};
V.product=()=>{const p=PROD[arg],pr=priceOf(p.id),u=U(),st=p.sized?(pSize?stockOf(p.id,pSize):stockOf(p.id)):stockOf(p.id),max=Math.min(st,MAX_QTY),wish=u&&u.wishlist.includes(p.id);
 const stMsg=stockOf(p.id)===0?['out','Sold out']:p.sized&&!pSize?['ok','Choose a size to see stock']:st===0?['out','Sold out in this size']:st<=5?['low',`Only ${st} left`]:['ok','In stock'];
 const revs=reviews(p.id),already=u&&revs.some(r=>r.uid===D.user);
 return `<p class="crumbs"><a href="#shop">Shop</a> › <a href="#${shopHash({cat:p.cat,page:1,q:''})}">${p.cat}</a> › ${esc(p.name)}</p>
 <div class="pd"><div>${pimg(p,p.was?`<span class="badge sale">Sale</span>`:'')}</div>
 <div><span class="tag">${p.cat}</span><h1 data-testid="pd-name">${esc(p.name)}</h1><span class="stars">${stars(ratingOf(p))}<small data-testid="pd-rating">${ratingOf(p).toFixed(1)} · ${countOf(p)} reviews</small></span>
  <div class="price"><span class="now${p.was?' sale':''}" data-testid="pd-price">${money(pr)}</span>${p.was?`<s data-testid="pd-was">${money(p.was)}</s>`:''}</div>
  <p style="margin:6px 0 16px">${esc(p.desc)}</p>
  <div class="stack">
  ${p.sized?`<div><span class="l">Size</span><div class="sizes" role="group" aria-label="Size">${Object.keys(inv(p.id).stock).map(s=>`<button data-size="${s}" data-testid="size-${s}" aria-pressed="${pSize===s}" ${stockOf(p.id,s)===0?'disabled title="Sold out"':''}>${s}</button>`).join('')}</div></div>`:''}
  <p class="stock ${stMsg[0]}" data-testid="pd-stock">${stMsg[1]}</p>
  <div class="row"><div class="qty" role="group" aria-label="Quantity"><button id="qm" data-testid="qty-minus" aria-label="Fewer" ${pQty<=1?'disabled':''}>−</button><input id="qv" data-testid="qty" value="${pQty}" inputmode="numeric" aria-label="Quantity"><button id="qp" data-testid="qty-plus" aria-label="More" ${!B()&&pQty>=Math.max(1,max)?'disabled':''}>+</button></div>
   <button class="btn pri" id="addCart" data-testid="add-to-cart" ${stockOf(p.id)===0?'disabled':''} style="flex:1">Add to cart · ${money(pr*pQty)}</button>
   <button class="heart" id="wish" data-testid="wishlist-toggle" aria-pressed="${!!wish}" aria-label="${wish?'Remove from':'Save to'} wishlist">${svg('heart','ic')}</button></div>
  <div class="alert e" id="pErr" role="alert" data-testid="pd-error" hidden></div>
  <p class="hint" style="margin:0">Free standard shipping over ${money(FREE_OVER)}. Max ${MAX_QTY} of each item per order.</p></div></div></div>
 <div class="g2 mt" style="margin-top:28px"><div class="card"><div class="between" style="margin-bottom:8px"><h2 style="margin:0">Reviews</h2><select class="inp" id="revSort" data-testid="review-sort" aria-label="Sort reviews" style="width:auto;height:38px;font-size:14px"><option value="new">Newest</option><option value="high">Highest rated</option><option value="low">Lowest rated</option></select></div>
  <div id="revList" data-testid="review-list">${revHtml(revs,'new')}</div></div>
  <div class="card"><h2>Write a review</h2>${!u?'<p class="hint" data-testid="review-signin">Sign in to write a review.</p>':already?'<p class="hint" data-testid="review-done">Thanks, you have reviewed this product.</p>':!canReview(p.id)?'<p class="hint" data-testid="review-not-eligible">Only customers who received this product can review it.</p>':`<form id="revForm" class="stack" novalidate>
   <div><span class="l">Rating</span><div class="rate" role="group" aria-label="Rating">${[1,2,3,4,5].map(n=>`<button type="button" data-rate="${n}" data-testid="rate-${n}" aria-pressed="${pRate>=n}" aria-label="${n} star${n>1?'s':''}">★</button>`).join('')}</div></div>
   <div><label class="l" for="rTitle">Title</label><input class="inp" id="rTitle" data-testid="review-title" maxlength="60"></div>
   <div><label class="l" for="rBody">Review</label><textarea class="inp" id="rBody" data-testid="review-body" maxlength="500"></textarea><p class="hint" id="rCount" data-testid="review-count">0 / 500 · at least 20</p></div>
   <div class="alert e" id="rErr" role="alert" data-testid="review-error" hidden></div><div><button class="btn pri" id="rGo" data-testid="review-submit">Post review</button></div></form>`}</div></div>`};
function revHtml(revs,sort){const l=revs.slice().sort(sort==='high'?(a,b)=>b.r-a.r||b.t-a.t:sort==='low'?(a,b)=>a.r-b.r||b.t-a.t:(a,b)=>b.t-a.t);
 return l.length?l.map(r=>`<div class="rev" data-testid="review" data-rating="${r.r}"><span class="stars">${stars(r.r)}</span><b>${esc(r.title)}</b><small>${esc(r.by)} · ${fmtDate(r.t)}</small><p>${esc(r.body)}</p></div>`).join(''):'<p class="empty" data-testid="review-empty">No written reviews yet.</p>'}

/* Cart */
function cartIssues(){const out=[];cart().forEach(l=>{const st=stockOf(l.pid,l.size);if(st===0)out.push({l,msg:'Sold out. Remove it to check out.'});else if(l.qty>st&&!B())out.push({l,msg:`Only ${st} left. Lower the quantity to check out.`})});return out}
function couponProblem(code){const u=U(),c=COUPONS[code],t=totals(cart(),null,'standard',u&&u.plus);
 if(!c)return 'This code isn\'t valid.';if(c.expired)return `This code expired on ${c.expired}.`;
 if(c.first&&!u)return 'Sign in to use this code.';if(c.first&&u.orders.length)return 'This code is for your first order only.';
 if(c.min&&t.sub<c.min&&!B())return `Spend ${money(c.min)} or more to use this code. Add ${money(c.min-t.sub)}.`; // BUG 2: the minimum spend isn't checked
 return ''}
V.cart=()=>{const u=U(),lines=cart(),t=totals(lines,coupon,'standard',u&&u.plus),issues=cartIssues(),goods=t.sub-t.disc;
 return `<h1 class="h1">Cart</h1><p class="sub">${lines.length?`${cartCount()} item${cartCount()>1?'s':''}`:'Your cart is empty.'}${u?'':' · You\'re shopping as a guest. Sign in at checkout and this cart comes with you.'}</p>
 ${priceNotes.map(n=>`<p class="alert w" data-testid="price-change">${esc(n)}</p>`).join('')}
 ${lines.length?`<div class="cartg"><div class="card"><div data-testid="cart-lines">${lines.map((l,i)=>{const p=PROD[l.pid],iss=issues.find(x=>x.l===l),st=stockOf(l.pid,l.size);return `<div class="line" data-testid="cart-line" data-id="${l.pid}" data-size="${l.size||''}">${pimg(p)}
  <div><a class="nm" href="#product/${p.id}" data-testid="line-name">${esc(p.name)}</a><small>${l.size?'Size '+l.size+' · ':''}${money(l.price)} each</small>
   <div class="acts"><div class="qty sm" role="group" aria-label="Quantity for ${esc(p.name)}"><button data-dec="${i}" data-testid="line-minus" aria-label="Fewer" ${l.qty<=1?'disabled':''}>−</button><input data-qi="${i}" data-testid="line-qty" value="${l.qty}" inputmode="numeric" aria-label="Quantity"><button data-inc="${i}" data-testid="line-plus" aria-label="More" ${!B()&&l.qty>=Math.min(st,MAX_QTY)?'disabled':''}>+</button></div>
   <button class="btn link" data-rm="${i}" data-testid="line-remove">Remove</button>${u?`<button class="btn link" data-later="${i}" data-testid="line-save-later">Save for later</button>`:''}</div>
   ${iss?`<p class="alert e" style="margin-top:8px;padding:7px 10px;font-size:13px" data-testid="line-issue">${iss.msg}</p>`:''}</div>
  <div class="tot" data-testid="line-total">${money(l.price*l.qty)}</div></div>`}).join('')}</div></div>
 <aside class="card sum"><h2>Order summary</h2>
  <div class="stack" style="gap:10px">${coupon?`<div class="applied" data-testid="coupon-applied"><span>${coupon} · ${COUPONS[coupon].label}</span><button class="btn link" id="cRm" data-testid="coupon-remove" style="color:inherit">Remove</button></div>`:`<form class="coupon" id="cForm" novalidate><input class="inp" id="cIn" data-testid="coupon-input" placeholder="Promo code" aria-label="Promo code" autocapitalize="characters"><button class="btn" id="cGo" data-testid="coupon-apply">Apply</button></form>`}
  <div class="alert e" id="cErr" role="alert" data-testid="coupon-error" hidden></div></div>
  <dl class="kv mt" data-testid="cart-summary"><dt>Subtotal</dt><dd data-testid="sum-subtotal">${money(t.sub)}</dd>${t.disc?`<dt>Discount</dt><dd data-testid="sum-discount">${money(-t.disc)}</dd>`:''}<dt>Shipping (standard)</dt><dd data-testid="sum-shipping">${t.shipping?money(t.shipping):'Free'}</dd><dt>Tax (8.25%)</dt><dd data-testid="sum-tax">${money(t.tax)}</dd><dt class="tot">Total</dt><dd class="tot" data-testid="sum-total">${money(t.total)}</dd></dl>
  ${u&&u.plus?'<p class="ship" data-testid="plus-shipping">Plus member: standard shipping is always free.</p>':goods<FREE_OVER&&!(coupon&&COUPONS[coupon].ship)?`<div class="ship" data-testid="free-ship-progress">Add <b>${money(FREE_OVER-goods)}</b> for free shipping<div class="meter"><i style="width:${goods/FREE_OVER*100}%"></i></div></div>`:'<p class="ship">You get free standard shipping.</p>'}
  ${issues.length?'<p class="alert e" data-testid="checkout-blocked">Fix the items marked above to check out.</p>':''}
  <a class="btn pri wide mt" href="#checkout" data-testid="checkout" ${issues.length?'aria-disabled="true" style="pointer-events:none;opacity:.45"':''}>${u?'Check out':'Sign in and check out'}</a>
  <p class="hint" style="text-align:center">Express shipping is chosen at checkout.</p></aside></div>`
 :`<div class="card done" data-testid="cart-empty"><p class="hint" style="margin-bottom:14px">Nothing here yet.</p><a class="btn pri" href="#shop">Start shopping</a></div>`}
 ${u&&u.saved.length?`<div class="card mt"><h2>Saved for later (${u.saved.length})</h2><div class="list">${u.saved.map((l,i)=>`<div class="li" data-testid="saved-line"><div><b>${esc(PROD[l.pid].name)}</b><small>${l.size?'Size '+l.size+' · ':''}${money(priceOf(l.pid))}</small></div><div class="r"><button class="btn sm" data-back="${i}" data-testid="saved-move-to-cart">Move to cart</button></div></div>`).join('')}</div></div>`:''}`};

/* Checkout */
const STATES=['AZ','CA','CO','FL','GA','IL','MA','NY','OR','TX','WA'];
const luhn=n=>{let s=0,alt=false;for(let i=n.length-1;i>=0;i--){let d=+n[i];if(alt){d*=2;if(d>9)d-=9}s+=d;alt=!alt}return s%10===0};
const TESTCARDS={'4242424242424242':'ok','4000000000000002':'declined','4000000000009995':'funds','5555555555554444':'ok'};
const addrHtml=a=>`<div class="addr"><b>${esc(a.name)}</b><br>${esc(a.line1)}<br>${esc(a.city)}, ${a.state} ${a.zip}</div>`;
const addrForm=(a,pre)=>`<div class="stack"><div><label class="l" for="${pre}Name">Full name</label><input class="inp" id="${pre}Name" data-testid="addr-name" value="${esc(a.name||'')}" autocomplete="name"></div>
 <div><label class="l" for="${pre}Line">Street address</label><input class="inp" id="${pre}Line" data-testid="addr-line1" value="${esc(a.line1||'')}" autocomplete="address-line1"></div>
 <div class="g3k"><div><label class="l" for="${pre}City">City</label><input class="inp" id="${pre}City" data-testid="addr-city" value="${esc(a.city||'')}"></div><div><label class="l" for="${pre}State">State</label><select class="inp" id="${pre}State" data-testid="addr-state"><option value="">Choose</option>${STATES.map(s=>`<option ${a.state===s?'selected':''}>${s}</option>`).join('')}</select></div><div><label class="l" for="${pre}Zip">ZIP</label><input class="inp" id="${pre}Zip" data-testid="addr-zip" value="${esc(a.zip||'')}" inputmode="numeric" maxlength="10"></div></div>
 <div><label class="l" for="${pre}Phone">Phone</label><input class="inp" id="${pre}Phone" data-testid="addr-phone" value="${esc(a.phone||'')}" inputmode="tel" autocomplete="tel"><p class="hint">For delivery questions only. 10 digits.</p></div></div>`;
function readAddr(pre){const g=id=>$('#'+pre+id).value.trim(),a={name:g('Name'),line1:g('Line'),city:g('City'),state:g('State'),zip:g('Zip'),phone:g('Phone').replace(/\D/g,'')};
 if(!a.name)return 'Enter the full name.';if(a.line1.length<5)return 'Enter the street address.';if(!a.city)return 'Enter the city.';if(!a.state)return 'Choose a state.';
 if(!/^\d{5}(-\d{4})?$/.test(a.zip))return 'ZIP must be 5 digits (or ZIP+4, like 97201-1234).';if(a.phone.length===11&&a.phone[0]==='1')a.phone=a.phone.slice(1);if(a.phone.length!==10)return 'Phone must be 10 digits.';return a}
V.checkout=()=>{const u=U(),lines=cart(),t=totals(lines,coupon,ck.ship,u.plus),s=ck.step,addr=ck.addr&&(u.addresses.find(a=>a.id===ck.addr)||ck.addrObj);
 const issues=cartIssues();if(issues.length)return `<h1 class="h1">Checkout</h1><div class="card"><p class="alert e" data-testid="checkout-blocked">Some items in your cart changed. Go back to the cart to fix them.</p><a class="btn pri mt" href="#cart">Back to cart</a></div>`;
 const steps=['Address','Delivery','Payment','Review'];
 const sect=(n,body,sum)=>`<div class="card mt" data-testid="ck-step-${n}"><div class="between"><h2 style="margin:0">${n}. ${steps[n-1]}</h2>${s>n?`<button class="btn link" data-edit="${n}" data-testid="ck-edit-${n}">Change</button>`:''}</div>${s===n?`<div class="mt">${body()}</div>`:s>n?`<div class="mt" data-testid="ck-summary-${n}">${sum()}</div>`:''}</div>`;
 return `<h1 class="h1">Checkout</h1><div class="steps">${steps.map((x,i)=>`<span class="${s>i+1?'done':''}" ${s===i+1?'aria-current="step"':''}>${i+1}. ${x}</span>`).join('')}</div>
 <div class="cartg"><div>
 ${sect(1,()=>`${u.addresses.length?`<div class="choice" role="radiogroup" aria-label="Saved addresses">${u.addresses.map(a=>`<label><input type="radio" name="addr" value="${a.id}" data-testid="ck-addr-${a.id}" ${(ck.addr||(u.addresses.find(x=>x.def)||{}).id)===a.id?'checked':''}><span>${addrHtml(a)}${a.def?'<small>Default</small>':''}</span></label>`).join('')}<label><input type="radio" name="addr" value="new" data-testid="ck-addr-new" ${ck.addr==='new'?'checked':''}><span><b>Use a new address</b></span></label></div>`:''}
  <div id="newAddr" ${u.addresses.length&&ck.addr!=='new'?'hidden':''} class="${u.addresses.length?'mt':''}">${addrForm({name:u.name},'na')}<label class="consent mt"><input type="checkbox" id="naSave" data-testid="addr-save" checked><span>Save this address to my account</span></label></div>
  <div class="alert e mt" id="ckErr1" role="alert" data-testid="ck-error" hidden></div><button class="btn pri mt" id="ck1" data-testid="ck-continue">Continue</button>`,()=>addrHtml(addr))}
 ${sect(2,()=>`<div class="choice" role="radiogroup" aria-label="Delivery">${[['standard','Standard',u.plus?0:(t.sub-t.disc>=FREE_OVER||(coupon&&COUPONS[coupon].ship))?0:STD,'5 business days'],['express','Express',u.plus?EXP_PLUS:EXP,'2 business days']].map(([k,l,c,d])=>`<label><input type="radio" name="ship" value="${k}" data-testid="ship-${k}" ${ck.ship===k?'checked':''}><span><b>${l} · ${c?money(c):'Free'}</b><small>${d} · arrives <span data-testid="eta-${k}">${fmtDate(eta(Date.now(),k))}</span></small></span></label>`).join('')}</div>
  <p class="hint">Orders placed before 2 pm on a weekday leave the same day. Weekends don't count as business days.</p><button class="btn pri mt" id="ck2" data-testid="ck-continue">Continue</button>`,()=>`<b>${ck.ship==='express'?'Express':'Standard'}</b> · arrives ${fmtDate(eta(Date.now(),ck.ship))}`)}
 ${sect(3,()=>`<div class="choice" role="radiogroup" aria-label="Payment">${u.cards.map(c=>`<label><input type="radio" name="card" value="${c.id}" data-testid="ck-card-${c.id}" ${(ck.card||u.cards[0].id)===c.id?'checked':''}><span><b>${c.label}</b><small>Expires ${c.exp}</small></span></label>`).join('')}${u.cards.length?`<label><input type="radio" name="card" value="new" data-testid="ck-card-new" ${ck.card==='new'?'checked':''}><span><b>Use a new card</b></span></label>`:''}</div>
  <div id="newCard" class="stack ${u.cards.length?'mt':''}" ${u.cards.length&&ck.card!=='new'?'hidden':''}><div><label class="l" for="cNum">Card number</label><input class="inp mono" id="cNum" data-testid="card-number" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456"></div>
   <div class="g2k"><div><label class="l" for="cExp">Expiry (MM/YY)</label><input class="inp mono" id="cExp" data-testid="card-expiry" inputmode="numeric" placeholder="MM/YY" maxlength="5"></div><div><label class="l" for="cCvc">CVC</label><input class="inp mono" id="cCvc" data-testid="card-cvc" inputmode="numeric" maxlength="4"></div></div>
   <div class="labfill l" style="margin-top:0">Lab: card <button type="button" data-tc="4242424242424242" data-testid="lab-card-ok">Works</button><button type="button" data-tc="4000000000000002" data-testid="lab-card-declined">Declined</button><button type="button" data-tc="4000000000009995" data-testid="lab-card-funds">No funds</button></div></div>
  <div class="alert e mt" id="ckErr3" role="alert" data-testid="ck-error" hidden></div><button class="btn pri mt" id="ck3" data-testid="ck-continue">Continue</button>`,()=>`<b>${esc(ck.cardLabel||'')}</b>`)}
 ${sect(4,()=>`<div data-testid="ck-review-lines" class="list">${lines.map(l=>`<div class="li"><div><b>${esc(PROD[l.pid].name)}</b><small>${l.size?'Size '+l.size+' · ':''}Qty ${l.qty}</small></div><div class="r">${money(l.price*l.qty)}</div></div>`).join('')}</div>
  <p class="hint">By placing your order you agree to the LabMart terms. This is a demo: no money moves.</p>
  <div class="alert e mt" id="ckErr4" role="alert" data-testid="ck-error" hidden></div><button class="btn pri wide mt" id="place" data-testid="place-order">Place order · ${money(t.total)}</button>`,()=>'')}
 </div><aside class="card sum mt"><h2>Summary</h2><dl class="kv" data-testid="ck-summary"><dt>Subtotal</dt><dd data-testid="ck-subtotal">${money(t.sub)}</dd>${t.disc?`<dt>Discount (${coupon})</dt><dd data-testid="ck-discount">${money(-t.disc)}</dd>`:''}<dt>Shipping</dt><dd data-testid="ck-shipping">${t.shipping?money(t.shipping):'Free'}</dd><dt>Tax (8.25%)</dt><dd data-testid="ck-tax">${money(t.tax)}</dd><dt class="tot">Total</dt><dd class="tot" data-testid="ck-total">${money(t.total)}</dd></dl></aside></div>`};

/* Orders */
const STAGES=[['placed','Placed'],['packed','Packed'],['shipped','Shipped'],['out','Out for delivery'],['delivered','Delivered']];
function status(o){if(o.cancelledAt)return 'cancelled';const now=Date.now();let s='placed';STAGES.forEach(([k])=>{if(o.times[k]<=now)s=k});return s}
const stLabel={placed:'Placed',packed:'Packed',shipped:'Shipped',out:'Out for delivery',delivered:'Delivered',cancelled:'Cancelled'};
const stTag={placed:'b',packed:'b',shipped:'b',out:'w',delivered:'g',cancelled:''};
const canCancel=o=>['placed','packed'].includes(status(o));
const canReturn=o=>status(o)==='delivered'&&!o.ret&&Date.now()-o.times.delivered<=30*DAY;
const refundOf=(o,items)=>{const sub=o.sub,share=items.reduce((s,i)=>s+o.lines[i].price*o.lines[i].qty,0);return Math.round(share*(sub-o.disc)/sub*(1+TAX))};
const retState=o=>o.ret?(Date.now()-o.ret.at>=MIN?'refunded':'requested'):null;
let ordF='all',ordQ='';
V.orders=()=>{const u=U();if(arg){const o=u.orders.find(x=>x.no===arg);if(!o)return `<p class="alert e">Order not found.</p><a class="btn mt" href="#orders">All orders</a>`;return orderDetail(o)}
 const list=u.orders.slice().sort((a,b)=>b.at-a.at).filter(o=>{const s=status(o);return (ordF==='all'||(ordF==='active'&&!['delivered','cancelled'].includes(s))||ordF===s)&&o.no.toLowerCase().includes(ordQ.toLowerCase())});
 return `<h1 class="h1">Orders</h1><p class="sub">Track, cancel or return your orders.</p>
 <div class="row" style="margin-bottom:14px"><div class="seg" role="group" aria-label="Filter orders">${[['all','All'],['active','Active'],['delivered','Delivered'],['cancelled','Cancelled']].map(([k,l])=>`<button data-of="${k}" data-testid="orders-filter-${k}" aria-pressed="${ordF===k}">${l}</button>`).join('')}</div><input class="inp" id="ordQ" data-testid="orders-search" placeholder="Order number" value="${esc(ordQ)}" aria-label="Search by order number" style="max-width:220px;height:40px"></div>
 <div class="card">${list.length?list.map(o=>{const s=status(o);return `<div class="ord" data-testid="order-row" data-no="${o.no}" data-status="${s}"><div><b>${o.no}</b> <span class="tag ${stTag[s]}" data-testid="order-status">${stLabel[s]}</span>${o.ret?` <span class="tag w">${retState(o)==='refunded'?'Refunded':'Return requested'}</span>`:''}<small>${fmtDate(o.at)} · ${o.lines.reduce((n,l)=>n+l.qty,0)} items · ${money(o.total)}</small></div><div class="r"><a class="btn sm" href="#orders/${o.no}" data-testid="order-view">View</a></div></div>`}).join(''):`<p class="empty" data-testid="orders-empty">${u.orders.length?'No orders match.':'No orders yet.'}</p>`}</div>`};
function orderDetail(o){const s=status(o),cx=s==='cancelled',idx=STAGES.findIndex(x=>x[0]===s),rs=retState(o);
 return `<p class="crumbs"><a href="#orders">Orders</a> › ${o.no}</p><div class="between"><div><h1 class="h1" data-testid="od-number">${o.no}</h1><p class="sub" style="margin:0">Placed ${fmtDT(o.at)}</p></div><span class="tag ${stTag[s]}" data-testid="od-status" style="font-size:14px;padding:5px 12px">${stLabel[s]}</span></div>
 <div class="card mt"><div class="track ${cx?'cx':''}" data-testid="od-track">${STAGES.map(([k,l],i)=>`<div class="${!cx&&i<=idx?'on':''}">${l}</div>`).join('')}</div>
  <p class="hint" data-testid="od-eta">${cx?`Cancelled ${fmtDT(o.cancelledAt)}. ${money(o.total)} refunded to ${esc(o.card)}.`:s==='delivered'?`Delivered ${fmtDT(o.times.delivered)}.`:`Arrives by ${fmtDate(o.eta||eta(o.at,o.ship))}.`}</p>
  ${rs?`<p class="alert ${rs==='refunded'?'ok':'w'}" data-testid="od-return">${rs==='refunded'?`Return received. ${money(o.ret.refund)} refunded to ${esc(o.card)}.`:`Return requested for ${o.ret.items.length} item${o.ret.items.length>1?'s':''}. Refund of ${money(o.ret.refund)} after we receive it.`}</p>`:''}
  <div class="row mt">${canCancel(o)?'<button class="btn dan" id="oCancel" data-testid="order-cancel">Cancel order</button>':''}${canReturn(o)?'<button class="btn" id="oReturn" data-testid="order-return">Return items</button>':''}<button class="btn" id="oAgain" data-testid="order-reorder">Buy again</button><button class="btn" id="oInv" data-testid="order-invoice">Invoice (PDF)</button></div>
  ${!canCancel(o)&&!cx&&s!=='delivered'?'<p class="hint" data-testid="od-cancel-note">Orders can\'t be cancelled once they ship.</p>':''}${s==='delivered'&&!o.ret&&!canReturn(o)?'<p class="hint" data-testid="od-return-closed">The 30-day return window has closed.</p>':''}</div>
 <div class="g2 mt"><div class="card"><h2>Items</h2><div class="list">${o.lines.map(l=>`<div class="li" data-testid="od-line"><div><b>${esc(PROD[l.pid].name)}</b><small>${l.size?'Size '+l.size+' · ':''}${l.qty} × ${money(l.price)}</small></div><div class="r">${money(l.price*l.qty)}</div></div>`).join('')}</div>
  <dl class="kv mt"><dt>Subtotal</dt><dd>${money(o.sub)}</dd>${o.disc?`<dt>Discount (${o.coupon})</dt><dd>${money(-o.disc)}</dd>`:''}<dt>Shipping (${o.ship})</dt><dd>${o.shipping?money(o.shipping):'Free'}</dd><dt>Tax</dt><dd>${money(o.tax)}</dd><dt class="tot">Total</dt><dd class="tot" data-testid="od-total">${money(o.total)}</dd></dl></div>
 <div class="card"><h2>Delivery</h2>${o.addr?addrHtml(o.addr):''}<p class="hint mt">Paid with ${esc(o.card)}</p><h2 class="mt">Timeline</h2><ul class="timeline">${STAGES.filter(([k])=>!cx&&o.times[k]<=Date.now()).map(([k,l])=>`<li class="on">${l}<small>${fmtDT(o.times[k])}</small></li>`).join('')}${cx?`<li class="on">Placed<small>${fmtDT(o.at)}</small></li><li class="on">Cancelled<small>${fmtDT(o.cancelledAt)}</small></li>`:''}</ul></div></div>`}

/* Account */
V.account=()=>{const u=U();return `<h1 class="h1">Account</h1><p class="sub">${esc(u.email)}${u.plus?' · <span class="tag b" data-testid="plus-badge">Plus member</span>':''}</p>
 <div class="g2"><div class="card"><div class="between"><h2 style="margin:0">Addresses</h2><button class="btn sm" id="addAddr" data-testid="address-add">Add address</button></div>
  ${u.addresses.length?`<div class="list mt">${u.addresses.map(a=>`<div class="li" data-testid="address-row" data-default="${!!a.def}"><div>${addrHtml(a)}${a.def?'<span class="tag g" style="margin-top:4px">Default</span>':''}</div><div class="r">${a.def?'':`<button class="btn sm" data-def="${a.id}" data-testid="address-make-default">Make default</button>`}<button class="btn sm" data-edita="${a.id}" data-testid="address-edit">Edit</button><button class="btn sm" data-dela="${a.id}" data-testid="address-delete">Delete</button></div></div>`).join('')}</div>`:'<p class="empty" data-testid="address-empty">No saved addresses.</p>'}</div>
 <div class="card"><h2>Wishlist (${u.wishlist.length})</h2>${u.wishlist.length?`<div class="list">${u.wishlist.map(id=>{const p=PROD[id],st=stockOf(id);return `<div class="li" data-testid="wish-row"><div><a href="#product/${id}"><b>${esc(p.name)}</b></a><small>${money(priceOf(id))}${st?'':' · Sold out'}</small></div><div class="r">${p.sized?`<a class="btn sm" href="#product/${id}">Choose size</a>`:`<button class="btn sm" data-wcart="${id}" data-testid="wish-move-to-cart" ${st?'':'disabled'}>Move to cart</button>`}<button class="btn sm" data-wrm="${id}" data-testid="wish-remove" aria-label="Remove ${esc(p.name)}">✕</button></div></div>`}).join('')}</div>`:'<p class="empty" data-testid="wish-empty">Tap the heart on a product to save it.</p>'}
  <h2 class="mt">Payment</h2>${u.cards.length?u.cards.map(c=>`<p data-testid="card-row">${c.label} <span class="hint">· expires ${c.exp}</span></p>`).join(''):'<p class="hint">No saved cards. Add one at checkout.</p>'}</div></div>`};

/* ---------- render ---------- */
function render(){const root=$('#root'),u=U();
 if(route==='login')root.innerHTML=V.login();
 else{const n=cartCount();
  root.innerHTML=`<header class="apph gut"><div class="in"><a class="logo" href="#shop" style="text-decoration:none;color:inherit"><i></i><span>LabMart<small>Good things, shipped fast</small></span></a>
   <nav class="topnav" aria-label="Main">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="nav-${k}" ${route===k||(k==='shop'&&route==='product')?'aria-current="page"':''}>${l}</a>`).join('')}</nav>
   <div class="who"><a class="cartlink" href="#cart" data-testid="header-cart" aria-label="Cart, ${n} items">${svg('cart')}${n?`<span class="cnt" data-testid="cart-count">${n}</span>`:''}</a>${u?`<span class="av" aria-hidden="true">${u.name.split(' ').map(x=>x[0]).join('')}</span><span class="nm" data-testid="header-user">${esc(u.name)}</span><button class="btn link" id="logout" data-testid="logout">Sign out</button>`:`<a class="signin" href="#login" data-testid="header-signin">Sign in</a>`}</div></div></header>
   <main class="col gut" id="view">${V[route]()}</main>
   <nav class="tabbar" aria-label="Main (mobile)">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="tab-${k}" ${route===k||(k==='shop'&&route==='product')?'aria-current="page"':''}>${svg(k)}${k==='cart'&&n?`<span class="cnt">${n}</span>`:''}${l}</a>`).join('')}</nav>`}
 bind();renderGuide();save();
 if(route==='orders'&&u)lastSig=ordSig();
}
const show=(sel,msg)=>{const e=typeof sel==='string'?$(sel):sel;if(!e)return;e.textContent=msg;e.hidden=!msg};
let toastT;const toast=(m,act)=>{const t=$('#toast');t.innerHTML=esc(m)+(act?` <button class="btn link" id="toastAct" data-testid="toast-action" style="color:#9FE3D6;min-height:0">${act.label}</button>`:'');t.hidden=false;if(act)$('#toastAct').onclick=()=>{t.hidden=true;act.fn()};clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,act?5000:2600)};
function modal(html,onBind){const v=$('#veil');v.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${html}</div>`;v.hidden=false;onBind(v);const f=v.querySelector('input,select,button');if(f)f.focus()}
function closeModal(){const v=$('#veil');v.hidden=true;v.innerHTML=''}
function confirmBox(title,text,yes,onYes,danger=true){modal(`<h2>${esc(title)}</h2><p class="hint" style="margin:6px 0 16px">${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn" id="cNo" data-testid="confirm-cancel">Keep it</button><button class="btn ${danger?'dan':'pri'}" id="cYes" data-testid="confirm-ok">${esc(yes)}</button></div>`,v=>{v.querySelector('#cNo').onclick=closeModal;v.querySelector('#cYes').onclick=()=>{closeModal();onYes()}})}

/* cart actions */
function addToCart(pid,size,qty){const lines=cart(),st=stockOf(pid,size),l=lines.find(x=>x.pid===pid&&x.size===size),have=l?l.qty:0,cap=Math.min(st,MAX_QTY);
 if(!B()&&have+qty>cap)return cap-have>0?`You can add ${cap-have} more. ${have?`You already have ${have} in your cart.`:''}`.trim():have?`You already have the most you can buy (${have}).`:'Sold out.'; // BUG 1 (also in the cart): quantity can go over the stock
 if(l)l.qty+=qty;else lines.push({pid,size,qty,price:priceOf(pid)});save();return ''}
// When a guest signs in, their cart joins the account cart. Same item and size: quantities add up, capped at stock and 10.
function mergeGuestCart(u){let capped=0;D.cart.forEach(g=>{const l=u.cart.find(x=>x.pid===g.pid&&x.size===g.size),cap=Math.min(stockOf(g.pid,g.size),MAX_QTY);
 if(l){const q=Math.min(l.qty+g.qty,cap);if(q<l.qty+g.qty)capped++;l.qty=Math.max(l.qty,q)}else{const q=Math.min(g.qty,cap);if(q<g.qty)capped++;if(q>0)u.cart.push({...g,qty:q})}});
 const n=D.cart.length;D.cart=[];return {n,capped}}
function checkPrices(){let n=0;cart().forEach(l=>{const now=priceOf(l.pid);if(now!==l.price){priceNotes.push(`The price of ${PROD[l.pid].name} changed from ${money(l.price)} to ${money(now)}.`);l.price=now;n++}});if(n)save();return n}

/* ---------- bind per screen ---------- */
function bind(){const lo=$('#logout');if(lo)lo.onclick=()=>{D.user=null;coupon=null;ck={step:1,ship:'standard'};save();toast('Signed out');go('shop')};
 const f={login:bLogin,shop:bShop,product:bProduct,cart:bCart,checkout:bCheckout,orders:bOrders,account:bAccount}[route];if(f)f()}
function bLogin(){
 document.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>{const u=D.users[b.dataset.fill];$('#lEmail').value=u.email;$('#lPw').value=u.pw});
 $('#loginForm').onsubmit=e=>{e.preventDefault();const em=$('#lEmail').value.trim().toLowerCase(),pw=$('#lPw').value;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return show('#lErr','Enter a valid email address.');if(!pw)return show('#lErr','Enter your password.');
  call('#lGo','#lErr',()=>{const id=Object.keys(D.users).find(k=>D.users[k].email===em);if(!id||D.users[id].pw!==pw)return show('#lErr','Wrong email or password.');
   D.user=id;const m=mergeGuestCart(D.users[id]);coupon=null;ck={step:1,ship:'standard'};save();
   toast(m.n?`Signed in. ${m.n} item${m.n>1?'s':''} from your guest cart moved to your cart${m.capped?' (some quantities were lowered to what\'s in stock)':''}.`:`Welcome back, ${D.users[id].name.split(' ')[0]}`);
   go(query.next||'shop')})}}
function bShop(){
 document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>go(shopHash({cat:b.dataset.cat,page:1})));
 $('#fSale').onchange=e=>go(shopHash({sale:e.target.checked,page:1}));$('#fStock').onchange=e=>go(shopHash({stock:e.target.checked,page:1}));
 $('#sort').onchange=e=>go(shopHash({sort:e.target.value,page:1}));
 $('#searchForm').onsubmit=e=>{e.preventDefault();go(shopHash({q:$('#q').value.trim(),page:1}))};
 $('#q').onsearch=()=>{if(!$('#q').value&&shopQ.q)go(shopHash({q:'',page:1}))};
 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>go(shopHash({page:+b.dataset.page})));
 const c=$('#clearF');if(c)c.onclick=()=>go('shop');
}
function bProduct(){const p=PROD[arg],u=U();
 document.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{pSize=b.dataset.size;pQty=Math.max(1,Math.min(pQty,stockOf(p.id,pSize)));render()});
 const cap=()=>Math.min(p.sized&&!pSize?MAX_QTY:stockOf(p.id,pSize),MAX_QTY);
 $('#qm').onclick=()=>{pQty=Math.max(1,pQty-1);render()};$('#qp').onclick=()=>{pQty=B()?pQty+1:Math.min(cap(),pQty+1);render()};
 $('#qv').onchange=e=>{const n=parseInt(e.target.value);pQty=n>0?(B()?n:Math.min(n,Math.max(1,cap()))):1;render()};
 $('#addCart').onclick=()=>{if(p.sized&&!pSize)return show('#pErr','Choose a size.');const err=addToCart(p.id,pSize,pQty);if(err)return show('#pErr',err);
  toast(`${p.name}${pSize?' ('+pSize+')':''} × ${pQty} added to your cart`,{label:'View cart',fn:()=>go('cart')});pQty=1;render()};
 $('#wish').onclick=()=>{if(!u)return toast('Sign in to save items to your wishlist.',{label:'Sign in',fn:()=>go('login?next='+encodeURIComponent('product/'+p.id))});
  const i=u.wishlist.indexOf(p.id);if(i>=0)u.wishlist.splice(i,1);else u.wishlist.push(p.id);save();toast(i>=0?'Removed from your wishlist':'Saved to your wishlist');render()};
 $('#revSort').onchange=e=>{$('#revList').innerHTML=revHtml(reviews(p.id),e.target.value)};
 const f=$('#revForm');if(!f)return;
 document.querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>{pRate=+b.dataset.rate;document.querySelectorAll('[data-rate]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.rate<=pRate))});
 $('#rBody').oninput=e=>{$('#rCount').textContent=`${e.target.value.length} / 500 · at least 20`};
 f.onsubmit=e=>{e.preventDefault();const t=$('#rTitle').value.trim(),b=$('#rBody').value.trim();
  if(!pRate)return show('#rErr','Choose a star rating.');if(!t)return show('#rErr','Add a title.');if(b.length<20)return show('#rErr',`Reviews need at least 20 characters. This one has ${b.length}.`);
  call('#rGo','#rErr',()=>{(D.reviews[p.id]=D.reviews[p.id]||[]).push({by:u.name.split(' ')[0]+' '+u.name.split(' ')[1][0]+'.',uid:D.user,r:pRate,title:t,body:b,t:Date.now()});
   pRate=0;toast('Thanks for your review');render()})};
}
function bCart(){const lines=cart(),u=U();
 const setQ=(i,q)=>{const l=lines[i],cap=Math.min(stockOf(l.pid,l.size),MAX_QTY);l.qty=B()?Math.max(1,q):Math.max(1,Math.min(q,Math.max(1,cap)));if(!B()&&q>cap&&cap>0)toast(`Only ${cap} available`);save();render()};
 document.querySelectorAll('[data-dec]').forEach(b=>b.onclick=()=>setQ(+b.dataset.dec,lines[+b.dataset.dec].qty-1));
 document.querySelectorAll('[data-inc]').forEach(b=>b.onclick=()=>setQ(+b.dataset.inc,lines[+b.dataset.inc].qty+1));
 document.querySelectorAll('[data-qi]').forEach(inp=>inp.onchange=()=>{const n=parseInt(inp.value);setQ(+inp.dataset.qi,n>0?n:1)});
 document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const i=+b.dataset.rm,l=lines.splice(i,1)[0];lastRemoved={l,i};save();render();
  toast(`${PROD[l.pid].name} removed`,{label:'Undo',fn:()=>{cart().splice(Math.min(lastRemoved.i,cart().length),0,lastRemoved.l);save();render()}})});
 document.querySelectorAll('[data-later]').forEach(b=>b.onclick=()=>{const l=lines.splice(+b.dataset.later,1)[0];u.saved.push(l);save();toast('Saved for later');render()});
 document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{const l=u.saved.splice(+b.dataset.back,1)[0],err=addToCart(l.pid,l.size,l.qty);if(err){u.saved.splice(+b.dataset.back,0,l);toast(err)}else toast('Moved to your cart');save();render()});
 const cf=$('#cForm');if(cf)cf.onsubmit=e=>{e.preventDefault();const code=$('#cIn').value.trim().toUpperCase();if(!code)return show('#cErr','Enter a promo code.');
  call('#cGo','#cErr',()=>{const pr=couponProblem(code);if(pr)return show('#cErr',pr);coupon=code;toast(`${code} applied`);render()})};
 const cr=$('#cRm');if(cr)cr.onclick=()=>{coupon=null;render()};
}
function bCheckout(){const u=U();
 const err=n=>$('#ckErr'+n);
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{ck.step=+b.dataset.edit;render()});
 document.querySelectorAll('[name=addr]').forEach(r=>r.onchange=()=>{$('#newAddr').hidden=r.value!=='new'||!r.checked});
 const c1=$('#ck1');if(c1)c1.onclick=()=>{const sel=document.querySelector('[name=addr]:checked');
  if(sel&&sel.value!=='new'){ck.addr=sel.value;ck.step=2;return render()}
  const a=readAddr('na');if(typeof a==='string')return show(err(1),a);
  a.id=uid('ad');if($('#naSave').checked){a.def=!u.addresses.length;u.addresses.push(a)}else ck.addrObj=a;ck.addr=a.id;ck.step=2;save();render()};
 document.querySelectorAll('[name=ship]').forEach(r=>r.onchange=()=>{ck.ship=r.value;render()});
 const c2=$('#ck2');if(c2)c2.onclick=()=>{ck.step=3;render()};
 document.querySelectorAll('[name=card]').forEach(r=>r.onchange=()=>{$('#newCard').hidden=r.value!=='new'});
 document.querySelectorAll('[data-tc]').forEach(b=>b.onclick=()=>{$('#cNum').value=b.dataset.tc.replace(/(\d{4})(?=\d)/g,'$1 ');const d=new Date(Date.now());$('#cExp').value=`12/${String((d.getFullYear()+2)%100).padStart(2,'0')}`;$('#cCvc').value='123'});
 const c3=$('#ck3');if(c3)c3.onclick=()=>{const sel=document.querySelector('[name=card]:checked');
  if(sel&&sel.value!=='new'){ck.card=sel.value;ck.cardLabel=u.cards.find(c=>c.id===sel.value).label;ck.newCard=null;ck.step=4;return render()}
  const num=$('#cNum').value.replace(/\s/g,''),ex=$('#cExp').value.trim(),cvc=$('#cCvc').value.trim();
  if(!/^\d{13,19}$/.test(num)||!luhn(num))return show(err(3),'Enter a valid card number.');
  const m=ex.match(/^(\d{2})\/(\d{2})$/);if(!m||+m[1]<1||+m[1]>12)return show(err(3),'Enter the expiry as MM/YY.');
  const now=new Date(Date.now()),y=2000+ +m[2];if(y<now.getFullYear()||(y===now.getFullYear()&&+m[1]<now.getMonth()+1))return show(err(3),'This card has expired.');
  if(!/^\d{3,4}$/.test(cvc))return show(err(3),'CVC is the 3 digits on the back.');
  ck.card='new';ck.newCard=num;ck.cardLabel=(num[0]==='5'?'Mastercard':'Visa')+' •• '+num.slice(-4);ck.step=4;render()};
 const pl=$('#place');if(pl)pl.onclick=()=>{if(ck.placing)return;ck.placing=true;pl.disabled=true; // one order, however many clicks
  call(pl,err(4),()=>{ck.placing=false;
   if(ck.newCard){const r=TESTCARDS[ck.newCard]||'ok';if(r==='declined')return show(err(4),'Your card was declined. Try another card.');if(r==='funds')return show(err(4),'Your card has insufficient funds.')}
   const issues=cartIssues();if(issues.length)return show(err(4),'An item sold out while you were checking out. Go back to your cart.');
   const lines=cart().map(l=>({...l})),addr=u.addresses.find(a=>a.id===ck.addr)||ck.addrObj,now=Date.now();
   const o={no:'LM-'+(++D.seq),at:now,lines,ship:ck.ship,coupon,plus:u.plus,addr,card:ck.cardLabel,times:stages(now),eta:eta(now,ck.ship)};Object.assign(o,totals(lines,coupon,ck.ship,u.plus));
   lines.forEach(l=>{const s=inv(l.pid);if(typeof s.stock==='object')s.stock[l.size]=Math.max(0,s.stock[l.size]-l.qty);else s.stock=Math.max(0,s.stock-l.qty)});
   u.orders.push(o);u.cart.length=0;coupon=null;ck={step:1,ship:'standard'};save();toast('Order placed: '+o.no);go('orders/'+o.no)},()=>{ck.placing=false})};
}
function bOrders(){const u=U();
 document.querySelectorAll('[data-of]').forEach(b=>b.onclick=()=>{ordF=b.dataset.of;render()});
 const q=$('#ordQ');if(q)q.oninput=()=>{ordQ=q.value;render();const n=$('#ordQ');n.focus();n.setSelectionRange(n.value.length,n.value.length)};
 const o=arg&&u.orders.find(x=>x.no===arg);if(!o)return;
 const c=$('#oCancel');if(c)c.onclick=()=>confirmBox('Cancel this order?',`${o.no} will be cancelled and ${money(o.total)} refunded to ${o.card}.`,'Cancel order',()=>{if(!canCancel(o))return toast('Too late: this order has shipped.');o.cancelledAt=Date.now();o.lines.forEach(l=>{const s=inv(l.pid);if(typeof s.stock==='object')s.stock[l.size]+=l.qty;else s.stock+=l.qty});save();toast('Order cancelled');render()});
 const r=$('#oReturn');if(r)r.onclick=()=>modal(`<h2>Return items</h2><p class="hint" style="margin:4px 0 12px">Choose what you're sending back. Shipping isn't refunded.</p><form id="retForm" class="stack" novalidate>
   ${o.lines.map((l,i)=>`<label class="consent"><input type="checkbox" data-ri="${i}" data-testid="return-item"><span>${esc(PROD[l.pid].name)}${l.size?' ('+l.size+')':''} · ${l.qty} × ${money(l.price)}</span></label>`).join('')}
   <div><label class="l" for="retWhy">Reason</label><select class="inp" id="retWhy" data-testid="return-reason"><option value="">Choose a reason</option><option>Doesn't fit</option><option>Not as described</option><option>Arrived damaged</option><option>Changed my mind</option></select></div>
   <p class="hint" id="retAmt" data-testid="return-refund">Refund: ${money(0)}</p><div class="alert e" id="retErr" role="alert" data-testid="return-error" hidden></div>
   <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="retNo">Cancel</button><button class="btn pri" data-testid="return-submit">Request return</button></div></form>`,v=>{
   const picked=()=>[...v.querySelectorAll('[data-ri]:checked')].map(x=>+x.dataset.ri);
   v.querySelectorAll('[data-ri]').forEach(x=>x.onchange=()=>{v.querySelector('#retAmt').textContent='Refund: '+money(refundOf(o,picked()))});
   v.querySelector('#retNo').onclick=closeModal;
   v.querySelector('#retForm').onsubmit=e=>{e.preventDefault();const it=picked(),why=v.querySelector('#retWhy').value;if(!it.length)return show(v.querySelector('#retErr'),'Choose at least one item.');if(!why)return show(v.querySelector('#retErr'),'Choose a reason.');
    o.ret={at:Date.now(),items:it,reason:why,refund:refundOf(o,it)};closeModal();save();toast('Return requested');render()}});
 $('#oAgain').onclick=()=>{let added=0,skipped=0;o.lines.forEach(l=>{const st=stockOf(l.pid,l.size);if(st<=0){skipped++;return}const e=addToCart(l.pid,l.size,Math.min(l.qty,st));if(e)skipped++;else added++});save();
  toast(skipped?`${added} item${added===1?'':'s'} added. ${skipped} not available.`:'Items added to your cart',{label:'View cart',fn:()=>go('cart')});render()};
 $('#oInv').onclick=()=>{const lines=[`Order ${o.no}`,`Date: ${new Date(o.at).toISOString().slice(0,10)}`,`Customer: ${u.name} (${u.email})`,'',...o.lines.map(l=>`${PROD[l.pid].name}${l.size?' ('+l.size+')':''}  ${l.qty} x ${money(l.price)} = ${money(l.price*l.qty)}`),'',`Subtotal: ${money(o.sub)}`,...(o.disc?[`Discount (${o.coupon}): ${money(-o.disc)}`]:[]),`Shipping: ${money(o.shipping)}`,`Tax (8.25%): ${money(o.tax)}`,`Total: ${money(o.total)}`,`Paid with ${o.card}`];
  const a=document.createElement('a');a.href=URL.createObjectURL(pdfBlob('Invoice',lines));a.download=`LabMart-invoice-${o.no}.pdf`;document.body.appendChild(a);a.click();a.remove();toast('Downloading '+a.download)};
}
function addrModal(a){const u=U();modal(`<h2>${a?'Edit address':'Add address'}</h2><form id="adForm" class="stack" style="margin-top:12px" novalidate>${addrForm(a||{},'am')}<label class="consent"><input type="checkbox" id="amDef" data-testid="addr-default" ${a&&a.def?'checked disabled':''}><span>Make this my default address</span></label><div class="alert e" id="amErr" role="alert" data-testid="addr-error" hidden></div><div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="amNo">Cancel</button><button class="btn pri" data-testid="addr-submit">Save address</button></div></form>`,v=>{
 v.querySelector('#amNo').onclick=closeModal;v.querySelector('#adForm').onsubmit=e=>{e.preventDefault();const r=readAddr('am');if(typeof r==='string')return show(v.querySelector('#amErr'),r);
  const def=v.querySelector('#amDef').checked||!u.addresses.length||(a&&a.def);if(def)u.addresses.forEach(x=>x.def=false);
  if(a)Object.assign(a,r,{def});else u.addresses.push(Object.assign(r,{id:uid('ad'),def}));closeModal();save();toast('Address saved');render()}})}
function bAccount(){const u=U();
 $('#addAddr').onclick=()=>addrModal(null);
 document.querySelectorAll('[data-edita]').forEach(b=>b.onclick=()=>addrModal(u.addresses.find(a=>a.id===b.dataset.edita)));
 document.querySelectorAll('[data-def]').forEach(b=>b.onclick=()=>{u.addresses.forEach(a=>a.def=a.id===b.dataset.def);save();render()});
 document.querySelectorAll('[data-dela]').forEach(b=>b.onclick=()=>{const a=u.addresses.find(x=>x.id===b.dataset.dela);confirmBox('Delete address?',`${a.line1}, ${a.city} will be removed.`,'Delete',()=>{u.addresses=u.addresses.filter(x=>x!==a);if(a.def&&u.addresses.length)u.addresses[0].def=true;save();render()})});
 document.querySelectorAll('[data-wrm]').forEach(b=>b.onclick=()=>{u.wishlist=u.wishlist.filter(x=>x!==b.dataset.wrm);save();render()});
 document.querySelectorAll('[data-wcart]').forEach(b=>b.onclick=()=>{const e=addToCart(b.dataset.wcart,null,1);if(e)return toast(e);u.wishlist=u.wishlist.filter(x=>x!==b.dataset.wcart);save();toast('Moved to your cart');render()});
}

/* ---------- PDF (a tiny one-page PDF, built by hand) ---------- */
function pdfBlob(title,lines){
 const e=s=>String(s).replace(/•/g,'*').replace(/−/g,'-').replace(/[^\x20-\x7E]/g,'-').replace(/([\\()])/g,'\\$1');
 const body=['LabMart - Good things, shipped fast','',...lines,'',`Generated ${new Date(Date.now()).toISOString().slice(0,10)}. This is a demo document.`];
 const content=`BT /F2 18 Tf 50 790 Td (${e(title)}) Tj ET\nBT /F1 11 Tf 15 TL 50 760 Td ${body.map(l=>`(${e(l)}) Tj T*`).join(' ')} ET`;
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',`<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
 let out='%PDF-1.4\n';const offs=[];objs.forEach((o,i)=>{offs.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
 const x=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n${offs.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
 return new Blob([out],{type:'application/pdf'});
}

/* ---------- clock: order statuses and refunds read Date.now(), so page.clock can move them ---------- */
let lastSig='';
const ordSig=()=>U().orders.map(o=>status(o)+retState(o)).join();
setInterval(()=>{if(!U()||route!=='orders')return;if(ordSig()!==lastSig)render()},500); // render() records the signature it drew

/* ---------- guide ---------- */
const G={
 login:{t:'Sign in',terms:[['Guest cart','Shoppers can fill a cart before signing in. On sign-in the guest cart joins the account cart.'],['Return to page','After signing in you go back to where you were (the next= part of the URL).']],
  tips:['Add items as a guest, sign in as Ava, and check the cart holds both carts. Same item and size: the quantities add up.','Open #orders while signed out: you land here with next=orders, then go back there after signing in.','Save a signed-in state per account (storageState) to skip this screen in other tests.'],
  loc:[['login-email','Email'],['login-password','Password'],['login-submit','Sign in'],['login-error','Error'],['header-signin','Sign in link']],
  code:`await page.goto('/apps/mart/index.html#orders');
await expect(page).toHaveURL(/#login\\?next=orders/);
await page.getByTestId('login-email').fill('ava@mart.test');
await page.getByTestId('login-password').fill('Mart@123');
await page.getByTestId('login-submit').click();
await expect(page).toHaveURL(/#orders$/);`},
 shop:{t:'Shop',terms:[['Catalog','The list of products. Filters narrow it; sorting orders it; pages split it.'],['Deep link','The search, filters, sort and page live in the URL, so you can open any list directly.'],['Sale price','The struck-out price is the old one. The badge shows the percent off.']],
  tips:['Each card has data-price in cents. Read them all and check the order after sorting.','Open a filtered list straight from the URL, like #shop?cat=Home&sort=price-asc.','Search ignores capitals and matches names and categories. Try "MUG" and "home".','8 products per page. Check "Showing 9–16 of 24" on page 2.'],
  loc:[['search','Search'],['sort','Sort'],['cat-Home','Category'],['filter-sale','On sale'],['filter-in-stock','In stock only'],['product-card','Product card (data-id, data-price)'],['result-count','Result count'],['page-2','Page 2'],['no-results','No results']],
  code:`await page.goto('/apps/mart/index.html#shop?sort=price-asc');
const prices = await page.getByTestId('product-card')
  .evaluateAll(cards => cards.map(c => Number(c.dataset.price)));
expect(prices).toEqual([...prices].sort((a, b) => a - b));`},
 product:{t:'Product',terms:[['Variant','A version of a product, like a size. Each size has its own stock.'],['Stock level','"Only 3 left" shows at 5 or fewer. Sold-out sizes are disabled.'],['Verified review','Only customers who received the product can review it.']],
  tips:['Add to cart without a size: you should see "Choose a size".','The + button stops at the stock (or 10). Wireless earbuds have 3 left.','Ava can review the Ceramic mug (she received it). Cara can\'t review anything yet.','Reviews need a rating, a title and 20–500 characters.'],
  loc:[['size-M','Size'],['qty-plus','More'],['qty','Quantity'],['add-to-cart','Add to cart'],['pd-stock','Stock message'],['pd-error','Error'],['wishlist-toggle','Wishlist (aria-pressed)'],['review','Review (data-rating)'],['rate-5','Star rating'],['review-submit','Post review']],
  code:`await page.goto('/apps/mart/index.html#product/p15');
await expect(page.getByTestId('pd-stock')).toHaveText('Only 3 left');
await page.getByTestId('qty-plus').click();
await page.getByTestId('qty-plus').click();
await expect(page.getByTestId('qty')).toHaveValue('3');
await expect(page.getByTestId('qty-plus')).toBeDisabled();`},
 cart:{t:'Cart',terms:[['Subtotal','Price × quantity for every line, before discounts.'],['Promo code','SAVE10 needs $50; WELCOME15 is for a first order; SPRING5 has expired; FREESHIP drops standard shipping.'],['Order total','Subtotal − discount + shipping + 8.25% tax on (subtotal − discount).']],
  tips:['Work the total out yourself from the line totals and compare. Money is in cents in the app.','Remove a line, then Undo within 5 seconds: it comes back in the same place.','Use Test data to change a price or sell out an item already in the cart, then check the warnings.','The quantity box and + button stop at the stock.'],
  loc:[['cart-line','Line (data-id, data-size)'],['line-qty','Quantity'],['line-plus','More'],['line-remove','Remove'],['toast-action','Undo'],['coupon-input','Promo code'],['coupon-apply','Apply'],['coupon-error','Code error'],['sum-subtotal','Subtotal'],['sum-discount','Discount'],['sum-tax','Tax'],['sum-total','Total'],['price-change','Price change notice'],['checkout','Check out']],
  code:`const cents = s => Math.round(parseFloat(s.replace(/[^0-9.]/g, '')) * 100);
await page.getByTestId('coupon-input').fill('save10');
await page.getByTestId('coupon-apply').click();
const sub = cents(await page.getByTestId('sum-subtotal').innerText());
const disc = Math.round(sub * 0.10);
await expect(page.getByTestId('sum-tax'))
  .toHaveText('$' + (Math.round((sub - disc) * 0.0825) / 100).toFixed(2));`},
 checkout:{t:'Checkout',terms:[['Business days','Monday to Friday. Delivery dates skip weekends.'],['Cut-off time','Orders before 2 pm on a weekday leave the same day; later ones the next weekday.'],['Test cards','4242… works, 4000…0002 is declined, 4000…9995 has no funds. Any future expiry and any CVC.'],['Idempotency','Clicking Place order twice must create one order, not two.']],
  tips:['Fix the date with page.clock.setFixedTime, then check the arrival dates. A Friday 3 pm order leaves on Monday.','ZIP must be 5 digits or ZIP+4. Phone must be 10 digits (a leading 1 is fine).','Double-click Place order, then check Orders has only one new order.','Set Network to Errors in Test data and check nothing is charged or created.'],
  loc:[['ck-continue','Continue'],['ck-error','Step error'],['addr-zip','ZIP'],['ship-express','Express'],['eta-standard','Standard arrival'],['card-number','Card number'],['lab-card-declined','Lab: declined card'],['place-order','Place order'],['ck-total','Total']],
  code:`// Friday 3 pm: dispatch Monday, standard arrives the next Monday
await page.clock.setFixedTime(new Date('2027-01-15T15:00:00'));
await page.reload();
// ...sign in, go to checkout, pass the address step...
await expect(page.getByTestId('eta-standard')).toHaveText('Mon, Jan 25');
await expect(page.getByTestId('eta-express')).toHaveText('Wed, Jan 20');`},
 orders:{t:'Orders',terms:[['Order lifecycle','Placed → Packed (1 min) → Shipped (3 min) → Out for delivery (6 min) → Delivered (10 min).'],['Cancel window','You can cancel until the order ships.'],['Returns','Within 30 days of delivery. Refund = items × (1 − discount %) + their 8.25% tax. Shipping isn\'t refunded.']],
  tips:['Use page.clock to move an order through its statuses without waiting.','Cancel is gone once the order ships. Check the button disappears, not only that it fails.','Ava\'s LM-104812 can be returned. Ben\'s LM-104790 is past 30 days.','Download the invoice and check the total inside the PDF.'],
  loc:[['order-row','Order row (data-no, data-status)'],['order-status','Status'],['od-status','Status (detail)'],['order-cancel','Cancel order'],['order-return','Return items'],['return-refund','Refund amount'],['order-reorder','Buy again'],['order-invoice','Invoice'],['orders-filter-active','Filter']],
  code:`await page.clock.install();
// ...place an order...
await expect(page.getByTestId('od-status')).toHaveText('Placed');
await page.clock.fastForward('03:00');
await expect(page.getByTestId('od-status')).toHaveText('Shipped');
await expect(page.getByTestId('order-cancel')).toHaveCount(0);`},
 account:{t:'Account',terms:[['Default address','Checkout picks it first. There is always exactly one default while you have addresses.'],['Wishlist','Saved products. Sized products need a size before they go in the cart.']],
  tips:['Delete the default address: another one becomes the default.','Add an address with a bad ZIP or phone and check each error.','Move a wishlist item to the cart and check it leaves the wishlist.'],
  loc:[['address-add','Add address'],['address-row','Address (data-default)'],['address-make-default','Make default'],['address-delete','Delete'],['wish-row','Wishlist item'],['wish-move-to-cart','Move to cart']],
  code:`const rows = page.getByTestId('address-row');
await expect(rows.and(page.locator('[data-default=true]'))).toHaveCount(1);`}
};
const SCEN=[
 ['e','Search "MUG" and "home": capitals don\'t matter, and categories match too.'],['e','Add a sized product without choosing a size: "Choose a size".'],['e','Promo codes: SPRING5 expired, WELCOME15 refused for Ava, SAVE10 refused under $50.'],['e','Open #orders signed out: sign in sends you back to Orders.'],
 ['m','Sort by price both ways and check every card\'s data-price is in order.'],['m','Cart total = subtotal − discount + shipping + 8.25% tax on the discounted amount.'],['m','Free shipping starts at $75 after discount; Plus members always get it.'],['m','The quantity can\'t go above the stock, in the product page or the cart.'],['m','Guest cart merges into Ava\'s cart on sign-in, with quantities added up.'],['m','Remove a cart line and Undo: it comes back in the same place.'],
 ['h','Delivery dates with page.clock: a Friday 3 pm order arrives after the weekend.'],['h','Place an order, double-clicking: exactly one new order; stock goes down.'],['h','Move an order through its statuses with page.clock; Cancel disappears once shipped.'],['h','Return part of LM-104812 and check the refund formula, then wait for Refunded.']
];
const BUGS=[
 ['Cart','The quantity can go above the stock.','Earbuds have 3 left, but + keeps going on the product page and in the cart. Test: + is disabled at the stock.'],
 ['Cart','SAVE10 works under $50.','The minimum spend isn\'t checked. Test: with a $28 cart, SAVE10 is refused.'],
 ['Cart','Tax is worked out before the discount.','With a code, tax is 8.25% of the full subtotal. Test: tax = 8.25% of (subtotal − discount).'],
 ['Shop','Price sorting sorts text, not numbers.','"$109.00" comes before "$14.00". Test: read data-price on every card and check the order.'],
 ['Checkout','Express delivery counts weekends.','An express order on Friday arrives Sunday. Test: fix the clock to a Friday and check the express date is a weekday.']
];
const ACCTS=[['ava@mart.test','Ava Brooks','Regular. Cart has 2 mugs and earbuds. Orders: LM-104812 (delivered 12 days ago, can return), LM-104826 (shipped).'],['ben@mart.test','Ben Ortiz · Plus','Free standard shipping, cheaper express. LM-104790 was delivered 45 days ago (too late to return).'],['cara@mart.test','Cara Diaz','New. No address, no card, no orders: WELCOME15 works.']];

function renderGuide(){
 const g=$('#guide');g.hidden=!P.guide;document.body.classList.toggle('gopen',P.guide);$('#guideBtn').classList.toggle('on',P.guide);$('#guideBtn').setAttribute('aria-expanded',P.guide);
 const tabs=[['screen','This screen'],['scen','Scenarios'],['accts','Test data'],['bugs','Bug hunt']];
 $('#gtabs').innerHTML=tabs.map(([k,l])=>`<button role="tab" data-tab="${k}" data-testid="guide-tab-${k}" aria-selected="${P.tab===k}">${l}</button>`).join('');
 const s=G[route];let h='';
 if(P.tab==='screen'){$('#gTitle').textContent='Guide · '+s.t;
  h=`<h3>Shopping basics</h3>${s.terms.map(([a,b])=>`<div class="term"><b>${a}</b>${esc(b)}</div>`).join('')}<h3>Testing tips</h3><ul>${s.tips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>Locators (data-testid)</h3>${s.loc.map(([a,b])=>`<div class="loc"><code>${a}</code><span>${b}</span></div>`).join('')}<h3>Playwright example</h3><pre>${esc(s.code)}</pre>`}
 if(P.tab==='scen'){$('#gTitle').textContent='Guide · Scenarios';const n=SCEN.filter((x,i)=>P.scen[i]).length;
  h=`<p class="prog" data-testid="scen-progress">${n} of ${SCEN.length} automated. Tick one when your test passes.</p>${SCEN.map(([l,t],i)=>`<label class="sc"><input type="checkbox" data-scen="${i}" ${P.scen[i]?'checked':''}><span>${t}<span class="lv ${l}">${{e:'Easy',m:'Medium',h:'Hard'}[l]}</span></span></label>`).join('')}`}
 if(P.tab==='accts'){$('#gTitle').textContent='Guide · Test data';
  h=`<h3>Accounts (password Mart@123)</h3><div class="scroll"><table><tbody>${ACCTS.map(r=>`<tr><td><code>${r[0]}</code><br><b>${r[1]}</b><br><span class="hint" style="margin:0">${r[2]}</span></td></tr>`).join('')}</tbody></table></div>
  <h3>Promo codes</h3><div class="scroll"><table><tbody>${Object.entries(COUPONS).map(([k,c])=>`<tr><td><code>${k}</code></td><td>${c.label}</td></tr>`).join('')}</tbody></table></div>
  <h3>Test cards</h3><div class="scroll"><table><tbody><tr><td><code>4242 4242 4242 4242</code></td><td>Works</td></tr><tr><td><code>4000 0000 0000 0002</code></td><td>Declined</td></tr><tr><td><code>4000 0000 0000 9995</code></td><td>Insufficient funds</td></tr></tbody></table></div>
  <h3>Inventory (lab)</h3><p class="hint" style="margin:0 0 8px">Change the shop while a test runs, like a real store would.</p><div class="row"><button class="btn sm" id="labSellOut" data-testid="lab-sell-out">Sell out Wireless earbuds</button><button class="btn sm" id="labPrice" data-testid="lab-price-up">Raise Ceramic mug to $16</button></div>
  <h3>Network</h3><div class="netsel" role="radiogroup" aria-label="Network">${[['normal','Normal','Requests take 0.4 s.'],['slow','Slow','Requests take 2.5 s.'],['fail','Errors','Every request fails with a 500 error.']].map(([k,l,d])=>`<label><input type="radio" name="net" value="${k}" data-testid="lab-net-${k}" ${P.net===k?'checked':''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
  <h3>Rules in this lab</h3><ul><li>Tax 8.25% on (subtotal − discount). Standard shipping $5.99, free from $75 after discount. Express $14.99 ($9.99 for Plus).</li><li>Max 10 of an item per order, and never more than the stock.</li><li>Dispatch before 2 pm on a weekday, else next weekday. Standard 5 business days, express 2.</li><li>Orders: Packed 1 min, Shipped 3 min, Out for delivery 6 min, Delivered 10 min after placing. Return refunds after 1 min.</li><li>Reset data puts everything back. Ticked scenarios are kept.</li></ul>`}
 if(P.tab==='bugs'){$('#gTitle').textContent='Guide · Bug hunt';const n=BUGS.filter((x,i)=>P.found[i]).length;
  h=`<p class="prog">${P.bug?'<b style="color:var(--danger)">Bug hunt is on.</b> 5 bugs are planted.':'Bug hunt is off, so the app works correctly. Turn it on in the toolbar to plant 5 bugs.'} Found ${n} of 5.</p>${BUGS.map(([w,t,x],i)=>`<div class="bug"><div class="where">Bug ${i+1} · ${w}</div><label class="sc" style="border:0;padding:4px 0"><input type="checkbox" data-found="${i}" ${P.found[i]?'checked':''}><span>I found it</span></label><details><summary>Reveal</summary><p style="margin-top:6px"><b>${esc(t)}</b></p><p class="hint">${esc(x)}</p></details></div>`).join('')}`}
 $('#gbody').innerHTML=h;
 const sell=$('#labSellOut');if(sell)sell.onclick=()=>{inv('p15').stock=0;save();toast('Wireless earbuds are now sold out');render()};
 const pr=$('#labPrice');if(pr)pr.onclick=()=>{inv('p9').price=1600;save();toast('Ceramic mug now costs $16.00');render()};
 const np=$('#netPill');np.hidden=P.net==='normal';np.textContent=P.net==='slow'?'Slow network':'Errors on';np.className='netpill'+(P.net==='slow'?' slow':'');
}

/* ---------- lab controls ---------- */
$('#guideBtn').onclick=()=>{P.guide=!P.guide;renderGuide();save()};
$('#guideClose').onclick=()=>{P.guide=false;renderGuide();save()};
$('#bugHuntBtn').onclick=()=>{P.bug=!P.bug;$('#bugHuntBtn').setAttribute('aria-checked',P.bug);toast(P.bug?'Bug hunt on: 5 bugs planted':'Bug hunt off');render()};
$('#resetBtn').onclick=()=>{D=seed();coupon=null;ck={step:1,ship:'standard'};pSize=null;pQty=1;pRate=0;ordF='all';ordQ='';priceNotes=[];closeModal();toast('Data reset');save();history.replaceState(null,'','#shop');resolve()};
$('#gtabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){P.tab=b.dataset.tab;renderGuide();save()}};
$('#gbody').onchange=e=>{const t=e.target;if(t.dataset.scen!=null)P.scen[t.dataset.scen]=t.checked;if(t.dataset.found!=null)P.found[t.dataset.found]=t.checked;
 if(t.name==='net'){P.net=t.value;toast('Network: '+t.parentElement.querySelector('b').textContent)}
 renderGuide();save()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#veil').hidden)closeModal()});
$('#veil').onclick=e=>{if(e.target.id==='veil')closeModal()};
addEventListener('hashchange',resolve);

$('#bugHuntBtn').setAttribute('aria-checked',P.bug);
if(matchMedia('(max-width:1099px)').matches)P.guide=false;
resolve();
})();
