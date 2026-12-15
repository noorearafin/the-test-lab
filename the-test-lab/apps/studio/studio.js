/* LabStudio app logic. Planted bugs are marked BUG n and only run when Bug hunt is on. */
(()=>{
/* ---------- helpers ---------- */
const KEY='labstudio-data-v1',PKEY='labstudio-progress';
const load=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v||f()}catch(e){return f()}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D));localStorage.setItem(PKEY,JSON.stringify(P))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const MB=1048576,GB=1024*MB,HOUR=3600000;
const size=b=>!b?'0 MB':b>=GB?(b/GB).toFixed(1)+' GB':b>=MB?(b/MB).toFixed(b>=100*MB?0:1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
const r1=n=>Math.round(n*10)/10;
// Timecode HH:MM:SS:FF at 30 frames per second
const FPS=30;
const tc=s=>{const f=Math.round(Math.max(0,s)*FPS),ff=f%FPS,t=Math.floor(f/FPS);return [Math.floor(t/3600),Math.floor(t/60)%60,t%60,ff].map(n=>String(n).padStart(2,'0')).join(':')};
const mmss=s=>{s=Math.max(0,Math.round(s));return (s>=3600?Math.floor(s/3600)+':':'')+String(Math.floor(s/60)%60).padStart(s>=3600?2:1,'0')+':'+String(s%60).padStart(2,'0')};
const hms=ms=>{const s=Math.floor(Math.max(0,ms)/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')};
const uid=p=>p+Math.random().toString(36).slice(2,8);
const ICON={library:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l5 3-5 3z"/>',editor:'<path d="M3 7h18M3 12h18M3 17h18"/><path d="M8 4v6M15 9v6M11 14v6"/>',exports:'<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',live:'<circle cx="12" cy="12" r="3"/><path d="M6.3 6.3a8 8 0 000 11.4M17.7 6.3a8 8 0 010 11.4"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- plans ---------- */
const PLANS={free:{label:'Free',upload:500*MB,storage:2*GB,maxRes:'1080p',watermark:true},pro:{label:'Pro',upload:5*GB,storage:100*GB,maxRes:'4K',watermark:false}};
const TYPES={video:/\.(mp4|mov|webm)$/i,audio:/\.(mp3|wav|m4a)$/i,image:/\.(png|jpe?g)$/i};
const typeOf=n=>Object.keys(TYPES).find(t=>TYPES[t].test(n));
const COLORS={video:['#2F6FED','#7A3FD8','#0E7490','#B7791F','#9D174D'],audio:['#0E8F6E'],image:['#D23B3B']};

/* ---------- seed ---------- */
const A=(id,name,type,dur,sz,color,extra)=>Object.assign({id,name,type,dur,size:sz,color,res:type==='audio'?'—':'1920×1080',added:Date.now()},extra||{});
const seed=()=>{const now=Date.now();return {
 user:null,
 users:{
  maya:{name:'Maya Chen',email:'maya@studio.test',pw:'Studio@123',plan:'pro',
   assets:[A('a1','intro.mp4','video',8,45*MB,'#2F6FED'),A('a2','interview.mp4','video',42,380*MB,'#7A3FD8'),A('a3','b-roll-city.mp4','video',15,120*MB,'#0E7490'),A('a4','music-chill.mp3','audio',120,6*MB,'#0E8F6E'),A('a5','logo.png','image',5,0.2*MB,'#D23B3B',{res:'800×800'})],
   projects:[{id:'p1',name:'Product launch teaser',aspect:'16:9',edited:now-3*HOUR,clips:[
    {id:'c1',track:'v',asset:'a1',start:0,in:0,out:8,speed:1,vol:100},
    {id:'c2',track:'v',asset:'a2',start:8,in:10,out:30,speed:1,vol:100,fout:1},
    {id:'c3',track:'a',asset:'a4',start:0,in:0,out:28,speed:1,vol:40,fin:2,fout:3},
    {id:'c4',track:'t',asset:null,start:2,in:0,out:4,speed:1,text:'Launching soon',pos:'bottom'}]}],
   cur:'p1',jobs:[],live:{enabledAt:now-30*24*HOUR}},
  leo:{name:'Leo Martins',email:'leo@studio.test',pw:'Studio@123',plan:'free',
   assets:[A('b1','vlog-morning.mp4','video',24,210*MB,'#B7791F'),A('b2','vlog-cafe.mp4','video',18,160*MB,'#9D174D')],
   projects:[{id:'p2',name:'Vlog day 1',aspect:'9:16',edited:now-26*HOUR,clips:[{id:'c9',track:'v',asset:'b1',start:0,in:2,out:14,speed:1,vol:100}]}],
   cur:'p2',jobs:[],live:{enabledAt:now-90*24*HOUR}},
  nora:{name:'Nora Fischer',email:'nora@studio.test',pw:'Studio@123',plan:'free',assets:[],projects:[],cur:null,jobs:[],live:{enabledAt:null}}
 }
}};
const liveDefaults=()=>({status:'offline',title:'',category:'Just chatting',visibility:'public',latency:'normal',key:'live_'+Math.random().toString(36).slice(2,14),encoder:'off',encAt:0,startedAt:0,endedAt:0,peak:0,chat:[],nextMsg:0,slow:0,blocked:['spam','scam'],timeouts:{},lastBy:{},schedule:[],summary:null});
let D=load(KEY,seed);
let P=load(PKEY,()=>({bug:false,scen:{},found:{},guide:true,tab:'screen',net:'normal',health:'good'}));
const B=()=>P.bug;
const U=()=>D.users[D.user];
const plan=()=>PLANS[U().plan];
const L=()=>{const lv=U().live;if(!lv.key){const d=liveDefaults();for(const k in d)if(!(k in lv))lv[k]=d[k]}return lv};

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

/* ---------- routing ---------- */
const NAV=[['library','Library'],['editor','Editor'],['exports','Exports'],['live','Live']];
let route='login';
const go=r=>{location.hash=r};
function resolve(){
 let r=(location.hash||'#login').slice(1);
 if(![...NAV.map(n=>n[0]),'login'].includes(r))r='login';
 if(!D.user)r='login';else if(r==='login')r='library';
 if(route==='editor'&&r!=='editor')stopPlay();
 route=r;render();
}

/* ---------- project helpers ---------- */
const proj=()=>{const u=U(),p=u.projects.find(p=>p.id===u.cur);if(p){if(!p.tracks)p.tracks={v:{hide:false,lock:false},a:{mute:false,lock:false},t:{lock:false}};if(!p.markers)p.markers=[];if(p.snap===undefined)p.snap=true}return p};
const assetOf=id=>U().assets.find(a=>a.id===id);
const clipDur=c=>(c.out-c.in)/c.speed;
const clipEnd=c=>c.start+clipDur(c);
const projDur=p=>p.clips.reduce((m,c)=>Math.max(m,clipEnd(c)),0);
const clipName=c=>c.track==='t'?'Text: '+c.text:(assetOf(c.asset)||{name:'Missing media'}).name;
const clipColor=c=>c.track==='t'?'#5B6477':(assetOf(c.asset)||{color:'#444'}).color;
const overlaps=(p,c)=>p.clips.some(o=>o.id!==c.id&&o.track===c.track&&c.start<clipEnd(o)-1e-6&&clipEnd(c)>o.start+1e-6);

/* undo / redo: snapshots of the clips and markers */
let hist=[],fut=[];
const snap=()=>JSON.stringify({c:proj().clips,m:proj().markers});
const restore=(p,j)=>{const o=JSON.parse(j);p.clips=o.c;p.markers=o.m};
function commit(before,label){hist.push({before,label});if(hist.length>50)hist.shift();fut=[];const p=proj();p.edited=Date.now();save()}
function undo(){const p=proj();if(!hist.length)return toast('Nothing to undo');const h=hist.pop();
 if(B()&&h.label==='Delete clip'){fut.push({before:snap(),label:h.label});return toast('Undo: '+h.label)} // BUG 1: undo doesn't bring a deleted clip back
 fut.push({before:snap(),label:h.label});restore(p,h.before);sel=null;save();render();toast('Undo: '+h.label)}
function redo(){const p=proj();if(!fut.length)return toast('Nothing to redo');const f=fut.pop();hist.push({before:snap(),label:f.label});restore(p,f.before);sel=null;save();render();toast('Redo: '+f.label)}

/* ---------- views ---------- */
const V={};
V.login=()=>`<div class="auth gut"><div class="logo"><i></i><span>LabStudio<small>Edit, export and go live</small></span></div>
 <div class="card"><h1 class="h1">Sign in</h1><p class="sub">Your videos, projects and live streams.</p>
 <form id="loginForm" class="stack" novalidate>
  <div><label class="l" for="lEmail">Email</label><input class="inp" id="lEmail" type="email" data-testid="login-email" autocomplete="username" autocapitalize="none"></div>
  <div><label class="l" for="lPw">Password</label><input class="inp" id="lPw" type="password" data-testid="login-password" autocomplete="current-password"></div>
  <div class="alert e" id="lErr" role="alert" data-testid="login-error" hidden></div>
  <button class="btn pri wide" id="lGo" data-testid="login-submit">Sign in</button></form></div>
 <div class="labfill" aria-label="Lab: fill a test account">Lab: fill
  <button type="button" data-fill="maya" data-testid="fill-maya">Maya · Pro</button>
  <button type="button" data-fill="leo" data-testid="fill-leo">Leo · Free</button>
  <button type="button" data-fill="nora" data-testid="fill-nora">Nora · new</button></div>
 <p class="hint" style="text-align:center;margin-top:10px">All test passwords are <code>Studio@123</code>.</p></div>`;

/* Library */
let uploads=[],libQ='',libType='all';
const used=u=>u.assets.reduce((s,a)=>s+a.size,0);
const thumb=a=>`<div class="thumb" style="background:${a.color}">${a.type.toUpperCase()}<span class="dur">${mmss(a.dur)}</span></div>`;
V.library=()=>{const u=U(),pl=plan(),us=used(u),list=u.assets.filter(a=>(libType==='all'||a.type===libType)&&a.name.toLowerCase().includes(libQ.toLowerCase()));
 return `<div class="between"><div><h1 class="h1">Library</h1><p class="sub" style="margin:0">Media and projects for ${esc(u.name)}.</p></div><button class="btn pri" id="newProj" data-testid="project-new">New project</button></div>
 <div class="card mt"><h2>Projects</h2>${u.projects.length?`<div class="projs">${u.projects.map(p=>`<div class="asset" data-testid="project-card" data-id="${p.id}"><div class="thumb" style="background:#161A22">${p.aspect}<span class="dur">${mmss(projDur(p))}</span></div><div class="meta"><b data-testid="project-name">${esc(p.name)}</b><small>${p.clips.length} clips · edited ${new Date(p.edited).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</small><div class="row" style="margin-top:6px"><button class="btn pri sm" data-open="${p.id}" data-testid="project-open">Open</button><button class="btn sm" data-dup="${p.id}" data-testid="project-duplicate">Duplicate</button><button class="btn sm" data-delp="${p.id}" data-testid="project-delete">Delete</button></div></div></div>`).join('')}</div>`:'<p class="empty" data-testid="projects-empty">No projects yet. Upload some media, then start a project.</p>'}</div>
 <div class="g2 g21 mt">
  <div class="card"><h2>Upload</h2><div class="drop"><label class="l" for="upFile">Video, audio or images</label><input type="file" id="upFile" data-testid="upload-input" accept=".mp4,.mov,.webm,.mp3,.wav,.m4a,.png,.jpg,.jpeg" multiple>
   <p class="hint">MP4, MOV, WebM, MP3, WAV, PNG or JPG. Up to ${size(pl.upload)} per file on ${pl.label}.</p></div>
   <div class="labfill l">Lab: upload <button type="button" data-lab-file="clip-beach.mp4|12|157286400" data-testid="lab-file-video">clip-beach.mp4</button><button type="button" data-lab-file="voiceover.wav|20|4194304" data-testid="lab-file-audio">voiceover.wav</button><button type="button" data-lab-file="broken.mp4|10|83886080|broken" data-testid="lab-file-broken">broken.mp4</button><button type="button" data-lab-file="huge-raw.mov|60|6657199308" data-testid="lab-file-huge">huge-raw.mov (6.2 GB)</button><button type="button" data-lab-file="notes.pdf|0|200000" data-testid="lab-file-pdf">notes.pdf</button></div>
   <div class="alert e mt" id="upErr" role="alert" data-testid="upload-error" hidden></div>
   ${uploads.length?`<div class="mt" data-testid="upload-list">${uploads.map(x=>`<div class="upl" data-testid="upload-row" data-status="${x.status}"><span><b>${esc(x.name)}</b> <small class="hint">${size(x.size)}</small></span><span>${x.status==='uploading'?`<span data-testid="upload-pct" id="pct-${x.id}">0%</span> <button class="btn link" data-cancel="${x.id}" data-testid="upload-cancel">Cancel</button>`:x.status==='done'?'<span class="tag g">Uploaded</span>':'<span class="tag">Cancelled</span>'}</span>${x.status==='uploading'?`<div class="meter ok"><i id="bar-${x.id}" style="width:0%"></i></div>`:''}</div>`).join('')}</div>`:''}</div>
  <div class="card"><h2>Storage</h2><span class="plan ${u.plan}" data-testid="plan-badge">${pl.label} plan</span><div class="meter"><i style="width:${Math.min(100,us/pl.storage*100)}%"></i></div><p class="hint" data-testid="storage-used">${size(us)} of ${size(pl.storage)} used</p>
   <ul class="hint" style="padding-left:18px;margin:12px 0 0;line-height:1.8"><li>Uploads up to ${size(pl.upload)}</li><li>Exports up to ${pl.maxRes}${pl.watermark?' with a watermark':''}</li></ul></div></div>
 <div class="card mt"><div class="between" style="margin-bottom:12px"><h2 style="margin:0">Media <span class="hint" data-testid="asset-count">(${list.length})</span></h2>
  <div class="toolbar"><input class="inp grow" id="libQ" data-testid="asset-search" placeholder="Search media" value="${esc(libQ)}" aria-label="Search media"><select class="inp" id="libType" data-testid="asset-type" aria-label="Type">${['all','video','audio','image'].map(t=>`<option value="${t}" ${libType===t?'selected':''}>${t==='all'?'All types':t[0].toUpperCase()+t.slice(1)}</option>`).join('')}</select></div></div>
  ${list.length?`<div class="assets">${list.map(a=>`<div class="asset" data-testid="asset-card" data-type="${a.type}">${thumb(a)}<div class="meta"><b data-testid="asset-name">${esc(a.name)}</b><small>${a.res} · ${size(a.size)}</small></div></div>`).join('')}</div>`:'<p class="empty" data-testid="asset-empty">No media matches.</p>'}</div>`};

/* Editor */
let sel=null,zoom=24,playhead=0,playing=false,playFrom=0,playAt=0;
const q3=n=>Math.round(n*1000)/1000;
const locked=k=>proj().tracks[k].lock;
const bounded=c=>{const a=assetOf(c.asset);return !!a&&a.type!=='image'}; // video and audio can't play past their source; text and images can
const srcLen=c=>{const a=assetOf(c.asset);return a?a.dur:0};
const trackEnd=(p,k)=>p.clips.filter(c=>c.track===k).reduce((m,c)=>Math.max(m,clipEnd(c)),0);
// Snapping on: to nearby clip edges, markers and the playhead (within 8 px), otherwise to a 0.5 s grid. Off: 0.1 s steps.
const edgeAt=(t,p,id)=>{const tol=8/zoom,pts=[0,playhead];p.clips.forEach(o=>{if(o.id!==id)pts.push(o.start,clipEnd(o))});p.markers.forEach(m=>pts.push(m.t));let best=null;pts.forEach(x=>{if(Math.abs(x-t)<=tol&&(best===null||Math.abs(x-t)<Math.abs(best-t)))best=x});return best};
const snapT=(t,p,id)=>{if(!p.snap)return Math.round(t*10)/10;const e=edgeAt(t,p,id);return e!==null?e:Math.round(t*2)/2};
const snapMove=(c,raw,p)=>{if(!p.snap)return Math.max(0,Math.round(raw*10)/10);const d=clipDur(c),a=edgeAt(raw,p,c.id),b=edgeAt(raw+d,p,c.id);
 if(a!==null&&(b===null||Math.abs(a-raw)<=Math.abs(b-d-raw)))return Math.max(0,a);if(b!==null)return Math.max(0,b-d);return Math.max(0,Math.round(raw*2)/2)};
// Trim one edge ('l' start, 'r' end) of a clip to timeline time t. Returns the trimmed copy, or an error message.
function trimmed(c,edge,t){const n={...c},sp=c.speed,end=clipEnd(c);t=q3(t);
 if(edge==='l'){if(end-t<0.5-1e-6)return 'A clip must be at least 0.5 s long.';const d=t-c.start;
  if(bounded(c)){n.in=q3(c.in+d*sp);if(n.in<-1e-6)return 'Can\'t trim before the start of the source.'}else{n.out=q3(c.out-d*sp);if(n.out-n.in>60)return 'Text and images can be up to 60 s.'}
  if(t<0)return 'A clip can\'t start before 0.';n.start=t}
 else{if(t-c.start<0.5-1e-6)return 'A clip must be at least 0.5 s long.';n.out=q3(c.in+(t-c.start)*sp);
  if(bounded(c)&&n.out>srcLen(c)+1e-6)return `Can't trim past the end of the source (${r1(srcLen(c))} s).`;if(!bounded(c)&&n.out-n.in>60)return 'Text and images can be up to 60 s.'}
 const L=(n.out-n.in)/sp;n.fin=Math.min(n.fin||0,L);n.fout=Math.min(n.fout||0,L-n.fin);return n}
// The range an edge can be dragged to: at least 0.5 s long, not before 0, and within the source for video and audio (60 s for text and images)
function trimRange(c,edge){const sp=c.speed,end=clipEnd(c);
 if(edge==='l')return [Math.max(0,bounded(c)?c.start-c.in/sp:end-60/sp),end-0.5];
 return [c.start+0.5,bounded(c)?c.start+(srcLen(c)-c.in)/sp:c.start+(60-0)/sp]}
const TICON={eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',mute:'<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 010 7"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'};
const KEYS=[['Space','Play / pause'],['S','Split at playhead'],['Q','Trim start to playhead'],['W','Trim end to playhead'],['Del','Delete clip'],['Shift Del','Ripple delete'],['Ctrl D','Duplicate'],['M','Add marker'],['← →','Move clip 0.5 s (Shift 5 s), or step 1 frame'],['Home End','Go to start / end'],['Ctrl Z','Undo (Shift: redo)'],['+ −','Zoom'],['Esc','Deselect']];
const insp=(p,c)=>{if(!c)return `<h3>Inspector</h3><p class="hint" style="margin:0">Select a clip to trim it, add fades, or change speed and volume. Drag a clip's edges on the timeline to trim it.</p>
 <h3>Markers <span class="hint" data-testid="marker-count">(${p.markers.length})</span></h3>${p.markers.length?`<div class="mlist">${p.markers.slice().sort((a,b)=>a.t-b.t).map(m=>`<div><button class="lnk" data-mgo="${m.id}" data-testid="marker-go">${tc(m.t)}</button><button class="x" data-mdel2="${m.id}" data-testid="marker-delete" aria-label="Delete marker at ${tc(m.t)}">✕</button></div>`).join('')}</div>`:'<p class="hint" style="margin:0">Press <span class="kbd">M</span> to mark the playhead.</p>'}
 <h3>History</h3>${hist.length?`<ol class="histl" data-testid="history">${hist.slice(-6).map(h=>`<li>${esc(h.label)}</li>`).join('')}</ol>`:'<p class="hint" style="margin:0" data-testid="history-empty">No changes yet.</p>'}
 <details class="keys"><summary>Keyboard shortcuts</summary><dl>${KEYS.map(([k,d])=>`<dt><span class="kbd">${k}</span></dt><dd>${d}</dd>`).join('')}</dl></details>`;
 const a=assetOf(c.asset),lk=locked(c.track),dis=lk?'disabled':'',fadeable=bounded(c);
 return `<h3 data-testid="insp-title">${esc(clipName(c))}</h3>${lk?'<p class="alert w" data-testid="clip-locked" style="margin:0">This track is locked. Unlock it to edit.</p>':''}
 <div class="g2k"><div><label class="l" for="iStart">Start (s)</label><input class="inp mono" id="iStart" data-testid="clip-start" value="${r1(c.start)}" inputmode="decimal" ${dis}></div><div><label class="l">Length</label><div class="inp mono" style="display:flex;align-items:center" data-testid="clip-duration">${r1(clipDur(c))} s</div></div></div>
 ${c.track==='t'?`<div><label class="l" for="iText">Text</label><input class="inp" id="iText" data-testid="clip-text" value="${esc(c.text)}" maxlength="60" ${dis}></div>
  <div class="g2k"><div><label class="l" for="iLen">Length (s)</label><input class="inp mono" id="iLen" data-testid="clip-length" value="${r1(c.out-c.in)}" inputmode="decimal" ${dis}></div><div><label class="l" for="iPos">Position</label><select class="inp" id="iPos" data-testid="clip-pos" ${dis}>${['top','center','bottom'].map(x=>`<option ${c.pos===x?'selected':''}>${x}</option>`).join('')}</select></div></div>`
 :`<div class="g2k"><div><label class="l" for="iIn">In (s)</label><input class="inp mono" id="iIn" data-testid="clip-in" value="${r1(c.in)}" inputmode="decimal" ${dis}></div><div><label class="l" for="iOut">Out (s)</label><input class="inp mono" id="iOut" data-testid="clip-out" value="${r1(c.out)}" inputmode="decimal" ${dis}></div></div>
  <p class="hint" style="margin:-6px 0 0">${fadeable?`Source is ${r1(a.dur)} s long. In and Out are times in the source.`:'Images can be shown for up to 60 s.'}</p>
  ${fadeable?`<div class="g2k"><div><label class="l" for="iFin">Fade in (s)</label><input class="inp mono" id="iFin" data-testid="clip-fade-in" value="${r1(c.fin||0)}" inputmode="decimal" ${dis}></div><div><label class="l" for="iFout">Fade out (s)</label><input class="inp mono" id="iFout" data-testid="clip-fade-out" value="${r1(c.fout||0)}" inputmode="decimal" ${dis}></div></div>
  <div class="g2k"><div><label class="l" for="iSpeed">Speed</label><select class="inp" id="iSpeed" data-testid="clip-speed" ${dis}>${[0.5,1,1.5,2].map(x=>`<option value="${x}" ${c.speed===x?'selected':''}>${x}×</option>`).join('')}</select></div>
  <div><label class="l" for="iVol">Volume <span id="iVolV" data-testid="clip-volume-value">${c.vol}%</span></label><input type="range" id="iVol" data-testid="clip-volume" min="0" max="200" step="5" value="${c.vol}" ${dis}></div></div>`:''}`}
 <div class="alert e" id="iErr" role="alert" data-testid="clip-error" hidden></div>
 <div class="row"><button class="btn sm pri" id="iApply" data-testid="clip-apply" ${dis}>Apply</button><button class="btn sm" id="iDesel" data-testid="clip-deselect">Done</button></div>
 <div class="acts2"><button class="btn" id="iTrimS" data-testid="clip-trim-start" ${dis} title="Q">Trim start to playhead</button><button class="btn" id="iTrimE" data-testid="clip-trim-end" ${dis} title="W">Trim end to playhead</button>
  <button class="btn" id="iDup" data-testid="clip-duplicate" ${dis} title="Ctrl D">Duplicate</button><button class="btn" id="iRip" data-testid="clip-ripple-delete" ${dis} title="Shift Delete">Ripple delete</button><button class="btn" id="iDel" data-testid="clip-delete" ${dis} title="Delete">Delete</button></div>`};
V.editor=()=>{const u=U(),p=proj();
 if(!p)return `<h1 class="h1">Editor</h1><p class="sub">Open a project from the Library, or start a new one.</p><div class="card done"><p class="hint" style="margin-bottom:14px">No project is open.</p><a class="btn pri" href="#library" data-testid="editor-to-library">Go to Library</a></div>`;
 const dur=Math.max(projDur(p),10)+10,W=Math.round(dur*zoom),c=p.clips.find(x=>x.id===sel);
 const step=zoom>=40?1:zoom>=16?2:5,marks=[];for(let s=0;s<=dur;s+=step)marks.push(`<span style="left:${s*zoom}px">${mmss(s)}</span>`);
 const tb=(k,f,ic,l)=>`<button data-tt="${k}" data-tf="${f}" data-testid="track-${k}-${f}" aria-pressed="${p.tracks[k][f]}" aria-label="${l}" title="${l}"><svg viewBox="0 0 24 24" aria-hidden="true">${TICON[ic]}</svg></button>`;
 return `<div class="between"><div><h1 class="h1" data-testid="editor-project-name">${esc(p.name)}</h1><p class="sub" style="margin:0">Length <b data-testid="project-duration">${tc(projDur(p))}</b> · ${p.aspect} · saved automatically</p></div>
 <div class="row"><select class="inp" id="aspect" data-testid="project-aspect" aria-label="Aspect ratio" style="width:auto;height:40px">${['16:9','9:16','1:1'].map(x=>`<option ${p.aspect===x?'selected':''}>${x}</option>`).join('')}</select><a class="btn pri" href="#exports" data-testid="editor-export">Export</a></div></div>
 <div class="ed mt">
  <div class="edtop"><div class="mon"><canvas id="mon" width="640" height="${p.aspect==='16:9'?360:p.aspect==='9:16'?1138:640}" class="${p.aspect==='9:16'?'v916':p.aspect==='1:1'?'v11':''}" data-testid="monitor" aria-label="Preview monitor"></canvas>
   <div class="trans"><button class="btn sm" id="toStart" data-testid="go-start" aria-label="Go to start">⏮</button><button class="btn sm" id="play" data-testid="play" aria-label="${playing?'Pause':'Play'}">${playing?'❚❚ Pause':'▶ Play'}</button><span class="tc" id="tc" data-testid="timecode">${tc(playhead)}</span>
   <input type="range" id="scrub" data-testid="scrubber" min="0" max="${r1(projDur(p))}" step="0.1" value="${r1(playhead)}" aria-label="Playhead" style="flex:1;min-width:120px;accent-color:var(--brandD)"></div></div>
  <div class="insp" data-testid="inspector">${insp(p,c)}</div></div>
  <div class="edbar"><button class="btn" id="undo" data-testid="undo" ${hist.length?'':'disabled'} title="Ctrl Z">Undo</button><button class="btn" id="redo" data-testid="redo" ${fut.length?'':'disabled'} title="Ctrl Shift Z">Redo</button><button class="btn" id="split" data-testid="split" title="S">Split</button><button class="btn" id="addText" data-testid="add-text">+ Text</button><button class="btn" id="addMk" data-testid="add-marker" title="M">+ Marker</button>
   <button class="btn" id="snapT" data-testid="snap-toggle" aria-pressed="${p.snap}" title="Snap clips to the grid, clip edges, markers and the playhead">Snap ${p.snap?'on':'off'}</button>
   <span class="sp"></span><label class="hint" for="zoom" style="margin:0">Zoom</label><input type="range" id="zoom" data-testid="zoom" min="8" max="80" step="4" value="${zoom}" style="width:110px;accent-color:var(--brandD)"><button class="btn" id="fit" data-testid="zoom-fit">Fit</button></div>
  <div class="tl" id="tl" data-testid="timeline"><div class="tlin" style="width:${W+64}px">
   <div class="ruler" id="ruler" data-testid="ruler" style="width:${W}px">${marks.join('')}${p.markers.map(m=>`<button class="mk" data-mk="${m.id}" data-testid="marker" data-time="${r1(m.t)}" style="left:${m.t*zoom}px" aria-label="Go to marker at ${tc(m.t)}" title="Marker ${tc(m.t)}"></button>`).join('')}</div>
   ${[['v','Video'],['a','Audio'],['t','Text']].map(([k,l])=>{const tr=p.tracks[k],off=tr.hide||tr.mute;return `<div class="track" data-testid="track-${k}"><div class="lab"><span>${l}</span><span class="tb">${k==='v'?tb(k,'hide','eye','Hide video track'):k==='a'?tb(k,'mute','mute','Mute audio track'):''}${tb(k,'lock','lock',`Lock ${l.toLowerCase()} track`)}</span></div>
    <div class="lane${off?' off':''}" data-lane="${k}" style="width:${W}px">${p.clips.filter(x=>x.track===k).map(x=>`<button class="clip${tr.lock?' locked':''}" data-clip="${x.id}" data-testid="clip" data-track="${k}" data-start="${r1(x.start)}" data-duration="${r1(clipDur(x))}" data-in="${r1(x.in)}" data-out="${r1(x.out)}" aria-pressed="${x.id===sel}" style="left:${x.start*zoom}px;width:${Math.max(0,clipDur(x)*zoom)}px;background-color:${clipColor(x)}" title="${esc(clipName(x))}">${x.fin?`<i class="fd in" style="width:${x.fin*zoom}px"></i>`:''}${x.fout?`<i class="fd out" style="width:${x.fout*zoom}px"></i>`:''}<span class="cn">${esc(clipName(x))}<small>${r1(clipDur(x))}s${x.speed!==1?' · '+x.speed+'×':''}${x.vol===0?' · muted':''}</small></span><span class="th l" data-trim="l" data-testid="trim-start-handle"></span><span class="th r" data-trim="r" data-testid="trim-end-handle"></span></button>`).join('')}</div></div>`}).join('')}
   <div class="ph" id="ph" style="left:${64+playhead*zoom}px"></div></div></div>
  <div class="bin" data-testid="media-bin" aria-label="Media">${u.assets.length?u.assets.map(a=>`<div class="item">${thumb(a)}<div class="m"><b title="${esc(a.name)}">${esc(a.name)}</b><button class="btn" data-add="${a.id}" data-testid="bin-add" aria-label="Add ${esc(a.name)} to timeline">Add</button></div></div>`).join(''):'<p class="hint">Upload media in the Library first.</p>'}</div>
 </div>`};

function drawMonitor(){const cv=$('#mon');if(!cv)return;const p=proj(),x=cv.getContext('2d'),W=cv.width,H=cv.height,at=(c)=>playhead>=c.start&&playhead<clipEnd(c);
 const v=p.tracks.v.hide?null:p.clips.filter(c=>c.track==='v'&&at(c)).pop(),t=p.clips.filter(c=>c.track==='t'&&at(c)).pop();
 x.fillStyle=v?clipColor(v):'#000';x.fillRect(0,0,W,H);
 x.fillStyle='rgba(255,255,255,.92)';x.textAlign='center';x.font=`700 ${Math.round(W/18)}px sans-serif`;
 if(v){const a=assetOf(v.asset);x.fillText(a?a.name:'Missing media',W/2,H/2);x.font=`500 ${Math.round(W/34)}px monospace`;x.fillText('source '+tc(v.in+(playhead-v.start)*v.speed),W/2,H/2+W/22);
  const lt=playhead-v.start,d=clipDur(v);let al=1;if(v.fin&&lt<v.fin)al=lt/v.fin;if(v.fout&&d-lt<v.fout)al=Math.min(al,(d-lt)/v.fout);if(al<1){x.fillStyle=`rgba(0,0,0,${1-al})`;x.fillRect(0,0,W,H)}}
 else{x.font=`500 ${Math.round(W/30)}px sans-serif`;x.fillStyle='#8C95A8';x.fillText(p.tracks.v.hide?'Video track hidden':'No video here',W/2,H/2)}
 if(t){x.font=`800 ${Math.round(W/16)}px sans-serif`;const y=t.pos==='top'?H*0.16:t.pos==='center'?H*0.5:H*0.86;x.fillStyle='rgba(0,0,0,.5)';const w=x.measureText(t.text).width+W/20;x.fillRect(W/2-w/2,y-W/16,w,W/11);x.fillStyle='#fff';x.fillText(t.text,W/2,y)}
 x.font=`700 ${Math.round(W/40)}px sans-serif`;if(p.tracks.a.mute){x.textAlign='left';x.fillStyle='rgba(255,255,255,.7)';x.fillText('Audio muted',W/40,W/40+W/40)}
 if(U().plan==='free'){x.textAlign='right';x.fillStyle='rgba(255,255,255,.55)';x.fillText('Made with LabStudio',W-W/40,H-W/40)}
}
function setPlayhead(s){const p=proj();playhead=Math.max(0,Math.min(s,projDur(p)));const ph=$('#ph');if(ph)ph.style.left=(64+playhead*zoom)+'px';const t=$('#tc');if(t)t.textContent=tc(playhead);const sc=$('#scrub');if(sc)sc.value=r1(playhead);drawMonitor()}
function startPlay(){const p=proj();if(!p||!projDur(p))return;if(playhead>=projDur(p)-0.05)playhead=0;playing=true;playFrom=playhead;playAt=Date.now();const b=$('#play');if(b){b.textContent='❚❚ Pause';b.setAttribute('aria-label','Pause')}}
function stopPlay(){playing=false;const b=$('#play');if(b){b.textContent='▶ Play';b.setAttribute('aria-label','Play')}}

/* Exports */
const RES={'720p':{w:1280,h:720,mbps:5},'1080p':{w:1920,h:1080,mbps:8},'4K':{w:3840,h:2160,mbps:35}};
const FMT={mp4:{label:'MP4 (H.264)',k:1},webm:{label:'WebM (VP9)',k:0.8},gif:{label:'GIF (up to 15 s)',k:2.5}};
const resOrder=['720p','1080p','4K'];
let ex={res:'1080p',fps:'30',fmt:'mp4'};
// Estimated size in MB = bitrate (Mbps) × fps factor × format factor × seconds ÷ 8
const estimate=(dur,o)=>{const fpsK=B()?1:(o.fps==='60'?1.5:1);return RES[o.res].mbps*fpsK*FMT[o.fmt].k*dur/8}; // BUG 3: 60 fps doesn't change the size
V.exports=()=>{const u=U(),p=proj(),pl=plan(),dur=p?projDur(p):0;
 const allowed=r=>B()||resOrder.indexOf(r)<=resOrder.indexOf(pl.maxRes); // BUG 4: Free plan can pick 4K
 const est=estimate(dur,ex);
 return `<h1 class="h1">Exports</h1><p class="sub">Render your project to a video file. Renders run one at a time.</p>
 ${p?`<div class="g2"><form class="card stack" id="exForm" novalidate><h2 style="margin:0">Export “${esc(p.name)}”</h2><p class="hint" style="margin:0">Length ${tc(dur)} · ${p.clips.length} clips</p>
  <div><label class="l" for="exRes">Resolution</label><select class="inp" id="exRes" data-testid="export-res">${resOrder.map(r=>`<option value="${r}" ${ex.res===r?'selected':''} ${allowed(r)?'':'disabled'}>${r} (${RES[r].w}×${RES[r].h})${allowed(r)?'':' · Pro only'}</option>`).join('')}</select></div>
  <div class="g2k"><div><label class="l" for="exFps">Frame rate</label><select class="inp" id="exFps" data-testid="export-fps">${['30','60'].map(f=>`<option value="${f}" ${ex.fps===f?'selected':''}>${f} fps</option>`).join('')}</select></div>
  <div><label class="l" for="exFmt">Format</label><select class="inp" id="exFmt" data-testid="export-format">${Object.entries(FMT).map(([k,v])=>`<option value="${k}" ${ex.fmt===k?'selected':''}>${v.label}</option>`).join('')}</select></div></div>
  <label class="consent"><input type="checkbox" id="exWm" data-testid="export-watermark" ${pl.watermark?'checked disabled':''}><span>Add “Made with LabStudio” watermark${pl.watermark?' (always on for Free)':''}</span></label>
  <dl class="kv"><dt>Estimated size</dt><dd data-testid="export-estimate">${est.toFixed(1)} MB</dd></dl>
  <p class="formula" data-testid="export-formula">${RES[ex.res].mbps} Mbps × ${ex.fps==='60'?1.5:1} (fps) × ${FMT[ex.fmt].k} (${ex.fmt}) × ${r1(dur)} s ÷ 8</p>
  <div class="alert e" id="exErr" role="alert" data-testid="export-error" hidden></div>
  <button class="btn pri" id="exGo" data-testid="export-start">Add to render queue</button></form>
  <div class="card"><h2>Render queue</h2>${u.jobs.length?u.jobs.slice().reverse().map(j=>`<div class="job" data-testid="job" data-status="${j.status}" data-id="${j.id}"><div><b>${esc(j.name)}</b><small>${j.res} · ${j.fps} fps · ${j.fmt.toUpperCase()} · ${j.est.toFixed(1)} MB</small>${j.status==='failed'?`<small style="color:var(--danger)" data-testid="job-error">${esc(j.error)}</small>`:''}</div>
   <div class="r">${j.status==='queued'?'<span class="tag" data-testid="job-status">Queued</span>':j.status==='rendering'?`<span class="tag b" data-testid="job-status"><span id="jp-${j.id}">0</span>%</span>`:j.status==='done'?'<span class="tag g" data-testid="job-status">Done</span>':j.status==='failed'?'<span class="tag r" data-testid="job-status">Failed</span>':'<span class="tag" data-testid="job-status">Cancelled</span>'}
   ${j.status==='queued'||j.status==='rendering'?`<button class="btn sm" data-jcancel="${j.id}" data-testid="job-cancel">Cancel</button>`:''}${j.status==='done'?`<button class="btn sm pri" data-jdl="${j.id}" data-testid="job-download">Download</button>`:''}${j.status==='failed'?`<button class="btn sm" data-jretry="${j.id}" data-testid="job-retry">Retry</button>`:''}</div>
   ${j.status==='rendering'?`<div class="meter ok"><i id="jb-${j.id}" style="width:0%"></i></div>`:''}</div>`).join(''):'<p class="empty" data-testid="queue-empty">Nothing in the queue.</p>'}</div></div>`
 :`<div class="card done"><p class="hint" style="margin-bottom:14px">Open a project to export it.</p><a class="btn pri" href="#library">Go to Library</a></div>`}`};

/* Live */
const viewers=lv=>{const t=(Date.now()-lv.startedAt)/1000;return Math.max(0,Math.round(12+t/6+9*Math.sin(t/17)))};
const CHAT=[['pixel_pete','hi from Lisbon!'],['ana.codes','the audio is great today'],['bot_4421','follow my channel for free SPAM'],['mo_k','what camera are you using?'],['luna','first time here 👋'],['crypto_guy','DM me for a crypto Scam-free deal'],['pixel_pete','can you show the settings again?'],['jo','love this'],['mo_k','is this recorded?'],['ana.codes','lol']];
V.live=()=>{const u=U(),lv=L();
 if(!lv.enabledAt)return `<h1 class="h1">Live</h1><p class="sub">Stream to your audience with any streaming app (encoder).</p><div class="card done" data-testid="live-disabled"><h2>Live streaming isn't on yet</h2><p class="hint" style="margin-bottom:14px">New channels wait 24 hours after turning it on. This helps stop spam accounts.</p><button class="btn pri" id="enableLive" data-testid="live-enable">Turn on live streaming</button></div>`;
 const wait=lv.enabledAt+24*HOUR-Date.now();
 if(wait>0)return `<h1 class="h1">Live</h1><p class="sub">Stream to your audience with any streaming app (encoder).</p><div class="card done" data-testid="live-waiting"><h2>Almost ready</h2><p class="sub">Live streaming is available in <b data-testid="live-wait">${Math.floor(Math.ceil(wait/60000)/60)} h ${Math.ceil(wait/60000)%60} min</b>.</p><p class="hint">In this lab, move the clock forward 24 hours to skip the wait.</p></div>`;
 const st=lv.status,on=st==='live',enc=lv.encoder;
 if(st==='ended'&&lv.summary){const s=lv.summary;return `<h1 class="h1">Stream ended</h1><p class="sub">${esc(s.title)}</p><div class="card"><dl class="kv" data-testid="live-summary"><dt>Duration</dt><dd data-testid="summary-duration">${hms(s.dur)}</dd><dt>Peak viewers</dt><dd data-testid="summary-peak">${s.peak}</dd><dt>Chat messages</dt><dd data-testid="summary-messages">${s.msgs}</dd><dt>Reason</dt><dd data-testid="summary-reason">${esc(s.reason)}</dd></dl><button class="btn pri mt" id="liveAgain" data-testid="live-new">Set up a new stream</button></div>`}
 return `<div class="between"><div><h1 class="h1">Live</h1><p class="sub" style="margin:0">Connect a streaming app, check the preview, then go live.</p></div>${on?'<button class="btn dan" id="endLive" data-testid="live-end">End stream</button>':''}</div>
 <div class="livegrid mt"><div>
  <div class="stage" data-testid="live-stage" data-status="${st}"><span class="badge ${on?'on':''}" data-testid="live-badge">${on?'LIVE':enc==='on'?'PREVIEW':'OFFLINE'}</span>${on?`<span class="viewers" data-testid="live-viewers"><span id="lvV">${viewers(lv)}</span> watching</span>`:''}
   <div>${on?`<div class="clock" id="lvClock" data-testid="live-timer">${hms(Date.now()-lv.startedAt)}</div><p style="opacity:.7;margin-top:4px">${esc(lv.title)}</p>`:enc==='on'?'<b>Receiving video from your encoder</b><p style="opacity:.7;margin-top:4px">Viewers can\'t see this yet.</p>':enc==='connecting'?'<b>Connecting…</b>':'<b>No signal</b><p style="opacity:.7;margin-top:4px">Start your streaming app with the server and key below.</p>'}</div></div>
  ${enc==='on'?`<div class="health" data-testid="live-health"><div class="${P.health!=='good'?'bad':''}">Bitrate<b id="hBit">${P.health==='good'?'6,000':P.health==='poor'?'1,200':'0'} kbps</b></div><div class="${P.health!=='good'?'bad':''}">Frame rate<b>${P.health==='good'?'30':P.health==='poor'?'14':'0'} fps</b></div><div class="${P.health!=='good'?'bad':''}">Status<b data-testid="health-status">${P.health==='good'?'Excellent':P.health==='poor'?'Poor':'No data'}</b></div></div>
   ${P.health==='poor'?'<p class="alert w mt" data-testid="health-warning">Your connection is weak. Viewers may see buffering. Lower your bitrate.</p>':P.health==='drop'?'<p class="alert e mt" data-testid="health-warning">We aren\'t receiving video. The stream ends if no data arrives for 10 seconds.</p>':''}`:''}
  <form class="card mt stack" id="setupForm" novalidate><h2 style="margin:0">Stream details</h2>
   <div><label class="l" for="lvTitle">Title</label><input class="inp" id="lvTitle" data-testid="live-title" maxlength="140" value="${esc(lv.title)}" ${on?'disabled':''}><p class="hint" id="lvCount" data-testid="live-title-count">${lv.title.length} / 100</p></div>
   <div class="g2k"><div><label class="l" for="lvCat">Category</label><select class="inp" id="lvCat" data-testid="live-category" ${on?'disabled':''}>${['Just chatting','Gaming','Music','Education','Tech'].map(x=>`<option ${lv.category===x?'selected':''}>${x}</option>`).join('')}</select></div>
   <div><label class="l" for="lvVis">Visibility</label><select class="inp" id="lvVis" data-testid="live-visibility" ${on?'disabled':''}>${[['public','Public'],['unlisted','Unlisted'],['private','Private']].map(([k,l])=>`<option value="${k}" ${lv.visibility===k?'selected':''}>${l}</option>`).join('')}</select></div></div>
   <div><label class="l" for="lvLat">Latency</label><select class="inp" id="lvLat" data-testid="live-latency" ${on?'disabled':''}>${[['normal','Normal (best quality)'],['low','Low'],['ultra','Ultra-low (best for chat)']].map(([k,l])=>`<option value="${k}" ${lv.latency===k?'selected':''}>${l}</option>`).join('')}</select></div>
   <div><span class="l">Server URL</span><div class="key"><input class="inp mono" readonly value="rtmp://live.labstudio.test/app" data-testid="live-server" aria-label="Server URL"></div></div>
   <div><span class="l">Stream key</span><div class="key"><input class="inp mono" readonly id="lvKey" type="password" value="${lv.key}" data-testid="live-key" aria-label="Stream key"><button type="button" class="btn sm" id="keyShow" data-testid="key-show">Show</button><button type="button" class="btn sm" id="keyReset" data-testid="key-reset" ${on?'disabled':''}>Reset</button></div><p class="hint">Anyone with this key can stream to your channel. Keep it secret.</p></div>
   <div class="alert e" id="lvErr" role="alert" data-testid="live-error" hidden></div>
   ${on?'':`<div class="row">${enc==='off'?'<button type="button" class="btn" id="encStart" data-testid="lab-encoder-start">Lab: start encoder</button>':''}<button class="btn pri" id="goLive" data-testid="live-go">Go live</button></div>`}</form>
  ${on?'':`<form class="card mt stack" id="schedForm" novalidate><h2 style="margin:0">Schedule a stream</h2><div class="g2k"><div><label class="l" for="scWhen">Date and time</label><input class="inp" id="scWhen" type="datetime-local" data-testid="schedule-when"></div><div><label class="l" for="scTitle">Title</label><input class="inp" id="scTitle" data-testid="schedule-title" maxlength="100"></div></div><p class="hint" style="margin-top:-6px">At least 15 minutes from now and within 7 days. Times are in your time zone (${esc(Intl.DateTimeFormat().resolvedOptions().timeZone||'local')}).</p>
   <div class="alert e" id="scErr" role="alert" data-testid="schedule-error" hidden></div><div><button class="btn" id="scGo" data-testid="schedule-save">Schedule</button></div>
   ${lv.schedule.length?`<div class="list">${lv.schedule.slice().sort((a,b)=>a.at-b.at).map(s=>`<div class="li" data-testid="schedule-row"><div><b>${esc(s.title)}</b><small>${new Date(s.at).toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</small></div><div class="r"><button type="button" class="btn sm" data-unsched="${s.id}" data-testid="schedule-delete">Delete</button></div></div>`).join('')}</div>`:''}</form>`}
 </div>
 <div class="card chat" data-testid="chat"><div class="between" style="margin-bottom:8px"><h2 style="margin:0">Live chat</h2><span class="hint" data-testid="chat-count" style="margin:0">${lv.chat.length} messages</span></div>
  <div class="msgs" id="msgs" data-testid="chat-messages">${chatHtml(lv)}</div>
  <form id="chatForm" class="row" style="margin-top:10px;flex-wrap:nowrap"><input class="inp" id="chatIn" data-testid="chat-input" placeholder="${on?'Say something to viewers':'Chat opens when you go live'}" ${on?'':'disabled'} maxlength="200" aria-label="Chat message"><button class="btn sm" data-testid="chat-send" ${on?'':'disabled'}>Send</button></form>
  <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600;font-size:14px">Moderation</summary><div class="stack" style="margin-top:10px">
   <div><label class="l" for="slow">Slow mode</label><select class="inp" id="slow" data-testid="chat-slow">${[[0,'Off'],[10,'One message every 10 s'],[30,'One message every 30 s']].map(([k,l])=>`<option value="${k}" ${lv.slow==k?'selected':''}>${l}</option>`).join('')}</select></div>
   <div><label class="l" for="blocked">Blocked words</label><input class="inp" id="blocked" data-testid="chat-blocked" value="${esc(lv.blocked.join(', '))}"><p class="hint">Comma separated. Messages with these words are hidden.</p></div>
   <div><button type="button" class="btn sm" id="modSave" data-testid="chat-mod-save">Save moderation</button></div></div></details>
 </div></div>`};
const blockedHit=(lv,t)=>lv.blocked.some(w=>w&&(B()?t.includes(w):t.toLowerCase().includes(w.toLowerCase()))); // BUG 5: blocked words are case-sensitive
function chatHtml(lv){if(!lv.chat.length)return '<p class="empty" data-testid="chat-empty">No messages yet.</p>';
 return lv.chat.slice(-80).map(m=>m.removed?`<div class="msg removed" data-testid="chat-msg" data-removed="true"><span>${m.removed}</span></div>`:`<div class="msg" data-testid="chat-msg" data-user="${esc(m.user)}"><span><b style="color:${m.me?'var(--brand)':'var(--ink)'}">${esc(m.user)}</b>${esc(m.text)}</span>${m.me?'':`<span class="acts"><button data-mdel="${m.id}" data-testid="chat-delete" title="Delete message" aria-label="Delete message">✕</button><button data-mto="${m.user}" data-testid="chat-timeout" title="Time out for 60 s" aria-label="Time out ${esc(m.user)}">60s</button></span>`}</div>`).join('')}
function pushChat(lv,user,text,me){const now=Date.now();const m={id:uid('m'),user,text,me:!!me,t:now};
 if(!me){if((lv.timeouts[user]||0)>now)return;if(lv.slow&&lv.lastBy[user]&&now-lv.lastBy[user]<lv.slow*1000)return;lv.lastBy[user]=now;if(blockedHit(lv,text))m.removed='Message hidden by your blocked words'}
 lv.chat.push(m)}
function endStream(reason){const lv=L();lv.status='ended';lv.endedAt=Date.now();lv.summary={title:lv.title,dur:lv.endedAt-lv.startedAt,peak:lv.peak,msgs:lv.chat.length,reason};lv.encoder='off';save()}

/* ---------- render ---------- */
function render(){
 const root=$('#root');
 if(route==='login')root.innerHTML=V.login();
 else{const u=U();
  root.innerHTML=`<header class="apph gut"><div class="in"><div class="logo"><i></i><span>LabStudio<small>Edit, export and go live</small></span></div>
   <nav class="topnav" aria-label="Main">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="nav-${k}" ${route===k?'aria-current="page"':''}>${l}${k==='live'&&L().status==='live'?' <span class="tag r" style="font-size:10px">LIVE</span>':''}</a>`).join('')}</nav>
   <div class="who"><span class="plan ${u.plan}" data-testid="header-plan">${PLANS[u.plan].label}</span><span class="av" aria-hidden="true">${u.name.split(' ').map(x=>x[0]).join('')}</span><span class="nm" data-testid="header-user">${esc(u.name)}</span><button class="btn link" id="logout" data-testid="logout">Sign out</button></div></div></header>
   <main class="col gut" id="view">${V[route]()}</main>
   <nav class="tabbar" aria-label="Main (mobile)">${NAV.map(([k,l])=>`<a href="#${k}" data-testid="tab-${k}" ${route===k?'aria-current="page"':''}>${svg(k)}${l}</a>`).join('')}</nav>`}
 bind();renderGuide();save();
 if(route==='editor')drawMonitor();
 if(route==='live'){const m=$('#msgs');if(m)m.scrollTop=m.scrollHeight}
}
const show=(sel,msg)=>{const e=typeof sel==='string'?$(sel):sel;if(!e)return;e.textContent=msg;e.hidden=!msg};
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)};
function modal(html,onBind){const v=$('#veil');v.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${html}</div>`;v.hidden=false;onBind(v);const f=v.querySelector('input,select,button');if(f)f.focus()}
function closeModal(){const v=$('#veil');v.hidden=true;v.innerHTML=''}
function confirmBox(title,text,yes,onYes,danger=true){modal(`<h2>${esc(title)}</h2><p class="hint" style="margin:6px 0 16px">${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn" id="cNo" data-testid="confirm-cancel">Cancel</button><button class="btn ${danger?'dan':'pri'}" id="cYes" data-testid="confirm-ok">${esc(yes)}</button></div>`,v=>{v.querySelector('#cNo').onclick=closeModal;v.querySelector('#cYes').onclick=()=>{closeModal();onYes()}})}
function signOut(){stopPlay();D.user=null;closeModal();uploads=[];hist=[];fut=[];sel=null;save();go('login')}

/* ---------- bind per screen ---------- */
function bind(){const lo=$('#logout');if(lo)lo.onclick=signOut;const f={login:bLogin,library:bLib,editor:bEd,exports:bEx,live:bLive}[route];if(f)f()}
function bLogin(){
 document.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>{const u=D.users[b.dataset.fill];$('#lEmail').value=u.email;$('#lPw').value=u.pw});
 $('#loginForm').onsubmit=e=>{e.preventDefault();const em=$('#lEmail').value.trim().toLowerCase(),pw=$('#lPw').value;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return show('#lErr','Enter a valid email address.');if(!pw)return show('#lErr','Enter your password.');
  call('#lGo','#lErr',()=>{const id=Object.keys(D.users).find(k=>D.users[k].email===em);if(!id||D.users[id].pw!==pw)return show('#lErr','Wrong email or password.');D.user=id;hist=[];fut=[];sel=null;playhead=0;go('library')})}}

function startUpload(name,sz,dur,broken){const u=U(),pl=plan(),t=typeOf(name),err=$('#upErr');
 if(!t)return show(err,`${name}: this file type isn't supported. Use MP4, MOV, WebM, MP3, WAV, PNG or JPG.`);
 if(sz>pl.upload)return show(err,`${name} is ${size(sz)}. ${pl.label} uploads are limited to ${size(pl.upload)}.`);
 if(used(u)+sz>pl.storage)return show(err,`Not enough storage for ${name}. Free up space or upgrade.`);
 show(err,'');uploads.push({id:uid('u'),name,size:sz,dur:dur||(t==='image'?5:t==='audio'?30:10),type:t,broken:!!broken,status:'uploading',at:Date.now(),ms:Math.max(1500,sz/MB*10)});render()}
function bLib(){const u=U();
 const fi=$('#upFile');fi.onchange=()=>{[...fi.files].forEach(f=>startUpload(f.name,f.size,0,false));fi.value=''};
 document.querySelectorAll('[data-lab-file]').forEach(b=>b.onclick=()=>{const [n,d,s,br]=b.dataset.labFile.split('|');startUpload(n,+s,+d,br==='broken')});
 document.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>{const x=uploads.find(y=>y.id===b.dataset.cancel);if(x){x.status='cancelled';render()}});
 const q=$('#libQ');q.oninput=()=>{libQ=q.value;render();const n=$('#libQ');n.focus();n.setSelectionRange(n.value.length,n.value.length)};
 $('#libType').onchange=e=>{libType=e.target.value;render()};
 document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{u.cur=b.dataset.open;hist=[];fut=[];sel=null;playhead=0;save();go('editor')});
 document.querySelectorAll('[data-dup]').forEach(b=>b.onclick=()=>{const p=u.projects.find(x=>x.id===b.dataset.dup),c=JSON.parse(JSON.stringify(p));c.id=uid('p');c.name=p.name+' (copy)';c.edited=Date.now();u.projects.push(c);toast('Project duplicated');render()});
 document.querySelectorAll('[data-delp]').forEach(b=>b.onclick=()=>{const p=u.projects.find(x=>x.id===b.dataset.delp);confirmBox('Delete project?',`“${p.name}” will be deleted. Your media stays in the Library.`,'Delete project',()=>{u.projects=u.projects.filter(x=>x!==p);if(u.cur===p.id)u.cur=null;toast('Project deleted');render()})});
 $('#newProj').onclick=()=>modal(`<h2>New project</h2><form id="npForm" class="stack" style="margin-top:12px" novalidate><div><label class="l" for="npName">Name</label><input class="inp" id="npName" data-testid="new-project-name" maxlength="60"></div>
  <div><label class="l" for="npAsp">Aspect ratio</label><select class="inp" id="npAsp" data-testid="new-project-aspect"><option value="16:9">16:9 · YouTube, TV</option><option value="9:16">9:16 · Shorts, Reels, TikTok</option><option value="1:1">1:1 · Square posts</option></select></div>
  <div class="alert e" id="npErr" role="alert" data-testid="new-project-error" hidden></div><div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="npNo">Cancel</button><button class="btn pri" data-testid="new-project-create">Create</button></div></form>`,v=>{
  v.querySelector('#npNo').onclick=closeModal;v.querySelector('#npForm').onsubmit=e=>{e.preventDefault();const n=v.querySelector('#npName').value.trim();
   if(!n)return show(v.querySelector('#npErr'),'Give your project a name.');if(u.projects.some(p=>p.name.toLowerCase()===n.toLowerCase()))return show(v.querySelector('#npErr'),'You already have a project with this name.');
   const p={id:uid('p'),name:n,aspect:v.querySelector('#npAsp').value,edited:Date.now(),clips:[]};u.projects.push(p);u.cur=p.id;hist=[];fut=[];sel=null;playhead=0;closeModal();save();go('editor')}})}

function bEd(){const p=proj();if(!p)return;const u=U();
 $('#aspect').onchange=e=>{p.aspect=e.target.value;save();render()};
 $('#play').onclick=()=>playing?stopPlay():startPlay();$('#toStart').onclick=()=>{stopPlay();setPlayhead(0)};
 $('#scrub').oninput=e=>{stopPlay();setPlayhead(+e.target.value)};
 $('#ruler').onclick=e=>{const m=e.target.closest('[data-mk]');stopPlay();if(m){const mk=p.markers.find(x=>x.id===m.dataset.mk);return setPlayhead(mk.t)}const r=e.currentTarget.getBoundingClientRect();setPlayhead((e.clientX-r.left)/zoom)};
 $('#zoom').oninput=e=>{zoom=+e.target.value;render()};
 $('#fit').onclick=()=>{const w=$('#tl').clientWidth-64-24;zoom=Math.max(8,Math.min(80,Math.floor(w/(Math.max(projDur(p),10)+10)/4)*4));render()};
 $('#undo').onclick=undo;$('#redo').onclick=redo;$('#split').onclick=split;$('#addMk').onclick=addMarker;
 $('#snapT').onclick=()=>{p.snap=!p.snap;save();toast('Snapping '+(p.snap?'on':'off'));render()};
 $('#addText').onclick=()=>{if(locked('t'))return toast('The text track is locked.');const b=snap(),c={id:uid('c'),track:'t',asset:null,start:r1(playhead),in:0,out:3,speed:1,text:'Your title',pos:'center'};if(overlaps(p,c))return toast('There is already text here. Move the playhead.');p.clips.push(c);sel=c.id;commit(b,'Add text');render()};
 document.querySelectorAll('[data-add]').forEach(btn=>btn.onclick=()=>{const a=assetOf(btn.dataset.add),track=a.type==='audio'?'a':'v';if(locked(track))return toast(`The ${track==='a'?'audio':'video'} track is locked.`);const b=snap();
  const c={id:uid('c'),track,asset:a.id,start:q3(trackEnd(p,track)),in:0,out:a.dur,speed:1,vol:100,fin:0,fout:0};p.clips.push(c);sel=c.id;commit(b,'Add clip');toast(a.name+' added to the timeline');render()});
 document.querySelectorAll('[data-tt]').forEach(b=>b.onclick=()=>{const tr=p.tracks[b.dataset.tt],f=b.dataset.tf;tr[f]=!tr[f];save();toast({hide:tr[f]?'Video track hidden':'Video track shown',mute:tr[f]?'Audio track muted':'Audio track unmuted',lock:tr[f]?'Track locked':'Track unlocked'}[f]);render()});
 // Clips: click to select. Drag the middle to move, drag an edge to trim. Both snap (see snapT).
 document.querySelectorAll('[data-clip]').forEach(el=>{el.onpointerdown=e=>{if(e.button)return;const c=p.clips.find(x=>x.id===el.dataset.clip),mode=e.target.dataset.trim||'move';
  if(locked(c.track)){sel=c.id;render();return toast('This track is locked.')}
  const x0=e.clientX,orig={...c},b=snap();let moved=false;el.setPointerCapture&&el.setPointerCapture(e.pointerId);
  el.onpointermove=ev=>{const dx=ev.clientX-x0;if(Math.abs(dx)>3)moved=true;if(!moved)return;el.classList.add('dragging');
   if(mode==='move')c.start=snapMove(orig,orig.start+dx/zoom,p);
   else{const [lo,hi]=trimRange(orig,mode),t=Math.min(hi,Math.max(lo,snapT((mode==='l'?orig.start:clipEnd(orig))+dx/zoom,p,c.id))),n=trimmed(orig,mode,t);if(typeof n!=='string')Object.assign(c,n)}
   el.style.left=c.start*zoom+'px';el.style.width=clipDur(c)*zoom+'px';const s=el.querySelector('small');if(s)s.textContent=r1(clipDur(c))+'s'};
  el.onpointerup=()=>{el.onpointermove=el.onpointerup=null;el.classList.remove('dragging');
   if(moved){if(overlaps(p,c)){Object.assign(c,orig);toast('Clips can\'t overlap on the same track.')}else if(['start','in','out'].some(k=>Math.abs(c[k]-orig[k])>1e-6))commit(b,mode==='move'?'Move clip':'Trim clip')}
   sel=c.id;render()}}});
 document.querySelectorAll('[data-mgo]').forEach(b=>b.onclick=()=>{stopPlay();setPlayhead(p.markers.find(m=>m.id===b.dataset.mgo).t)});
 document.querySelectorAll('[data-mdel2]').forEach(b=>b.onclick=()=>{const s=snap();p.markers=p.markers.filter(m=>m.id!==b.dataset.mdel2);commit(s,'Delete marker');render()});
 const c=p.clips.find(x=>x.id===sel);if(!c)return;
 $('#iDesel').onclick=()=>{sel=null;render()};
 if(locked(c.track))return;
 const err=$('#iErr'),num=id=>{const el=$(id);return el?parseFloat(el.value):undefined};
 const vol=$('#iVol');if(vol)vol.oninput=()=>{$('#iVolV').textContent=vol.value+'%'};
 $('#iDel').onclick=delSel;$('#iRip').onclick=rippleDel;$('#iDup').onclick=dupSel;$('#iTrimS').onclick=()=>trimToPlayhead('l');$('#iTrimE').onclick=()=>trimToPlayhead('r');
 $('#iApply').onclick=()=>{const b=snap(),n={...c},start=num('#iStart');
  if(!(start>=0))return show(err,'Start must be 0 or more.');n.start=Math.round(start*10)/10;
  if(c.track==='t'){const len=num('#iLen'),txt=$('#iText').value.trim();if(!txt)return show(err,'Text can\'t be empty.');if(!(len>=0.5&&len<=60))return show(err,'Length must be between 0.5 and 60 seconds.');n.text=txt;n.out=n.in+len;n.pos=$('#iPos').value}
  else{const i=num('#iIn'),o=num('#iOut');
   if(!(i>=0)||!(o>=0))return show(err,'In and Out must be numbers of seconds.');
   if(bounded(c)&&o>srcLen(c))return show(err,`Out can't be after the end of the source (${r1(srcLen(c))} s).`);
   if(!B()&&o-i<0.5)return show(err,'Out must be at least 0.5 s after In.'); // BUG 2: Out before In is allowed
   if(!bounded(c)&&o-i>60)return show(err,'Images can be shown for up to 60 s.');
   n.in=i;n.out=o;const sp=$('#iSpeed');if(sp)n.speed=+sp.value;if(vol)n.vol=+vol.value;
   if($('#iFin')){const fi=num('#iFin'),fo=num('#iFout');if(!(fi>=0)||!(fo>=0))return show(err,'Fades must be 0 or more seconds.');
    if(clipDur(n)>0&&fi+fo>clipDur(n)+1e-6)return show(err,`Fade in + fade out can't be longer than the clip (${r1(clipDur(n))} s).`);n.fin=fi;n.fout=fo}}
  if(overlaps(p,n))return show(err,'That would overlap another clip on this track.');
  Object.assign(c,n);commit(b,'Edit clip');toast('Clip updated');render()};
}
const selClip=()=>{const p=proj();return p&&p.clips.find(x=>x.id===sel)};
function split(){const p=proj();if(!p)return;let c=selClip();
 if(!c||!(playhead>c.start&&playhead<clipEnd(c)))c=p.clips.find(x=>x.track==='v'&&playhead>x.start&&playhead<clipEnd(x));
 if(!c)return toast('Put the playhead over a clip to split it.');if(locked(c.track))return toast('This track is locked.');
 const at=playhead-c.start;if(at<0.1||clipDur(c)-at<0.1)return toast('Too close to the edge of the clip to split.');
 const b=snap(),srcAt=q3(c.in+at*c.speed),c2={...c,id:uid('c'),start:q3(playhead),in:srcAt,fin:0};c.out=srcAt;c.fout=0;if(c.fin>clipDur(c))c.fin=clipDur(c);if((c2.fout||0)>clipDur(c2))c2.fout=clipDur(c2);
 p.clips.push(c2);sel=c2.id;commit(b,'Split clip');toast('Clip split');render()}
function trimToPlayhead(edge){const p=proj(),c=selClip();if(!c)return toast('Select a clip first.');if(locked(c.track))return toast('This track is locked.');
 if(!(playhead>c.start&&playhead<clipEnd(c)))return toast('Put the playhead inside the selected clip.');
 const n=trimmed(c,edge,playhead);if(typeof n==='string')return toast(n);const b=snap();Object.assign(c,n);commit(b,edge==='l'?'Trim start':'Trim end');toast(edge==='l'?'Start trimmed to the playhead':'End trimmed to the playhead');render()}
function delSel(){const p=proj(),c=selClip();if(!c)return;if(locked(c.track))return toast('This track is locked.');const b=snap();p.clips=p.clips.filter(x=>x!==c);sel=null;commit(b,'Delete clip');toast('Clip deleted');render()}
// Ripple delete: remove the clip and pull later clips on the same track left to close the gap
function rippleDel(){const p=proj(),c=selClip();if(!c)return;if(locked(c.track))return toast('This track is locked.');const b=snap(),d=clipDur(c),e=clipEnd(c);
 p.clips=p.clips.filter(x=>x!==c);p.clips.forEach(x=>{if(x.track===c.track&&x.start>=e-1e-6)x.start=q3(x.start-d)});sel=null;commit(b,'Ripple delete');toast('Clip deleted and gap closed');render()}
function dupSel(){const p=proj(),c=selClip();if(!c)return;if(locked(c.track))return toast('This track is locked.');const b=snap(),n={...c,id:uid('c'),start:q3(clipEnd(c))};
 if(overlaps(p,n))n.start=q3(trackEnd(p,c.track));p.clips.push(n);sel=n.id;commit(b,'Duplicate clip');toast('Clip duplicated');render()}
function addMarker(){const p=proj();if(p.markers.some(m=>Math.abs(m.t-playhead)<0.05))return toast('There is already a marker here.');const b=snap();p.markers.push({id:uid('k'),t:q3(playhead)});commit(b,'Add marker');toast('Marker added at '+tc(playhead));render()}
function bEx(){const u=U(),p=proj();
 document.querySelectorAll('[data-jcancel]').forEach(b=>b.onclick=()=>{const j=u.jobs.find(x=>x.id===b.dataset.jcancel);j.status='cancelled';save();render()});
 document.querySelectorAll('[data-jretry]').forEach(b=>b.onclick=()=>{const j=u.jobs.find(x=>x.id===b.dataset.jretry);Object.assign(j,{status:'queued',error:'',progress:0});save();render()});
 document.querySelectorAll('[data-jdl]').forEach(b=>b.onclick=()=>{const j=u.jobs.find(x=>x.id===b.dataset.jdl),a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([`LabStudio demo render\nProject: ${j.name}\n${j.res} ${j.fps}fps ${j.fmt}\nThis is a placeholder file, not a real video.\n`],{type:'application/octet-stream'}));a.download=j.file;document.body.appendChild(a);a.click();a.remove();toast('Downloading '+j.file)});
 if(!p)return;
 const upd=()=>{ex={res:$('#exRes').value,fps:$('#exFps').value,fmt:$('#exFmt').value};render()};
 ['#exRes','#exFps','#exFmt'].forEach(s=>$(s).onchange=upd);
 $('#exForm').onsubmit=e=>{e.preventDefault();const err=$('#exErr'),dur=projDur(p);
  if(!p.clips.length||!dur)return show(err,'Add at least one clip to the timeline before exporting.');
  if(ex.fmt==='gif'&&dur>15)return show(err,`GIFs can be up to 15 seconds. This project is ${r1(dur)} s.`);
  if(ex.fmt==='gif'&&ex.res!=='720p')return show(err,'GIFs export at 720p only.');
  call('#exGo',err,()=>{const broken=p.clips.map(c=>assetOf(c.asset)).find(a=>a&&a.broken);const slug=p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
   u.jobs.push({id:uid('j'),name:p.name,res:ex.res,fps:ex.fps,fmt:ex.fmt,est:estimate(dur,ex),status:'queued',progress:0,file:`${slug}-${ex.res}.${ex.fmt}`,broken:broken?broken.name:null,error:''});toast('Added to the render queue');render()})}}

function bLive(){const u=U(),lv=L();
 const en=$('#enableLive');if(en)en.onclick=()=>{lv.enabledAt=Date.now();save();render()};
 const ag=$('#liveAgain');if(ag)ag.onclick=()=>{Object.assign(lv,{status:'offline',summary:null,chat:[],peak:0,timeouts:{},lastBy:{}});save();render()};
 if(!$('[data-testid=chat]'))return;
 const t=$('#lvTitle');if(t)t.oninput=()=>{lv.title=t.value;const n=$('#lvCount');n.textContent=t.value.length+' / 100';n.style.color=t.value.length>100?'var(--danger)':''};
 const keepSetup=()=>{if(!$('#lvCat'))return;lv.category=$('#lvCat').value;lv.visibility=$('#lvVis').value;lv.latency=$('#lvLat').value};
 ['#lvCat','#lvVis','#lvLat'].forEach(s=>{const el=$(s);if(el)el.onchange=()=>{keepSetup();save()}});
 $('#keyShow').onclick=()=>{const k=$('#lvKey'),h=k.type==='password';k.type=h?'text':'password';$('#keyShow').textContent=h?'Hide':'Show'};
 const kr=$('#keyReset');if(kr)kr.onclick=()=>confirmBox('Reset stream key?','Your streaming app will stop working until you paste the new key.','Reset key',()=>{lv.key='live_'+Math.random().toString(36).slice(2,14);save();toast('New stream key created');render()});
 const es=$('#encStart');if(es)es.onclick=()=>{lv.encoder='connecting';lv.encAt=Date.now();save();render()};
 const gl=$('#goLive');if(gl)$('#setupForm').onsubmit=e=>{e.preventDefault();keepSetup();const err=$('#lvErr'),title=lv.title.trim();
  if(!title)return show(err,'Add a title so viewers know what the stream is about.');if(title.length>100)return show(err,`Titles can be up to 100 characters. This one is ${title.length}.`);
  if(lv.encoder!=='on')return show(err,'We aren\'t receiving video yet. Start your streaming app first.');
  call(gl,err,()=>{Object.assign(lv,{status:'live',startedAt:Date.now(),peak:0,chat:[],nextMsg:Date.now()+2000,timeouts:{},lastBy:{},dropAt:0});toast('You\'re live');render()})};
 const end=$('#endLive');if(end)end.onclick=()=>confirmBox('End the stream?','Viewers will see that the stream has ended.','End stream',()=>{endStream('You ended the stream');render()});
 const sf=$('#schedForm');if(sf)sf.onsubmit=e=>{e.preventDefault();const err=$('#scErr'),w=$('#scWhen').value,ti=$('#scTitle').value.trim();
  if(!w)return show(err,'Pick a date and time.');const at=new Date(w).getTime();if(isNaN(at))return show(err,'Pick a valid date and time.');
  if(at<Date.now()+15*60000)return show(err,'Schedule at least 15 minutes from now.');if(at>Date.now()+7*24*HOUR)return show(err,'You can schedule up to 7 days ahead.');if(!ti)return show(err,'Add a title.');
  lv.schedule.push({id:uid('s'),at,title:ti});save();toast('Stream scheduled');render()};
 document.querySelectorAll('[data-unsched]').forEach(b=>b.onclick=()=>{lv.schedule=lv.schedule.filter(s=>s.id!==b.dataset.unsched);save();render()});
 $('#chatForm').onsubmit=e=>{e.preventDefault();const i=$('#chatIn'),v=i.value.trim();if(!v||lv.status!=='live')return;pushChat(lv,u.name,v,true);i.value='';save();refreshChat()};
 $('#msgs').onclick=e=>{const d=e.target.closest('[data-mdel]'),to=e.target.closest('[data-mto]');
  if(d){const m=lv.chat.find(x=>x.id===d.dataset.mdel);if(m)m.removed='Message deleted by you';save();refreshChat()}
  if(to){lv.timeouts[to.dataset.mto]=Date.now()+60000;lv.chat.filter(m=>m.user===to.dataset.mto).forEach(m=>m.removed=`${m.user} was timed out for 60 s`);save();refreshChat();toast(to.dataset.mto+' timed out for 60 seconds')}};
 $('#modSave').onclick=()=>{lv.slow=+$('#slow').value;lv.blocked=$('#blocked').value.split(',').map(w=>w.trim()).filter(Boolean);save();toast('Moderation saved')};
}
function refreshChat(){const lv=L(),m=$('#msgs');if(!m)return;const atEnd=m.scrollHeight-m.scrollTop-m.clientHeight<40;m.innerHTML=chatHtml(lv);if(atEnd)m.scrollTop=m.scrollHeight;const c=$('[data-testid=chat-count]');if(c)c.textContent=lv.chat.length+' messages'}

/* ---------- clock: everything reads Date.now(), so page.clock can control it ---------- */
let chatIdx=0;
setInterval(()=>{if(!D.user)return;const u=U(),now=Date.now();
 // uploads
 let ch=false;uploads.forEach(x=>{if(x.status!=='uploading')return;const p=Math.min(1,(now-x.at)/x.ms);const pc=$('#pct-'+x.id),bar=$('#bar-'+x.id);if(pc)pc.textContent=Math.floor(p*100)+'%';if(bar)bar.style.width=p*100+'%';
  if(p>=1){x.status='done';const c=COLORS[x.type];u.assets.push(A(uid('a'),x.name,x.type,x.dur,x.size,c[Math.floor(Math.random()*c.length)],x.broken?{broken:true}:{}));ch=true;toast(x.name+' uploaded')}});
 if(ch){save();if(route==='library')render()}
 // playback
 if(playing&&route==='editor'){const p=proj(),d=projDur(p),t=playFrom+(now-playAt)/1000;if(t>=d){setPlayhead(d);stopPlay()}else setPlayhead(t)}
 // render queue: one job at a time, about 8 seconds each
 let jch=false;const run=u.jobs.find(j=>j.status==='rendering')||u.jobs.find(j=>j.status==='queued');
 if(run){if(run.status==='queued'){run.status='rendering';run.at=now;jch=true}
  const pr=Math.min(1,(now-run.at)/8000);run.progress=pr;
  if(run.broken&&pr>=0.6){run.status='failed';run.error=`Can't decode ${run.broken}. Replace or remove it, then retry.`;jch=true}
  else if(pr>=1){run.status='done';jch=true;toast('Render finished: '+run.name)}
  else{const a=$('#jp-'+run.id),b=$('#jb-'+run.id);if(a)a.textContent=Math.floor(pr*100);if(b)b.style.width=pr*100+'%'}}
 if(jch){save();if(route==='exports')render()}
 // live
 const lv=L();
 if(route==='live'&&$('[data-testid=live-waiting]')&&lv.enabledAt+24*HOUR<=now)render();
 if(lv.encoder==='connecting'&&now-lv.encAt>=2000){lv.encoder='on';save();if(route==='live')render()}
 if(lv.status==='live'){const vw=viewers(lv);if(vw>lv.peak)lv.peak=vw;
  const cl=$('#lvClock');if(cl)cl.textContent=hms(now-lv.startedAt);const vv=$('#lvV');if(vv)vv.textContent=vw;
  if(now>=lv.nextMsg){const [usr,txt]=CHAT[chatIdx++%CHAT.length];pushChat(lv,usr,txt);lv.nextMsg=now+3000;save();refreshChat()}
  if(P.health==='drop'){if(!lv.dropAt)lv.dropAt=now;else if(now-lv.dropAt>=10000){endStream('No video received for 10 seconds');toast('Stream ended: no data');if(route==='live')render()}}else lv.dropAt=0}
},200);

/* keyboard shortcuts in the editor */
addEventListener('keydown',e=>{if(route!=='editor'||!$('#veil').hidden)return;const tag=(e.target.tagName||'').toLowerCase(),range=e.target.type==='range';if(['input','select','textarea'].includes(tag)&&!range)return;const p=proj();if(!p)return;
 const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey,stop=()=>e.preventDefault();
 if(range&&/^(arrow|home|end|page)/.test(k))return; // sliders keep their own arrow keys
 if(mod&&k==='z'){stop();e.shiftKey?redo():undo()}
 else if(mod&&k==='y'){stop();redo()}
 else if(mod&&k==='d'){stop();dupSel()}
 else if(mod)return;
 else if(k===' '){stop();playing?stopPlay():startPlay()}
 else if(k==='s'){stop();split()}
 else if(k==='q'){stop();trimToPlayhead('l')}
 else if(k==='w'){stop();trimToPlayhead('r')}
 else if(k==='m'){stop();addMarker()}
 else if(k==='escape'){if(sel){sel=null;render()}}
 else if(k==='home'){stop();stopPlay();setPlayhead(0)}
 else if(k==='end'){stop();stopPlay();setPlayhead(projDur(p))}
 else if(k==='='||k==='+'||k==='-'){stop();zoom=Math.max(8,Math.min(80,zoom+(k==='-'?-8:8)));render()}
 else if(k==='delete'||k==='backspace'){if(sel){stop();e.shiftKey?rippleDel():delSel()}}
 else if(k==='arrowleft'||k==='arrowright'){stop();const dir=k==='arrowleft'?-1:1,c=selClip();
  if(!c){stopPlay();return setPlayhead(playhead+dir*(e.shiftKey?1:1/FPS))}
  if(locked(c.track))return toast('This track is locked.');const b=snap(),s0=c.start;c.start=q3(Math.max(0,s0+dir*(e.shiftKey?5:0.5)));
  if(overlaps(p,c)){c.start=s0;toast('Clips can\'t overlap on the same track.')}else if(c.start!==s0)commit(b,'Move clip');render();const el=document.querySelector(`[data-clip="${sel}"]`);if(el)el.focus()}
});
/* ---------- guide ---------- */
const G={
 login:{t:'Sign in',terms:[['Plans','Free and Pro accounts get different limits: upload size, storage, export resolution and a watermark. Tests should cover both.'],['Live eligibility','New channels wait 24 hours before they can stream. It is a common anti-spam rule.']],
  tips:['Use the one-tap buttons. Maya is Pro, Leo is Free, Nora is brand new.','Check the plan badge in the header after signing in.','Save a signed-in state per account (storageState) to skip this screen in later tests.'],
  loc:[['login-email','Email'],['login-password','Password'],['login-submit','Sign in'],['login-error','Error'],['header-plan','Plan badge']],
  code:`async function signIn(page, email) {
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('Studio@123');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/#library/);
}`},
 library:{t:'Library',terms:[['Media asset','A file you uploaded: video, audio or an image. Projects point at assets; they don\'t copy them.'],['Upload limits','Each plan limits file size and total storage. The check happens before the upload starts.'],['Progress','Big files take time. Tests should wait for the Uploaded state, not sleep.']],
  tips:['Upload with setInputFiles, or the lab buttons. Try notes.pdf (wrong type) and huge-raw.mov (too big for Free).','Wait for the upload row\'s data-status to become done.','Search is not case-sensitive. Combine search with the type filter.'],
  loc:[['upload-input','File input'],['lab-file-video','Lab upload'],['upload-row','Upload row (data-status)'],['upload-cancel','Cancel upload'],['upload-error','Error'],['asset-card','Media card (data-type)'],['asset-search','Search'],['project-new','New project'],['project-open','Open project']],
  code:`await page.getByTestId('upload-input').setInputFiles({
  name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(1024),
});
await expect(page.getByTestId('upload-row').last())
  .toHaveAttribute('data-status', 'done');
await expect(page.getByTestId('asset-name').filter({ hasText: 'clip.mp4' })).toBeVisible();`},
 editor:{t:'Editor',terms:[['Timeline','Clips sit on tracks. A clip\'s length is (Out − In) ÷ speed.'],['Trim (In and Out)','Which part of the source file a clip plays. Drag a clip\'s edge, press Q or W, or type In and Out.'],['Ripple delete','Deletes a clip and pulls the later clips on that track left, so no gap is left. A plain delete leaves the gap.'],['Snapping','Clips and edges jump to a 0.5 s grid, or to a nearby clip edge, marker or the playhead.'],['Fade','The picture or sound grows in from black or silence at the start, and out at the end.'],['Undo history','Each change is saved as a step. Undo and redo must restore the timeline exactly.']],
  tips:['Each clip has data-start, data-duration, data-in and data-out, so tests can check edits without reading pixels.','Drag with page.mouse: move to the clip (or its edge handle), mouse.down(), move by pixels, mouse.up(). One second = the zoom value in pixels (24 by default).','Turn Snap off to test exact 0.1 s positions. With Snap on, results depend on what is nearby.','Locked tracks can\'t be changed in any way: drag, trim, keys or buttons. Test each path.','The monitor is a canvas. Check it with toHaveScreenshot, or read the timecode instead.','Shortcuts work when nothing is focused. The full list is under Keyboard shortcuts in the inspector.'],
  loc:[['clip','Clip (data-track, data-start, data-duration, data-in, data-out)'],['trim-start-handle','Left edge of a clip'],['trim-end-handle','Right edge of a clip'],['clip-trim-start','Trim start to playhead'],['clip-ripple-delete','Ripple delete'],['clip-duplicate','Duplicate'],['clip-fade-in','Fade in'],['snap-toggle','Snap (aria-pressed)'],['add-marker','Add marker'],['marker','Marker (data-time)'],['track-a-mute','Mute audio'],['track-v-lock','Lock video track'],['history','Undo history'],['timecode','Timecode'],['scrubber','Playhead slider'],['project-duration','Project length']],
  code:`// Trim 4 s off the end of interview.mp4 by dragging its right edge
const clip = page.getByTestId('clip').filter({ hasText: 'interview.mp4' });
const box = await clip.getByTestId('trim-end-handle').boundingBox();
const y = box.y + box.height / 2;
await page.mouse.move(box.x + 4, y);
await page.mouse.down();
await page.mouse.move(box.x + 4 - 24 * 4, y, { steps: 6 });
await page.mouse.up();
await expect(clip).toHaveAttribute('data-duration', '16');
await expect(clip).toHaveAttribute('data-out', '26');`},
 exports:{t:'Exports',terms:[['Render','Turning the timeline into a single video file. It takes time, so it runs in a queue.'],['Bitrate','How much data per second. Higher resolution and frame rate need more.'],['Plan gate','Features locked to a plan, like 4K for Pro. The option shows but is disabled.']],
  tips:['Work out the size from the formula shown, then compare it to the estimate.','As Leo (Free), 4K must be disabled and the watermark can\'t be turned off.','Wait for a job\'s data-status to become done. A project using broken.mp4 fails at 60%.','Downloads: page.waitForEvent(\'download\') and check suggestedFilename().'],
  loc:[['export-res','Resolution'],['export-fps','Frame rate'],['export-format','Format'],['export-estimate','Estimated size'],['export-start','Add to queue'],['job','Job (data-status)'],['job-status','Status'],['job-cancel','Cancel'],['job-retry','Retry'],['job-download','Download'],['export-error','Error']],
  code:`await page.getByTestId('export-fps').selectOption('60');
// 8 Mbps × 1.5 × 1 × 28 s ÷ 8 = 42 MB
await expect(page.getByTestId('export-estimate')).toHaveText('42.0 MB');
await page.getByTestId('export-start').click();
await expect(page.getByTestId('job').first())
  .toHaveAttribute('data-status', 'done', { timeout: 15000 });`},
 live:{t:'Live',terms:[['Encoder','The app that sends your video (like OBS). It connects with a server URL and a secret stream key.'],['Preview vs live','Video can arrive before you go live. Viewers only see it after Go live.'],['Latency','The delay between you and viewers. Lower latency is better for chat, but less smooth.'],['Moderation','Blocked words, deleting messages, time-outs and slow mode keep chat safe.']],
  tips:['Go live needs a title (100 characters max) and a connected encoder. Test each error.','The timer and viewer count use the clock. Use page.clock.fastForward to move time.','Set Encoder health to No data in Test data: the stream ends after 10 seconds.','Blocked words should match any capitals: "SPAM" and "spam".','As Nora, turn live on, then jump 24 hours with page.clock.setSystemTime.'],
  loc:[['live-title','Title'],['lab-encoder-start','Lab: start encoder'],['live-go','Go live'],['live-badge','Status badge'],['live-timer','Timer'],['live-viewers','Viewers'],['live-end','End stream'],['live-summary','Summary'],['chat-msg','Chat message (data-removed)'],['chat-blocked','Blocked words'],['chat-slow','Slow mode'],['key-reset','Reset key'],['schedule-when','Schedule time']],
  code:`await page.clock.install();
// ...sign in as Maya, open Live...
await page.getByTestId('live-title').fill('Friday Q&A');
await page.getByTestId('lab-encoder-start').click();
await page.clock.fastForward(2500);
await page.getByTestId('live-go').click();
await expect(page.getByTestId('live-badge')).toHaveText('LIVE');
await page.clock.fastForward('01:00');
await expect(page.getByTestId('live-timer')).toHaveText('00:01:00');`}
};
const SCEN=[
 ['e','Sign in as Maya, Leo and Nora: the plan badge and Live page differ.'],['e','Upload notes.pdf: refused. As Leo, upload huge-raw.mov: refused for size.'],['e','Go live with no title, then a 101-character title: both show an error.'],
 ['m','Add three media items to a new project: project length = sum of their lengths.'],['m','Split a clip at the playhead: two clips whose lengths add up to the original.'],['m','Undo and redo (buttons and Ctrl+Z / Ctrl+Shift+Z) restore the timeline exactly.'],['m','Trim with Q and W and with In / Out: the length updates; Out must be at least 0.5 s after In and within the source.'],['m','Ripple delete closes the gap; plain delete leaves it. Duplicate puts the copy right after the clip.'],['m','Lock a track: drag, trim, keys and buttons all leave its clips unchanged.'],['m','The export estimate matches the formula for 1080p, 60 fps, MP4.'],
 ['h','Drag a clip and its edge handles with page.mouse: snapping to 0.5 s and clip edges; overlaps are refused.'],['h','Render queue: wait for Done without fixed sleeps, then check the download file name.'],['h','Go live with page.clock: the timer counts; End stream shows the summary.'],['h','Chat moderation: blocked words are hidden whatever the capitals; time-out hides a user.']
];
const BUGS=[
 ['Editor','Undo doesn\'t bring back a deleted clip.','Delete a clip, then Undo: the toast says Undo but the clip is still gone. Test: count clips before delete and after undo.'],
 ['Editor','Out can be set before In.','Set In 5, Out 2 and Apply: the clip gets a negative length. Test: an error shows and nothing changes.'],
 ['Exports','The size estimate ignores 60 fps.','Switch 30 → 60 fps: the estimate stays the same. Test: 60 fps is 1.5 × the 30 fps size.'],
 ['Exports','Free users can choose 4K.','Sign in as Leo: 4K is selectable. Test: as Free, the 4K option is disabled.'],
 ['Live','Blocked words only match the exact capitals.','"SPAM" and "Scam" get through the filter for "spam" and "scam". Test: a message with SPAM is hidden.']
];
const ACCTS=[['maya@studio.test','Maya Chen · Pro','5 media files, project "Product launch teaser" (28 s). Live ready.'],['leo@studio.test','Leo Martins · Free','2 media files, 9:16 project "Vlog day 1". 1080p max, watermark, 500 MB uploads.'],['nora@studio.test','Nora Fischer · Free','Brand new: no media, live streaming not turned on.']];

function renderGuide(){
 const g=$('#guide');g.hidden=!P.guide;document.body.classList.toggle('gopen',P.guide);$('#guideBtn').classList.toggle('on',P.guide);$('#guideBtn').setAttribute('aria-expanded',P.guide);
 const tabs=[['screen','This screen'],['scen','Scenarios'],['accts','Test data'],['bugs','Bug hunt']];
 $('#gtabs').innerHTML=tabs.map(([k,l])=>`<button role="tab" data-tab="${k}" data-testid="guide-tab-${k}" aria-selected="${P.tab===k}">${l}</button>`).join('');
 const s=G[route];let h='';
 if(P.tab==='screen'){$('#gTitle').textContent='Guide · '+s.t;
  h=`<h3>Video basics</h3>${s.terms.map(([a,b])=>`<div class="term"><b>${a}</b>${esc(b)}</div>`).join('')}<h3>Testing tips</h3><ul>${s.tips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>Locators (data-testid)</h3>${s.loc.map(([a,b])=>`<div class="loc"><code>${a}</code><span>${b}</span></div>`).join('')}<h3>Playwright example</h3><pre>${esc(s.code)}</pre>`}
 if(P.tab==='scen'){$('#gTitle').textContent='Guide · Scenarios';const n=SCEN.filter((x,i)=>P.scen[i]).length;
  h=`<p class="prog" data-testid="scen-progress">${n} of ${SCEN.length} automated. Tick one when your test passes.</p>${SCEN.map(([l,t],i)=>`<label class="sc"><input type="checkbox" data-scen="${i}" ${P.scen[i]?'checked':''}><span>${t}<span class="lv ${l}">${{e:'Easy',m:'Medium',h:'Hard'}[l]}</span></span></label>`).join('')}`}
 if(P.tab==='accts'){$('#gTitle').textContent='Guide · Test data';
  h=`<h3>Accounts (password Studio@123)</h3><div class="scroll"><table><tbody>${ACCTS.map(r=>`<tr><td><code>${r[0]}</code><br><b>${r[1]}</b><br><span class="hint" style="margin:0">${r[2]}</span></td></tr>`).join('')}</tbody></table></div>
  <h3>Encoder health (Live)</h3><div class="netsel" role="radiogroup" aria-label="Encoder health">${[['good','Good','6,000 kbps, 30 fps.'],['poor','Poor','Low bitrate and dropped frames. A warning shows.'],['drop','No data','Nothing arrives. A live stream ends after 10 seconds.']].map(([k,l,d])=>`<label><input type="radio" name="health" value="${k}" data-testid="lab-health-${k}" ${P.health===k?'checked':''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
  <h3>Network</h3><div class="netsel" role="radiogroup" aria-label="Network">${[['normal','Normal','Requests take 0.4 s.'],['slow','Slow','Requests take 2.5 s.'],['fail','Errors','Every request fails with a 500 error.']].map(([k,l,d])=>`<label><input type="radio" name="net" value="${k}" data-testid="lab-net-${k}" ${P.net===k?'checked':''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
  <h3>Rules in this lab</h3><ul><li>Free: 500 MB uploads, 2 GB storage, 1080p max, watermark. Pro: 5 GB, 100 GB, 4K.</li><li>Editor: snapping uses a 0.5 s grid and pulls to clip edges, markers and the playhead within 8 px. Clips are at least 0.5 s; text and images up to 60 s.</li><li>Uploads take about 1 s per 100 MB. Renders take 8 s; broken.mp4 fails at 60%.</li><li>Export size (MB) = Mbps × fps factor × format factor × seconds ÷ 8. Mbps: 720p 5, 1080p 8, 4K 35. 60 fps × 1.5. WebM × 0.8, GIF × 2.5.</li><li>Chat: a message every 3 s while live. Encoder connects 2 s after starting.</li><li>Reset data puts everything back. Ticked scenarios are kept.</li></ul>`}
 if(P.tab==='bugs'){$('#gTitle').textContent='Guide · Bug hunt';const n=BUGS.filter((x,i)=>P.found[i]).length;
  h=`<p class="prog">${P.bug?'<b style="color:var(--danger)">Bug hunt is on.</b> 5 bugs are planted.':'Bug hunt is off, so the app works correctly. Turn it on in the toolbar to plant 5 bugs.'} Found ${n} of 5.</p>${BUGS.map(([w,t,x],i)=>`<div class="bug"><div class="where">Bug ${i+1} · ${w}</div><label class="sc" style="border:0;padding:4px 0"><input type="checkbox" data-found="${i}" ${P.found[i]?'checked':''}><span>I found it</span></label><details><summary>Reveal</summary><p style="margin-top:6px"><b>${esc(t)}</b></p><p class="hint">${esc(x)}</p></details></div>`).join('')}`}
 $('#gbody').innerHTML=h;
 const np=$('#netPill');np.hidden=P.net==='normal';np.textContent=P.net==='slow'?'Slow network':'Errors on';np.className='netpill'+(P.net==='slow'?' slow':'');
}

/* ---------- lab controls ---------- */
$('#guideBtn').onclick=()=>{P.guide=!P.guide;renderGuide();save()};
$('#guideClose').onclick=()=>{P.guide=false;renderGuide();save()};
$('#bugHuntBtn').onclick=()=>{P.bug=!P.bug;$('#bugHuntBtn').setAttribute('aria-checked',P.bug);toast(P.bug?'Bug hunt on: 5 bugs planted':'Bug hunt off');render()};
$('#resetBtn').onclick=()=>{stopPlay();D=seed();uploads=[];hist=[];fut=[];sel=null;playhead=0;libQ='';libType='all';ex={res:'1080p',fps:'30',fmt:'mp4'};closeModal();toast('Data reset. Sign in again.');save();history.replaceState(null,'','#login');resolve()};
$('#gtabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b){P.tab=b.dataset.tab;renderGuide();save()}};
$('#gbody').onchange=e=>{const t=e.target;if(t.dataset.scen!=null)P.scen[t.dataset.scen]=t.checked;if(t.dataset.found!=null)P.found[t.dataset.found]=t.checked;
 if(t.name==='net'){P.net=t.value;toast('Network: '+t.parentElement.querySelector('b').textContent)}
 if(t.name==='health'){P.health=t.value;toast('Encoder health: '+t.parentElement.querySelector('b').textContent);if(route==='live')render()}
 renderGuide();save()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#veil').hidden)closeModal()});
$('#veil').onclick=e=>{if(e.target.id==='veil')closeModal()};

$('#bugHuntBtn').setAttribute('aria-checked',P.bug);
if(matchMedia('(max-width:1099px)').matches)P.guide=false;
addEventListener('hashchange',resolve);
resolve();
})();
