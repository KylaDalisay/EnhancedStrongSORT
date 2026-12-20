
var ICON={
dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
live:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><circle cx="12" cy="10" r="2"/>',
equipment:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
locations:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
alerts:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};

var VIEWS=[
['dashboard','Dashboard'],
['live','Live Tracking'],
['equipment','Equipment'],
['locations','Locations'],
['alerts','Alerts'],
['history','History']
];

var EQ=[],ALERTS=[],HIST=[],DET=[],UNREG=[],IGN={};
var FPS=0,DEMO=false,addOpen=false,eqMsg='',REG=null;
var ZN=['Row 1','Row 2','Row 3','Row 4','Row 5','Row 6'];
var fq={q:'',st:'All',loc:'All zones'};
var $=function(s){return document.querySelector(s)};

function pill(s){
var c={'Needs review':'p-rev','Missing':'p-mis','In use':'p-use','Idle':'p-idle','Verified':'p-ok'}[s]||'p-idle';
return '<span class="pill '+c+'">'+s+'</span>';
}

function head(t,s){
return '<div class="top"><div><h1>'+t+'</h1><div class="sub">'+s+'</div></div></div>';
}

var NOTE='';
function open_(){return ALERTS.length}

function renderNav(cur){
$('#nav').innerHTML=VIEWS.map(function(v){
return '<a href="#'+v[0]+'" class="'+(v[0]==cur?'on':'')+'"'+(v[0]==cur?' aria-current="page"':'')+'><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICON[v[0]]+'</svg>'+v[1]+(v[0]=='alerts'&&open_()?'<span class="badge">'+open_()+'</span>':'')+'</a>';
}).join('')+'<div class="foot">Enhanced StrongSORT Engine<br>Model v1.2 · No camera connected</div>';
}

var R={

dashboard:function(){
var tr=EQ.filter(function(e){return e.cur&&e.st!='Missing'}).length;
return head('Dashboard','Overview of equipment status across monitored laboratory areas')+
'<div class="stats">'+
'<div class="stat"><p>Total Equipment</p><strong>'+EQ.length+'</strong><small>Registered in inventory</small></div>'+
'<div class="stat"><p>Currently Tracked</p><strong>'+tr+'</strong><small>'+(EQ.length?Math.round(tr/EQ.length*100)+'% of inventory accounted for':'No inventory data yet')+'</small></div>'+
'<div class="stat"><p>Detected Right Now</p><strong>'+DET.length+'</strong><small>'+(DET.length?(DEMO?'Sample detections for testing':'In view of the camera'):'Waiting for camera feed')+'</small></div>'+
'<div class="stat"><p>Active Alerts</p><strong>'+open_()+'</strong><small>'+(open_()?open_()+' unresolved':'No unresolved alerts')+'</small></div>'+
'</div>'+
'<div class="card"><h3>Active Alerts Summary</h3>'+
(open_()?'<table><tr><th>Equipment</th><th>Issue</th><th>Status</th><th>Raised</th></tr>'+
ALERTS.map(function(a){return '<tr class="'+a.cls+'"><td>'+a.n+'</td><td>'+a.sum+'</td><td>'+pill(a.s)+'</td><td class="m">'+a.h+'</td></tr>'}).join('')+
'</table>':'<div class="empty">No alerts yet. Discrepancies will appear here once tracking starts.</div>')+
'</div>'+NOTE;
},

live:function(){
var held=DET.filter(function(d){return d.state=='held'}).length;
var on=DET.length>0;
var status=DEMO?'DEMO':(on?'LIVE':'OFFLINE');
var offline=!on||DEMO;

return head('Live Tracking','Confirm what the camera currently detects and whether tracking is held or lost')+
'<div class="live">'+
'<div class="card" id="fc">'+
'<h3>Camera Feed <span class="hb">'+
'<span class="lv'+(offline?' off':'')+'">● '+status+'</span>'+
'<button type="button" class="xb" id="xb"></button>'+
'</span></h3>'+
'<div class="feed"><div class="nofeed">'+
(DEMO?'Sample detections — demo mode':(on?'Receiving detections':'No camera feed connected'))+
'<small>'+(DEMO?'These are test records, not real camera detections.':(on?'Video preview goes here':'Detections will appear here once tracking starts.'))+'</small>'+
'</div></div>'+
'<div class="fl"><span>Objects in frame: '+DET.length+' · '+held+' held, '+(DET.length-held)+' lost</span><span class="m">'+(FPS?FPS.toFixed(1):'—')+' FPS</span></div>'+
'</div>'+
'<div class="card"><h3>Detected Items</h3>'+
(on?DET.map(function(d){
var reg=find(d.id);
return '<div class="det"><span class="m" style="font-size:14px;color:var(--tx)">'+esc(d.id)+(reg?'':' <span class="pill p-rev">Not registered</span>')+'</span>'+
(d.state=='held'?'<span class="pill p-use">Held · '+Math.round(d.conf*100)+'%</span>':'<span class="pill lost-t">Lost</span>')+
'</div>';
}).join(''):'<div class="empty">No items detected.</div>')+
'</div></div>'+
'<div class="card" style="margin-top:20px"><h3>Detected but not registered <span class="m">'+UNREG.length+'</span></h3>'+
(UNREG.length?UNREG.map(function(u,i){
return '<div class="al"><div><b class="m" style="font-size:14px;color:var(--tx)">'+esc(u.id)+'</b><small>Detected in '+esc(u.zone||'unknown zone')+' · '+Math.round(u.conf*100)+'% confidence</small></div><button type="button" data-reg="'+i+'">Register</button><button type="button" data-ign="'+i+'">Ignore</button></div>'+
(REG==u.id?'<div class="addp"><div class="g4"><label class="fld"><span>Equipment name</span><input id="rn"></label><label class="fld"><span>Equipment ID</span><input id="ri" value="'+esc(u.id)+'" readonly></label><label class="fld"><span>Assigned zone</span><select id="rz">'+zopts(zoneOf(u.zone))+'</select></label><label class="fld"><span>Location detail (optional)</span><input id="rd" placeholder="e.g. Desk 1"></label></div><div class="msg err" id="rm" role="alert"></div><button type="button" class="go" id="rs">Save to inventory</button> <button type="button" id="rc">Cancel</button></div>':'');
}).join(''):'<div class="empty">Nothing waiting. Items the camera detects that are not in the inventory will appear here.</div>')+
'</div>'+
'<div class="btns"><button type="button" id="td">Send test detection</button><span class="hint">Sends sample detections to try the flow. Your tracker calls ETS.receiveDetections(list) with the real ones.</span></div>';
},

equipment:function(){
var rows=EQ.filter(function(e){
return (!fq.q||(e.n+e.id).toLowerCase().indexOf(fq.q.toLowerCase())>-1)&&
(fq.st=='All'||e.st==fq.st)&&
(fq.loc=='All zones'||zoneOf(e.zone)==fq.loc);
});

return head('Equipment','Search and filter registered equipment by status or location')+
'<div class="card"><div class="bar2">'+
'<button type="button" class="go" id="addb">'+(addOpen?'Close form':'Add equipment')+'</button>'+
'<button type="button" id="impb">Import CSV</button>'+
'<input id="csv" type="file" accept=".csv,text/csv" hidden>'+
'<span class="hint">CSV columns: name, ID, zone, location detail (header row optional)</span>'+
'</div>'+
(addOpen?'<div class="addp"><div class="g4">'+
'<label class="fld"><span>Equipment name</span><input id="an"></label>'+
'<label class="fld"><span>Equipment ID</span><input id="ai"></label>'+
'<label class="fld"><span>Assigned zone</span><select id="az">'+zopts('Row 1')+'</select></label>'+
'<label class="fld"><span>Location detail (optional)</span><input id="ad" placeholder="e.g. Desk 1"></label>'+
'</div><div class="msg err" id="am" role="alert"></div><button type="button" class="go" id="as">Save</button> <button type="button" id="ac">Cancel</button></div>':'')+
(eqMsg?'<div class="msg ok" style="padding:12px 20px 0;margin:0" role="status">'+eqMsg+'</div>':'')+
'<div class="bar">'+
'<input id="q" type="search" placeholder="Search by ID or name…" aria-label="Search equipment" value="'+esc(fq.q)+'">'+
'<select id="st" aria-label="Status">'+['All','In use','Idle','Needs review','Missing'].map(function(s){return '<option'+(s==fq.st?' selected':'')+' value="'+s+'">Status: '+s+'</option>'}).join('')+'</select>'+
'<select id="lc" aria-label="Location">'+['All zones'].concat(ZN).map(function(s){return '<option'+(s==fq.loc?' selected':'')+' value="'+s+'">Location: '+s+'</option>'}).join('')+'</select>'+
'</div>'+
(rows.length?'<table><tr><th>Equipment</th><th>ID</th><th>Assigned location</th><th>Last detected</th><th>Status</th></tr>'+
rows.map(function(e){return '<tr class="'+(e.st=='Missing'?'r':e.st=='Needs review'?'a':'')+'"><td>'+esc(e.n)+'</td><td class="m">'+esc(e.id)+'</td><td>'+esc(locTxt(e))+'</td><td>'+esc(e.cur||'—')+'</td><td>'+pill(e.st)+'</td></tr>'}).join('')+
'</table>':'<div class="empty">'+(EQ.length?'No equipment matches these filters. Clear the search or choose All.':'No equipment registered yet. Use Add equipment or Import CSV to register items.')+'</div>')+
'</div>'+NOTE;
},

locations:function(){
var seen=EQ.filter(function(e){return e.cur});
return head('Locations','Equipment count per zone, and items detected outside their assigned zone')+
'<div class="card"><h3>Laboratory Zones</h3><div class="zones">'+
ZN.map(function(z){
var n=DET.filter(function(d){return zoneOf(d.zone)==z}).length;
var w=EQ.filter(function(e){return e.cur&&zoneOf(e.cur)==z&&zoneOf(e.cur)!=zoneOf(e.zone)}).length;
return '<div class="zone'+(w?' w':'')+'"><b>'+z+'</b><strong>'+n+'</strong><small>equipment detected</small>'+(w?'<em>⚠ '+w+' item'+(w>1?'s':'')+' outside assigned zone</em>':'')+'</div>';
}).join('')+'</div>'+
(seen.length?'<table><tr><th>Equipment</th><th>Assigned Zone</th><th>Current Zone</th><th>Status</th></tr>'+
seen.map(function(e){
var o=zoneOf(e.cur)!=zoneOf(e.zone);
return '<tr class="'+(o?'r':'')+'"><td>'+esc(e.id)+'</td><td>'+esc(locTxt(e))+'</td><td>'+esc(e.cur)+'</td><td>'+(o?'<span class="pill p-rev">Outside zone</span>':'<span class="pill p-ok">Matches record</span>')+'</td></tr>';
}).join('')+
'</table>':'<div class="empty">No items detected outside their assigned zone.</div>')+
'</div>'+NOTE;
},

alerts:function(){
return head('Alerts','Discrepancies to verify and resolve')+
'<div class="card">'+
(ALERTS.length?ALERTS.map(function(a,i){
return '<div class="al"><div><b>'+a.id+' — '+a.t+'</b><small>'+a.d+(a.v?' · Verified':'')+'</small></div><button data-v="'+i+'"'+(a.v?' disabled':'')+'>'+(a.v?'Verified':'Verify')+'</button><button class="go" data-r="'+i+'">Resolve</button></div>';
}).join(''):'<div class="empty">All alerts resolved. New discrepancies will appear here.</div>')+
'</div>'+NOTE;
},

history:function(){
return head('History','Trace when and where an item’s location or status changed')+
'<div class="card">'+
(HIST.length?'<table><tr><th>Equipment</th><th>Change</th><th>Location / Status</th><th>Timestamp</th></tr>'+
HIST.map(function(h){return '<tr><td class="m">'+h[0]+'</td><td style="font-weight:500">'+h[1]+'</td><td>'+h[2]+'</td><td class="m">'+h[3]+'</td></tr>'}).join('')+
'</table>':'<div class="empty">No history yet. Location and status changes will appear here.</div>')+
'</div>'+NOTE;
}
};

var signedIn=true;
var MISSING_MS=60000;

function esc(t){
return String(t==null?'':t).replace(/[&<>"']/g,function(c){
return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
});
}

function zoneOf(z){return String(z||'').split(',')[0].trim()}
function locTxt(e){return e.zone+(e.desk?', '+e.desk:'')}
function zopts(sel){
return ZN.map(function(z){return '<option'+(z==sel?' selected':'')+'>'+z+'</option>'}).join('');
}

function find(id){
id=String(id).toLowerCase();
for(var i=0;i<EQ.length;i++)if(EQ[i].id.toLowerCase()==id)return EQ[i];
return null;
}

function nowT(){
return new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}

function addAlert(e,t,d,s,cls,sum){
if(ALERTS.some(function(a){return a.id==esc(e.id)&&a.t==t}))return;
ALERTS.unshift({id:esc(e.id),n:esc(e.n)+' — '+esc(e.id),t:t,d:d,s:s,h:nowT(),cls:cls,sum:sum||t});
}

function clearAlert(id,t){
ALERTS=ALERTS.filter(function(a){return !(a.id==esc(id)&&a.t==t)});
}

function addEq(n,id,zone,desk,st,cur){
n=String(n||'').trim();
id=String(id||'').trim();

if(!n||!id)return 'Enter the equipment name and ID.';
if(find(id))return 'ID '+id+' is already registered.';
if(ZN.indexOf(zone)<0)return 'Choose a zone from Row 1 to Row 6.';

EQ.push({n:n,id:id,zone:zone,desk:String(desk||'').trim(),st:st||'Idle',cur:cur||'',seen:cur?Date.now():0});
HIST.unshift([esc(id),'Registered',esc(n)+' · '+esc(zone),nowT()]);
return '';
}

function receive(list,fps,isDemo){
list=(list||[]).map(function(d){
return {
id:String(d.id==null?'':d.id).trim(),
conf:+d.conf||0,
state:String(d.state||'held').toLowerCase()=='lost'?'lost':'held',
zone:String(d.zone||'')
};
}).filter(function(d){return d.id});

DEMO=!!isDemo;
DET=list;
if(fps)FPS=+fps;
else if(DEMO)FPS=0;

var t=Date.now();

list.forEach(function(d){
var e=find(d.id);

if(!e){
var u=UNREG.filter(function(x){return x.id.toLowerCase()==d.id.toLowerCase()})[0];
if(u){u.conf=d.conf;u.zone=d.zone}
else if(!IGN[d.id.toLowerCase()])UNREG.push({id:d.id,conf:d.conf,zone:d.zone});
return;
}

e.seen=t;
if(d.zone&&e.cur!=d.zone){
if(e.cur)HIST.unshift([esc(e.id),'Location changed',esc(e.cur)+' → '+esc(d.zone),nowT()]);
e.cur=d.zone;
}

var was=e.st;
if(e.cur&&zoneOf(e.cur)!=zoneOf(e.zone)){
e.st='Needs review';
addAlert(e,'Detected outside assigned zone','Assigned to '+esc(e.zone)+' · currently detected in '+esc(e.cur)+' · '+nowT(),'Needs review','a','Detected outside assigned zone');
}else{
if(was=='Needs review')clearAlert(e.id,'Detected outside assigned zone');
if(was=='Missing')clearAlert(e.id,'Missing');
e.st='In use';
}

if(was!=e.st)HIST.unshift([esc(e.id),'Status changed',esc(was)+' → '+esc(e.st),nowT()]);
});

softRefresh();
}

function checkMissing(){
var t=Date.now(),ch=false;
EQ.forEach(function(e){
if(e.seen&&e.st!='Missing'&&t-e.seen>MISSING_MS){
var was=e.st;
e.st='Missing';
ch=true;
addAlert(e,'Missing','Not detected for over '+Math.round(MISSING_MS/60000)+' min · Last seen '+new Date(e.seen).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}),'Missing','r','Not detected for over '+Math.round(MISSING_MS/60000)+' min');
HIST.unshift([esc(e.id),'Status changed',esc(was)+' → Missing',nowT()]);
}
});
if(ch)softRefresh();
}

setInterval(checkMissing,5000);

var rt=0;
function softRefresh(){
clearTimeout(rt);
rt=setTimeout(function(){
var a=document.activeElement;
if(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&$('#view').contains(a))return;
var b=big;
route();
if(b&&$('#fc')){big=true;paintX()}
},250);
}

function testDet(){
var l=[];
EQ.slice(0,3).forEach(function(e,i){
l.push({
id:e.id,
conf:.9+Math.random()*.09,
state:'held',
zone:i==1?ZN[(ZN.indexOf(zoneOf(e.zone))+1)%ZN.length]:e.zone
});
});
l.push({id:'UNK-'+Math.floor(100+Math.random()*900),conf:.88,state:'held',zone:'Row 1'});
receive(l,0,true);
}

function csvRows(t){
var out=[];
t.split(/\r?\n/).forEach(function(line){
if(!line.trim())return;
var r=[],c='',q=false;
for(var i=0;i<line.length;i++){
var ch=line[i];
if(ch=='"'){
if(q&&line[i+1]=='"'){c+='"';i++}
else q=!q;
}else if(ch==','&&!q){r.push(c.trim());c=''}
else c+=ch;
}
r.push(c.trim());
out.push(r);
});
return out;
}

window.ETS={
receiveDetections:function(list,fps){return receive(list,fps,false)},
addEquipment:function(o){return addEq(o.name,o.id,o.zone,o.desk)}
};

function nav_(h){
if(location.hash=='#'+h)go();
else location.hash='#'+h;
}

function closeMenu(){
$('#menu').classList.remove('open');
$('#ub').setAttribute('aria-expanded','false');
}

function logout(){
signedIn=false;
closeMenu();
nav_('signin');
}

$('#ub').onclick=function(e){
e.stopPropagation();
var o=$('#menu').classList.toggle('open');
this.setAttribute('aria-expanded',o);
};

document.addEventListener('click',function(e){
if(!e.target.closest('.um'))closeMenu();
});

$('#menu').onclick=function(e){
if(e.target.closest('a,button'))closeMenu();
};

$('#lo').onclick=logout;
addEventListener('keydown',function(e){
if(e.key=='Escape')closeMenu();
});

R.about=function(){
return head('About the Equipment Tracking System','What the system does and how it works')+
'<div class="pg">'+
'<p>The Equipment Tracking System helps laboratory staff keep an accurate, up-to-date record of computer laboratory equipment. It uses an enhanced StrongSORT multi-object tracker on camera feeds to follow equipment, so staff no longer have to reconcile logbooks, spreadsheets, and inventory software by hand.</p>'+
'<p>Project: An Enhanced StrongSORT for Equipment Tracking and Inventory Management.</p>'+
'<h2>What does the system do?</h2>'+
'<p>It detects and tracks equipment in view of the laboratory camera, records where each item is and what its status is, and raises an alert when something does not match the record, such as an item that is missing, moved without a transfer record, or detected outside its assigned zone.</p>'+
'<h2>How it works</h2>'+
'<div class="steps">'+
'<div class="step"><div class="num">1</div><b>Camera feed</b><span>A laboratory camera streams video of the equipment area.</span></div>'+
'<div class="step"><div class="num">2</div><b>Detection and tracking</b><span>The enhanced StrongSORT model identifies each item and keeps its identity from frame to frame.</span></div>'+
'<div class="step"><div class="num">3</div><b>Zone-based events</b><span>Each item is compared with its assigned zone and recorded status to find discrepancies.</span></div>'+
'<div class="step"><div class="num">4</div><b>Dashboard and alerts</b><span>Staff review counts, locations, alerts, and history, then verify or resolve each case.</span></div>'+
'</div>'+
'<h2>The screens</h2>'+
'<p><b>Dashboard</b> shows totals and active alerts. <b>Live Tracking</b> shows what the camera currently detects. <b>Equipment</b> lets you search and filter the inventory. <b>Locations</b> shows the count per zone and items outside their zone. <b>Alerts</b> lists discrepancies to verify and resolve. <b>History</b> traces when an item’s location or status changed.</p>'+
'<div class="btns"><a class="btn" href="#dashboard">Go to Dashboard</a></div>'+
'</div>';
};

R.profile=function(){
return head('My Profile','Your account details')+
'<div class="card pg">'+
'<div class="ph"><div class="av">RC</div><div><b style="font-size:18px">R. Custodio</b><div class="sub">Lab Technician</div></div></div>'+
'<div class="prow"><span>Full name</span><b>R. Custodio</b></div>'+
'<div class="prow"><span>Role</span><b>Lab Technician</b></div>'+
'<div class="prow"><span>Assigned area</span><b>Computer Laboratory</b></div>'+
'<div class="prow"><span>Password</span><b>••••••••</b></div>'+
'</div>'+
'<div class="btns"><a class="btn" href="#password">Change password</a><button type="button" id="plo">Log out</button></div>';
};

R.password=function(){
return head('Change Password','Update the password for your account')+
'<div class="card pg" style="padding:22px 20px">'+
'<label class="fld"><span>Current password</span><input id="pc" type="password" autocomplete="current-password"></label>'+
'<label class="fld"><span>New password</span><input id="pn" type="password" autocomplete="new-password"></label>'+
'<label class="fld"><span>Confirm new password</span><input id="pk" type="password" autocomplete="new-password"></label>'+
'<div class="msg" id="pm" role="status" aria-live="polite"></div>'+
'<div class="btns" style="margin-top:0"><button type="button" class="go" id="pw">Update password</button><a class="btn" style="background:transparent;color:var(--tx2);border-color:var(--line)" href="#profile">Cancel</a></div>'+
'</div>';
};

R.signin=function(){
return '<div class="card sign" style="padding:26px 22px">'+
'<h1 style="font-size:22px;margin-bottom:4px">Log in</h1>'+
'<div class="sub" style="margin-bottom:18px;font-size:14px">You have been logged out. Enter your details to continue.</div>'+
'<label class="fld"><span>Username</span><input id="su" type="text" autocomplete="username"></label>'+
'<label class="fld"><span>Password</span><input id="sp" type="password" autocomplete="current-password"></label>'+
'<div class="msg err" id="sm" role="alert"></div>'+
'<button type="button" class="go" id="sb" style="width:100%">Log in</button>'+
'</div>';
};

var _bind=bind;

bind=function(h){
_bind(h);

if(h=='profile')$('#plo').onclick=logout;

if(h=='equipment'){
$('#addb').onclick=function(){
addOpen=!addOpen;
eqMsg='';
route();
if(addOpen)$('#an').focus();
};

$('#impb').onclick=function(){$('#csv').click()};

$('#csv').onchange=function(){
var f=this.files[0];
if(!f)return;
var rd=new FileReader();
rd.onload=function(){
var rows=csvRows(String(rd.result)),ok=0,bad=0;
if(rows.length&&/^name$/i.test(rows[0][0])&&/^id$/i.test(rows[0][1]||''))rows.shift();

rows.forEach(function(r){
var z=ZN.filter(function(x){
return x.toLowerCase()==String(r[2]||'').trim().toLowerCase();
})[0]||'';
if(addEq(r[0],r[1],z,r[3]))bad++;
else ok++;
});

eqMsg='Imported '+ok+' item'+(ok==1?'':'s')+(bad?'; skipped '+bad+' (missing name or ID, duplicate ID, or zone not Row 1 to Row 6).':'.');
route();
};
rd.readAsText(f);
};

if(addOpen){
$('#ac').onclick=function(){addOpen=false;route()};
$('#as').onclick=function(){
var m=addEq($('#an').value,$('#ai').value,$('#az').value,$('#ad').value);
if(m){$('#am').textContent=m;return}
addOpen=false;
eqMsg='Equipment registered.';
route();
};
}
}

if(h=='live'){
$('#td').onclick=testDet;

document.querySelectorAll('[data-reg]').forEach(function(b){
b.onclick=function(){REG=UNREG[b.dataset.reg].id;route()};
});

document.querySelectorAll('[data-ign]').forEach(function(b){
b.onclick=function(){
var u=UNREG.splice(b.dataset.ign,1)[0];
IGN[u.id.toLowerCase()]=1;
route();
};
});

if(REG){
$('#rc').onclick=function(){REG=null;route()};
$('#rs').onclick=function(){
var u=UNREG.filter(function(x){return x.id==REG})[0];
var m=addEq($('#rn').value,REG,$('#rz').value,$('#rd').value,'In use',u?u.zone:'');
if(m){$('#rm').textContent=m;return}
UNREG=UNREG.filter(function(x){return x.id!=REG});
REG=null;
route();
};
}
}

if(h=='password'){
$('#pw').onclick=function(){
var c=$('#pc').value,n=$('#pn').value,k=$('#pk').value,m=$('#pm');
m.className='msg err';

if(!c){m.textContent='Enter your current password.';return}
if(n.length<8){m.textContent='The new password must be at least 8 characters.';return}
if(n!==k){m.textContent='The new password and confirmation do not match.';return}
if(n===c){m.textContent='The new password must be different from the current one.';return}

m.className='msg ok';
m.textContent='Password updated.';
$('#pc').value=$('#pn').value=$('#pk').value='';
};
}

if(h=='signin'){
var inn=function(){
var m=$('#sm');
if(!$('#su').value.trim()||!$('#sp').value){
m.textContent='Enter your username and password.';
return;
}
signedIn=true;
nav_('dashboard');
};

$('#sb').onclick=inn;
['#su','#sp'].forEach(function(i){
$(i).onkeydown=function(e){if(e.key=='Enter')inn()};
});
$('#su').focus();
}
};

function route(){
var h=(location.hash||'').slice(1);
if(!R[h])h='dashboard';
if(!signedIn)h='signin';
else if(h=='signin')h='dashboard';

document.body.classList.toggle('out',!signedIn);
renderNav(h);
$('#view').innerHTML=R[h]();
bind(h);
}

var big=false;

function paintX(){
var c=$('#fc'),b=$('#xb');
if(!c)return;

c.classList.toggle('big',big);
document.body.style.overflow=big?'hidden':'';
b.setAttribute('aria-pressed',big);
b.setAttribute('aria-label',big?'Collapse camera feed':'Expand camera feed');

b.innerHTML=(big?
'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>Collapse':
'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>Expand');
}

function bind(h){
document.body.style.overflow='';
big=false;

if(h=='live'){
paintX();
$('#xb').onclick=function(){big=!big;paintX()};
}

if(h=='equipment'){
var q=$('#q');
q.oninput=function(){
fq.q=q.value;
var p=q.selectionStart;
route();
var n=$('#q');
n.focus();
n.setSelectionRange(p,p);
};
$('#st').onchange=function(e){fq.st=e.target.value;route()};
$('#lc').onchange=function(e){fq.loc=e.target.value;route()};
}

if(h=='alerts'){
document.querySelectorAll('[data-v]').forEach(function(b){
b.onclick=function(){ALERTS[b.dataset.v].v=1;route()};
});

document.querySelectorAll('[data-r]').forEach(function(b){
b.onclick=function(){
var a=ALERTS.splice(b.dataset.r,1)[0];
HIST.unshift([a.id,'Alert resolved',a.t,tm()]);
route();
};
});
}
}

function tm(){
return new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
}

function clock(){
var d=new Date();
var w=d.toLocaleDateString('en-US',{weekday:'short'});
var m=d.toLocaleDateString('en-US',{month:'short'});
$('#clk').textContent=w+', '+m+' '+d.getDate()+' — '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit'});
}

setInterval(function(){
clock();
},1000);

function sysDark(){
return matchMedia('(prefers-color-scheme: dark)').matches;
}

function curTheme(){
var a=document.documentElement.getAttribute('data-theme');
return a||(sysDark()?'dark':'light');
}

function paintTg(){
var d=curTheme()=='dark';
$('#tg').setAttribute('aria-label',d?'Switch to light mode':'Switch to dark mode');

$('#tg').innerHTML=(d?
'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>Light mode':
'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>Dark mode');
}

function setTheme(t){
document.documentElement.setAttribute('data-theme',t);
try{localStorage.setItem('ets-theme',t)}catch(e){}
paintTg();
}

(function(){
var t=null;
try{t=localStorage.getItem('ets-theme')}catch(e){}
if(t=='light'||t=='dark')document.documentElement.setAttribute('data-theme',t);
})();

$('#tg').onclick=function(){
setTheme(curTheme()=='dark'?'light':'dark');
};
paintTg();

var navOpen=!matchMedia('(max-width:900px)').matches;

function paintNav(){
$('#nav').classList.toggle('hid',!navOpen);
var m=$('#mt');
m.setAttribute('aria-expanded',navOpen);
m.setAttribute('aria-label',navOpen?'Hide menu':'Show menu');
}

$('#mt').onclick=function(){
navOpen=!navOpen;
paintNav();
};

addEventListener('keydown',function(e){
if(e.key=='Escape'&&big){big=false;paintX()}
});

addEventListener('hashchange',function(){
if(matchMedia('(max-width:900px)').matches){
navOpen=false;
paintNav();
}
});

function go(){
var m=$('#view');
m.classList.remove('anim');
void m.offsetWidth;
m.classList.add('anim');
route();
setTimeout(function(){m.classList.remove('anim')},700);
}

addEventListener('hashchange',go);
clock();
go();
paintNav();
