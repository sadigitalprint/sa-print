/* S.A Digital Print — Firebase সংযোগ (লগইন, ডাটাবেস, ফাইল সেভ/প্রিন্ট)
   অ্যাপের মূল কোড বদলায়নি; শুধু window.claude নামের সংযোগ-স্তর এখানে Firebase দিয়ে বানানো। */
(function(){
'use strict';
window.SA_STANDALONE=true;
var CFG=window.FIREBASE_CONFIG||{};
var fs=null,auth=null,ME={user:null,role:'',name:'',email:''},started=false;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}

/* ---------- লগইন পর্দা ---------- */
var css='#sa-ov{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:16px;background:linear-gradient(160deg,#0b1020,#151b3a 60%,#1b1448);font-family:"Hind Siliguri",system-ui,sans-serif;color:#eaf0ff}'+
'#sa-ov .bx{width:100%;max-width:380px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:24px;box-shadow:0 20px 60px rgba(0,0,0,.4)}'+
'#sa-ov h1{margin:0 0 4px;font-size:22px}#sa-ov p{margin:6px 0;font-size:14px;color:#b9c4e6;line-height:1.6}'+
'#sa-ov label{display:block;margin:12px 0 4px;font-size:13px;color:#b9c4e6}'+
'#sa-ov input{width:100%;padding:11px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff;font:inherit;font-size:16px}'+
'#sa-ov button{margin-top:16px;width:100%;padding:12px;border:0;border-radius:10px;background:#6d7bff;color:#fff;font:inherit;font-size:16px;font-weight:600;cursor:pointer}'+
'#sa-ov button.s{background:transparent;border:1px solid rgba(255,255,255,.3);margin-top:10px;font-size:14px;font-weight:400}'+
'#sa-ov .er{color:#ff9a8f;font-size:14px;min-height:20px;margin-top:10px}#sa-ov code{background:rgba(255,255,255,.12);padding:2px 6px;border-radius:6px;word-break:break-all;user-select:all}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var ov=null;
function show(html){if(!ov){ov=document.createElement('div');ov.id='sa-ov';document.body.appendChild(ov)}ov.innerHTML='<div class="bx">'+html+'</div>';ov.style.display='flex'}
function hide(){if(ov)ov.style.display='none'}
function head(){return '<h1>S.A ডিজিটাল প্রিন্ট</h1><p>ফ্যাক্টরি হিসাব ব্যবস্থা</p>'}
function errMsg(e){
  var c=(e&&e.code)||'';
  if(/user-not-found|wrong-password|invalid-credential|invalid-email/.test(c))return 'ইমেইল বা পাসওয়ার্ড ঠিক নয়।';
  if(/too-many-requests/.test(c))return 'অনেকবার ভুল হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।';
  if(/network/.test(c))return 'ইন্টারনেট সংযোগ নেই।';
  if(/user-disabled/.test(c))return 'এই অ্যাকাউন্ট বন্ধ করা আছে।';
  return 'সমস্যা হয়েছে ('+(c||(e&&e.message)||'অজানা')+')।';
}
function showLogin(msg){
  show(head()+'<label>ইমেইল</label><input id="sa-em" type="email" autocomplete="username" inputmode="email"><label>পাসওয়ার্ড</label><input id="sa-pw" type="password" autocomplete="current-password"><div class="er" id="sa-er">'+esc(msg||'')+'</div><button id="sa-go">লগইন</button><button class="s" id="sa-fp">পাসওয়ার্ড ভুলে গেছেন?</button>');
  var go=function(){var em=document.getElementById('sa-em').value.trim(),pw=document.getElementById('sa-pw').value,er=document.getElementById('sa-er');
    if(!em||!pw){er.textContent='ইমেইল ও পাসওয়ার্ড লিখুন।';return}
    er.textContent='অপেক্ষা করুন…';
    auth.signInWithEmailAndPassword(em,pw).catch(function(e){er.textContent=errMsg(e)})};
  document.getElementById('sa-go').onclick=go;
  document.getElementById('sa-pw').onkeydown=function(e){if(e.key==='Enter')go()};
  document.getElementById('sa-fp').onclick=function(){var em=document.getElementById('sa-em').value.trim(),er=document.getElementById('sa-er');
    if(!em){er.textContent='আগে ইমেইল ঘরে ইমেইল লিখুন।';return}
    auth.sendPasswordResetEmail(em).then(function(){er.textContent='পাসওয়ার্ড বদলানোর লিংক ইমেইলে পাঠানো হয়েছে (স্প্যাম ফোল্ডারও দেখুন)।'}).catch(function(e){er.textContent=errMsg(e)})};
}
function showNoRole(u){
  show(head()+'<p style="margin-top:14px"><b>আপনার অ্যাকাউন্ট এখনো চালু করা হয়নি।</b></p><p>মালিককে বলুন আপনাকে যুক্ত করে নিতে। দরকার হলে এই পরিচয় কোডটি তাকে দিন:</p><p><code>'+esc(u.uid)+'</code></p><button id="sa-lo">বের হোন</button>');
  document.getElementById('sa-lo').onclick=function(){auth.signOut()};
}
function showFail(msg){
  show(head()+'<p class="er">'+esc(msg)+'</p><button id="sa-rt">আবার চেষ্টা করুন</button><button class="s" id="sa-lo">বের হোন</button>');
  document.getElementById('sa-rt').onclick=function(){location.reload()};
  document.getElementById('sa-lo').onclick=function(){auth.signOut()};
}
function showSetup(msg){show(head()+'<p style="margin-top:14px"><b>সেটআপ বাকি আছে</b></p><p>'+esc(msg)+'</p>')}

/* ---------- অ্যাপ চালু ---------- */
function tryBoot(){if(started&&typeof window.SA_BOOT==='function'&&!window.SA_BOOTED){window.SA_BOOTED=true;window.SA_BOOT()}}
window.SA_APPREADY=tryBoot;
var LSK='sa-order-delivery-v1',LASTK='sa-last-uid';
function wipeLocal(){try{localStorage.removeItem(LSK);localStorage.removeItem(LASTK)}catch(e){}}
async function onAuth(u){
  if(!u){ME.user=null;window.SA_BOOTED=false;wipeLocal();if(started){location.reload();return}showLogin();return}
  /* একই ব্রাউজারে আগে অন্য কেউ ঢুকে থাকলে তার জমা করা তথ্য (যেমন মালিকের গোপন হিসাব) সরিয়ে নতুন করে শুরু */
  try{var lu=localStorage.getItem(LASTK);
    if(lu&&lu!==u.uid){localStorage.removeItem(LSK);localStorage.setItem(LASTK,u.uid);location.reload();return}
    localStorage.setItem(LASTK,u.uid)}catch(e){}
  show(head()+'<p style="margin-top:14px">লোড হচ্ছে…</p>');
  try{
    var d=await fs.doc('roles/'+u.uid).get();
    if(!d.exists){showNoRole(u);return}
    var r=d.data()||{};
    ME.user=u;ME.role=r.role==='owner'?'owner':'manager';ME.name=r.name||u.email||'';ME.email=u.email||'';
    hide();addHeaderBtn();started=true;tryBoot();
  }catch(e){showFail('তথ্য আনা যায়নি ('+((e&&e.code)||(e&&e.message)||'')+')। ইন্টারনেট বা Firestore-এর নিয়ম (Rules) ঠিক আছে কি না দেখুন।')}
}
function addHeaderBtn(){
  var b=document.querySelector('header .brand');if(!b||document.getElementById('sa-out'))return;
  var x=document.createElement('button');x.id='sa-out';x.className='bell';x.title='লগআউট ('+ME.email+')';x.setAttribute('aria-label','লগআউট');x.textContent='⎋';
  x.onclick=function(){auth.signOut()};
  var l=document.getElementById('lockb');b.insertBefore(x,l||document.getElementById('bell'));
}

/* ---------- window.claude সামঞ্জস্য-স্তর ---------- */
var US={
  isOwner:async function(){return ME.role==='owner'},
  canEdit:async function(){return false},
  can:async function(){return true},
  id:async function(){return ME.user?ME.user.uid:null},
  me:async function(){return {id:ME.user?ME.user.uid:null,name:ME.name}},
  profiles:async function(ids){
    var o={};ids=ids||[];
    try{if(ME.role==='owner'){var s=await fs.collection('roles').get();var m={};s.docs.forEach(function(d){m[d.id]=d.data()});ids.forEach(function(i){o[i]={name:(m[i]&&m[i].name)||''}})}}catch(e){}
    ids.forEach(function(i){if(!o[i])o[i]={name:''}});return o;
  }
};
var DL={save:async function(a){
  var fn=a.filename||'file',data=a.data,html=/\.html?$/i.test(fn),csv=/\.csv$/i.test(fn);
  if(html){
    var pd=String(data).replace(/<\/body>/i,'<script>addEventListener("load",function(){setTimeout(function(){try{print()}catch(e){}},700)})<\/script></body>');
    var u1=URL.createObjectURL(new Blob([pd],{type:'text/html;charset=utf-8'}));
    var w=window.open(u1,'_blank');
    if(w){setTimeout(function(){URL.revokeObjectURL(u1)},120000);return {ok:true}}
  }
  var u=URL.createObjectURL(new Blob([data],{type:html?'text/html;charset=utf-8':csv?'text/csv;charset=utf-8':'application/json;charset=utf-8'}));
  var el=document.createElement('a');el.href=u;el.download=fn;document.body.appendChild(el);el.click();el.remove();
  setTimeout(function(){URL.revokeObjectURL(u)},15000);return {ok:true};
}};
window.claude={use:async function(n){
  if(n==='db')return fs;if(n==='user')return US;if(n==='downloads')return DL;return null;
}};

/* ---------- মেনু পাতার কার্ড: অ্যাকাউন্ট ও ব্যবহারকারী (শুধু মালিক) ---------- */
var UL=null,UM='',UF={em:'',nm:'',pw:''},ULOAD=false;
function rr(){try{if(typeof T!=='undefined'&&T==='menu')render()}catch(e){}}
async function loadUsers(){
  if(ME.role!=='owner'||ULOAD)return;ULOAD=true;
  try{var s=await fs.collection('roles').get();UL=s.docs.map(function(d){return Object.assign({id:d.id},d.data())});UL.sort(function(a,b){return (a.role===b.role?0:a.role==='owner'?-1:1)})}catch(e){UM='তালিকা আনা যায়নি।'}
  ULOAD=false;rr();
}
window.saAccountCard=function(){
  var h='<div class="card"><h2>আমার অ্যাকাউন্ট</h2><div class="sum">ইমেইল: <b>'+esc(ME.email)+'</b><br>ভূমিকা: <b>'+(ME.role==='owner'?'মালিক':'ম্যানেজার')+'</b></div><div class="btns"><button class="btn o" onclick="saPwReset()">পাসওয়ার্ড বদলানোর ইমেইল পাঠান</button> <button class="btn d" onclick="saLogout()">লগআউট</button></div><p class="msg" id="sa-am"></p></div>';
  if(ME.role==='owner'){
    if(UL===null)loadUsers();
    h+='<div class="card tw"><h2>ম্যানেজার ও ব্যবহারকারী</h2><p class="note">এখানে যাদের যুক্ত করবেন তারা নিজের ইমেইল-পাসওয়ার্ডে ঢুকে সব হিসাব দেখতে ও লিখতে পারবে, কিন্তু আপনার জাকাত, বেতন, লাভ-লস ও ব্যাকআপ দেখতে পারবে না।</p>';
    h+=UL===null?'<p class="empty">লোড হচ্ছে…</p>':'<table><tr><th>নাম</th><th>ইমেইল</th><th>ভূমিকা</th><th></th></tr>'+UL.map(function(u){
      var me=ME.user&&u.id===ME.user.uid;
      return '<tr><td>'+esc(u.name||'—')+(me?' (আপনি)':'')+'</td><td>'+esc(u.email||'—')+'</td><td>'+(u.role==='owner'?'মালিক':'ম্যানেজার')+'</td><td>'+(!me&&u.role!=='owner'?'<button class="btn s o" onclick="saUReset(\''+esc(u.email||'')+'\')">পাসওয়ার্ড রিসেট</button> <button class="btn s d" onclick="saURemove(\''+u.id+'\')">সরান</button>':'')+'</td></tr>';
    }).join('')+'</table>';
    h+='<h3 style="margin:16px 0 6px">নতুন ম্যানেজার যুক্ত করুন</h3><label><span>নাম :</span><input value="'+esc(UF.nm)+'" oninput="saUF.nm=this.value"></label><label><span>ইমেইল :</span><input type="email" value="'+esc(UF.em)+'" oninput="saUF.em=this.value"></label><label><span>পাসওয়ার্ড (৬+ অক্ষর) :</span><input type="text" value="'+esc(UF.pw)+'" oninput="saUF.pw=this.value"></label><div class="btns"><button class="btn" onclick="saUAdd()">যুক্ত করুন</button></div><p class="msg" id="sa-um">'+esc(UM)+'</p><p class="note">পাসওয়ার্ডটা ম্যানেজারকে আলাদাভাবে জানান। সে ঢোকার পর "আমার অ্যাকাউন্ট" থেকে নিজের পাসওয়ার্ড বদলে নিতে পারে।</p></div>';
  }
  return h;
};
window.saUF=UF;
window.saLogout=function(){auth.signOut()};
window.saPwReset=function(){var m=document.getElementById('sa-am');auth.sendPasswordResetEmail(ME.email).then(function(){if(m)m.textContent='ইমেইলে লিংক পাঠানো হয়েছে।'}).catch(function(e){if(m)m.textContent=errMsg(e)})};
window.saUReset=function(em){var m=document.getElementById('sa-um');if(!em){if(m)m.textContent='এর ইমেইল জানা নেই।';return}auth.sendPasswordResetEmail(em).then(function(){UM='রিসেট লিংক '+em+'-এ পাঠানো হয়েছে।';rr()}).catch(function(e){UM=errMsg(e);rr()})};
window.saURemove=async function(id){
  if(!confirmTwice('এই ব্যবহারকারীর প্রবেশাধিকার তুলে নেবেন? আবার চাপলে নিশ্চিত হবে।',id))return;
  try{await fs.doc('roles/'+id).delete();UL=null;UM='সরানো হয়েছে।'}catch(e){UM='সরানো যায়নি: '+(e.code||e.message)}rr();
};
var CF={};
function confirmTwice(msg,k){if(CF[k]&&Date.now()-CF[k]<6000){delete CF[k];return true}CF[k]=Date.now();UM=msg;rr();return false}
window.saUAdd=async function(){
  var em=UF.em.trim(),nm=UF.nm.trim(),pw=UF.pw;
  if(!nm||!em||pw.length<6){UM='নাম, ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।';rr();return}
  UM='যুক্ত করা হচ্ছে…';rr();
  try{
    var a2=(firebase.apps.filter(function(a){return a.name==='sa-second'})[0])||firebase.initializeApp(CFG,'sa-second');
    var au=a2.auth(),cr=await au.createUserWithEmailAndPassword(em,pw);
    var uid=cr.user.uid;await au.signOut();
    await fs.doc('roles/'+uid).set({role:'manager',name:nm,email:em});
    UF.em='';UF.nm='';UF.pw='';UL=null;UM='ম্যানেজার যুক্ত হয়েছে। এখন এই ইমেইল-পাসওয়ার্ডে সে লগইন করতে পারবে।';
  }catch(e){UM=/email-already/.test((e&&e.code)||'')?'এই ইমেইলে আগেই অ্যাকাউন্ট আছে। (আগের অ্যাকাউন্ট থাকলে Firebase Console → Authentication থেকে UID নিয়ে Firestore-এ roles/UID নামে ডকুমেন্ট বানান, অথবা অন্য ইমেইল দিন।)':/weak/.test((e&&e.code)||'')?'পাসওয়ার্ড আরও শক্ত করুন।':errMsg(e)}
  rr();
};

/* ---------- শুরু ---------- */
function init(){
  if(typeof firebase==='undefined'){show(head()+'<p class="er" style="margin-top:14px">Firebase লোড হয়নি। ইন্টারনেট সংযোগ দেখে পেজ রিফ্রেশ করুন।</p>');return}
  if(!CFG.apiKey||/PASTE|YOUR|পেস্ট/i.test(CFG.apiKey)){showSetup('firebase-config.js ফাইলে আপনার Firebase প্রজেক্টের তথ্য বসানো হয়নি। সেটআপ নির্দেশিকার ধাপ ৫ দেখুন।');return}
  try{firebase.initializeApp(CFG);auth=firebase.auth();fs=firebase.firestore()}catch(e){show(head()+'<p class="er">Firebase চালু করা যায়নি: '+esc(e.message||e)+'</p>');return}
  auth.onAuthStateChanged(onAuth);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
