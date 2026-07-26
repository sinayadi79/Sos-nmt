const KEY="nmos_pro_complete_v3";
const BASE={protocols:[{id:"heart",name:"اسکن قلب",uptake:45,prep:5,position:3,scan:20,exit:2,late:30,color:"teal",custom:[]},{id:"bone",name:"اسکن استخوان",uptake:180,prep:5,position:4,scan:25,exit:2,late:45,color:"navy",custom:[]},{id:"thyroid",name:"اسکن تیروئید",uptake:20,prep:3,position:2,scan:12,exit:2,late:20,color:"gold",custom:[]}],staff:[{id:"admin",name:"مدیر سیستم",code:"001",role:"مسئول شیفت",active:true}],shifts:[],patients:[],alerts:[],samples:[],settings:{machines:1,alarm:5,confirm:4,samples:5,sound:true,guest:true,shiftStart:"07:30",shiftEnd:"15:00"},session:{user:"admin",guest:"",date:""}};
let db=load(), alarms=[];
function cp(x){return JSON.parse(JSON.stringify(x))} function load(){try{let x=JSON.parse(localStorage.getItem(KEY));return x?Object.assign(cp(BASE),x):cp(BASE)}catch{return cp(BASE)}} function save(){localStorage.setItem(KEY,JSON.stringify(db));render();scheduleAlarms()}
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const fa=n=>new Intl.NumberFormat("fa-IR").format(n), time=x=>new Intl.DateTimeFormat("fa-IR",{hour:"2-digit",minute:"2-digit"}).format(new Date(x));
function selected(){return $("date").value} function dayPatients(){return db.patients.filter(x=>x.date===selected())} function proto(id){return db.protocols.find(x=>x.id===id)}
function localDT(date,t){return new Date(date+"T"+t+":00")} function add(d,m){return new Date(d.getTime()+m*60000)} function dur(p){return p.prep+p.position+p.scan+p.exit}
function jalali(date){return new Intl.DateTimeFormat("fa-IR-u-ca-persian",{weekday:"long",year:"numeric",month:"long",day:"numeric"}).format(new Date(date+"T12:00"))}
function activeName(){if(db.session.user==="guest")return db.session.guest||"کاربر مهمان";return db.staff.find(x=>x.id===db.session.user)?.name||"کاربر"}
function plan(){
 let ms=Array.from({length:db.settings.machines},(_,i)=>({id:i+1,free:new Date(selected()+"T00:00"),items:[]}));
 let ps=dayPatients().filter(p=>!["done","cancelled"].includes(p.status)).map(p=>{let pr=proto(p.protocolId);return {...p,pr,ready:add(localDT(p.date,p.injection),pr.uptake)}}).sort((a,b)=>(a.priority==="urgent"?0:1)-(b.priority==="urgent"?0:1)||a.ready-b.ready);
 ps.forEach(p=>{let choices=p.machine?ms.filter(m=>m.id==p.machine):ms;let m=choices.reduce((a,b)=>a.free<=b.free?a:b);let start=new Date(Math.max(p.ready,m.free));let end=add(start,dur(p.pr));m.items.push({pid:p.id,start,end,machine:m.id,ready:p.ready});m.free=end});return ms
}
function slot(id){for(let m of plan()){let z=m.items.find(x=>x.pid===id);if(z)return z}}
const stages={injected:"تزریق‌شده",waiting:"در انتظار",preparing:"آماده‌سازی",positioned:"روی تخت",scanning:"در حال اسکن",done:"پایان‌یافته",cancelled:"لغو"};
const next={injected:["preparing","شروع آماده‌سازی"],waiting:["preparing","شروع آماده‌سازی"],preparing:["positioned","بیمار روی تخت قرار گرفت"],positioned:["scanning","شروع اسکن"],scanning:["done","پایان اسکن"]};
function render(){
 $("jdate").textContent=jalali(selected());$("hello").textContent=`${activeName()}، برنامه ${jalali(selected())}`;
 fillSelects();renderShift();renderHome();renderPatients();renderStaff();renderShifts();renderProtocols();renderLearning();renderSettings()
}
function fillSelects(){
 let old=$("user").value;$("user").innerHTML=db.staff.filter(x=>x.active!==false).map(x=>`<option value="${x.id}">${esc(x.name)} — ${esc(x.role)}</option>`).join("")+`<option value="guest">مهمان / موقت</option>`;$("user").value=db.session.user||old;
 $("pprotocol").innerHTML=db.protocols.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("");
 $("shStaff").innerHTML=db.staff.filter(x=>x.active!==false).map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("");
 $("pmachine").innerHTML='<option value="">خودکار</option>'+Array.from({length:db.settings.machines},(_,i)=>`<option value="${i+1}">دستگاه ${fa(i+1)}</option>`).join("")
}
function renderShift(){
 let shifts=db.shifts.filter(x=>x.date===selected()), mine=shifts.find(x=>x.staffId===db.session.user), now=new Date();
 if(db.session.user==="guest")$("shiftBanner").className="warn",$("shiftBanner").innerHTML=`ورود موقت با نام <b>${esc(activeName())}</b>؛ اقدامات در سوابق با همین نام ثبت می‌شود.`;
 else if(!mine)$("shiftBanner").className="danger",$("shiftBanner").innerHTML=`برای <b>${esc(activeName())}</b> در این روز شیفتی ثبت نشده است. شیفت خود را بررسی کنید یا به‌عنوان مهمان وارد شوید.`;
 else $("shiftBanner").className="",$("shiftBanner").innerHTML=`شیفت شما: <b>${mine.start} تا ${mine.end}</b> — ${esc(mine.role)} ${mine.place?"— "+esc(mine.place):""}`;
}
function renderHome(){
 let ps=dayPatients();$("w").textContent=fa(ps.filter(x=>["injected","waiting"].includes(x.status)).length);$("r").textContent=fa(ps.filter(x=>["preparing","positioned"].includes(x.status)).length);$("s").textContent=fa(ps.filter(x=>x.status==="scanning").length);$("d").textContent=fa(ps.filter(x=>x.status==="done").length);
 let all=plan().flatMap(x=>x.items).sort((a,b)=>a.start-b.start), now=new Date(), candidate=ps.find(x=>x.status==="scanning")||ps.find(x=>x.status==="positioned")||all.map(x=>ps.find(p=>p.id===x.pid)).find(Boolean);
 if(!candidate)$("nextAction").innerHTML='<div class="empty">کاری برای این روز ثبت نشده است.</div>';
 else{let sl=slot(candidate.id), n=next[candidate.status];$("nextAction").innerHTML=`<div class="next-card"><h3>${esc(candidate.name)}</h3><p>${esc(proto(candidate.protocolId)?.name)} — وضعیت: ${stages[candidate.status]}</p>${sl?`<p>زمان پیشنهادی: ${time(sl.start)} — دستگاه ${fa(sl.machine)}</p>`:""}${n?`<button class="big" onclick="advance('${candidate.id}')">${n[1]}</button>`:""}</div>`}
 $("machines").innerHTML=plan().map(m=>{let a=m.items.find(x=>x.start<=now&&x.end>now),n=m.items.find(x=>x.start>now);return a?`<div class="machine busy"><h3>دستگاه ${fa(m.id)} — مشغول</h3><p>${esc(ps.find(p=>p.id===a.pid)?.name)}</p><p>پایان تقریبی ${time(a.end)}</p></div>`:`<div class="machine"><h3>دستگاه ${fa(m.id)} — آزاد</h3><p>${n?"بعدی: "+esc(ps.find(p=>p.id===n.pid)?.name)+"، ساعت "+time(n.start):"برنامه‌ای ندارد"}</p></div>`}).join("");
 [["lw",["injected","waiting"]],["lp",["preparing"]],["lr",["positioned"]],["ls",["scanning"]],["ld",["done"]]].forEach(([id,st])=>$(id).innerHTML=ps.filter(x=>st.includes(x.status)).map(mini).join("")||'<div class="empty">—</div>');
 $("alerts").innerHTML=db.alerts.filter(a=>a.date===selected()).slice().reverse().map(a=>`<div class="alert ${a.critical?"red":""}"><b>${esc(a.title)}</b><div>${esc(a.text)}</div><small>${time(a.at)}</small></div>`).join("")||'<div class="empty">هشداری نیست.</div>'
}
function mini(p){let s=slot(p.id);return `<div class="mini"><b>${esc(p.name)}</b><small>${esc(proto(p.protocolId)?.name)}${s?" • "+time(s.start):""}</small></div>`}
function renderPatients(){
 let q=$("search").value.trim(),ps=dayPatients().filter(x=>!q||x.name.includes(q)).sort((a,b)=>a.injection.localeCompare(b.injection));
 $("patientList").innerHTML=ps.map(p=>{let pr=proto(p.protocolId),sl=slot(p.id),n=next[p.status];return `<div class="card"><h3>${esc(p.name)} ${p.priority==="urgent"?'<span class="badge red">فوری</span>':""}</h3><p>${esc(pr?.name)} • تزریق ${p.injection}${sl?` • اسکن پیشنهادی ${time(sl.start)} • دستگاه ${fa(sl.machine)}`:""}</p><p>وضعیت: <b>${stages[p.status]}</b> • ${esc(p.mobility||"عادی")} ${p.note?"• "+esc(p.note):""}</p><div class="row">${n?`<button class="primary" onclick="advance('${p.id}')">${n[1]}</button>`:""}<button onclick="correct('${p.id}')">اصلاح وضعیت</button><button onclick="delayP('${p.id}')">ثبت تأخیر</button><button onclick="editP('${p.id}')">ویرایش</button><button class="danger" onclick="removeP('${p.id}')">حذف</button></div></div>`}).join("")||'<div class="empty">بیماری ثبت نشده است.</div>'
}
function advance(id){
 let p=db.patients.find(x=>x.id===id), n=next[p.status];if(!n)return;
 let now=new Date(), old=p.status;p.times=p.times||{};p.status=n[0];p.times[p.status]=now.toISOString();p.logs=p.logs||[];p.logs.push({at:now.toISOString(),by:activeName(),action:p.status});
 if(p.status==="scanning"){if(!p.times.preparing)p.times.preparing=new Date(now-5*60000).toISOString();if(!p.times.positioned)p.times.positioned=new Date(now-2*60000).toISOString()}
 if(p.status==="done")recordSamples(p);
 save();toast("مرحله ثبت شد")
}
function recordSamples(p){let t=p.times,pr=proto(p.protocolId);[["prep","preparing","positioned"],["position","positioned","scanning"],["scan","scanning","done"]].forEach(([stage,a,b])=>{if(t[a]&&t[b]){let min=(new Date(t[b])-new Date(t[a]))/60000;if(min>0&&min<240)db.samples.push({protocolId:p.protocolId,stage,min,date:p.date,patientId:p.id})}})}
function correct(id){let p=db.patients.find(x=>x.id===id);modal("اصلاح وضعیت واقعی","مرحله واقعی بیمار را انتخاب کنید:",["injected","preparing","positioned","scanning","done"].map(st=>[stages[st],()=>{p.status=st;p.times=p.times||{};p.times[st]=new Date().toISOString();closeM();save()}]))}
function delayP(id){let p=db.patients.find(x=>x.id===id),v=prompt("چند دقیقه تأخیر؟","10");if(v){p.manualDelay=(p.manualDelay||0)+Number(v);addAlert("تأخیر ثبت شد",`${p.name}: ${v} دقیقه`,false);save()}}
function editP(id){let p=db.patients.find(x=>x.id===id),n=prompt("نام بیمار",p.name);if(n!==null){p.name=n;p.injection=prompt("زمان تزریق",p.injection)||p.injection;p.note=prompt("توضیحات",p.note||"")||"";save()}}
function removeP(id){if(confirm("بیمار حذف شود؟")){db.patients=db.patients.filter(x=>x.id!==id);save()}}
function renderStaff(){$("staffList").innerHTML=db.staff.map(x=>`<div class="card"><h3>${esc(x.name)}</h3><p>${esc(x.role)} • کد ${esc(x.code||"—")} • ${x.active===false?"غیرفعال":"فعال"}</p><div class="row"><button onclick="editStaff('${x.id}')">ویرایش</button>${x.id!=="admin"?`<button class="danger" onclick="delStaff('${x.id}')">حذف</button>`:""}</div></div>`).join("")}
function editStaff(id){let x=db.staff.find(a=>a.id===id);$("stid").value=x.id;$("stname").value=x.name;$("stcode").value=x.code||"";$("strole").value=x.role;$("stphone").value=x.phone||"";$("stuser").value=x.username||"";$("stnote").value=x.note||"";go("staff")}
function delStaff(id){if(confirm("حذف شود؟")){db.staff=db.staff.filter(x=>x.id!==id);save()}}
function renderShifts(){$("shiftList").innerHTML=db.shifts.filter(x=>x.date===selected()).map(x=>`<div class="card"><h3>${esc(db.staff.find(s=>s.id===x.staffId)?.name)}</h3><p>${x.start} تا ${x.end} • ${esc(x.role)} ${x.place?"• "+esc(x.place):""}</p><div class="row"><button class="danger" onclick="delShift('${x.id}')">حذف</button></div></div>`).join("")||'<div class="empty">شیفتی ثبت نشده است.</div>'}
function delShift(id){db.shifts=db.shifts.filter(x=>x.id!==id);save()}
function renderProtocols(){$("protocolList").innerHTML=db.protocols.map(p=>`<div class="card"><h3>${esc(p.name)}</h3><p>انتظار ${fa(p.uptake)} • آماده‌سازی ${fa(p.prep)} • خواباندن ${fa(p.position)} • اسکن ${fa(p.scan)} • خروج ${fa(p.exit)} دقیقه</p><p>${p.custom.length?"مراحل اختصاصی: "+p.custom.join("، "):""}</p><div class="row"><button onclick="editPr('${p.id}')">ویرایش</button><button class="danger" onclick="delPr('${p.id}')">حذف</button></div></div>`).join("")}
function editPr(id){let p=proto(id);$("prid").value=p.id;$("prname").value=p.name;$("pruptake").value=p.uptake;$("prprep").value=p.prep;$("prposition").value=p.position;$("prscan").value=p.scan;$("prexit").value=p.exit;$("prlate").value=p.late;$("prcolor").value=p.color;$("prcustom").value=p.custom.join("، ");go("protocols")}
function delPr(id){if(db.patients.some(x=>x.protocolId===id))return alert("این پروتکل در پرونده بیماران استفاده شده است.");if(confirm("حذف شود؟")){db.protocols=db.protocols.filter(x=>x.id!==id);save()}}
function robust(arr){if(!arr.length)return null;let a=[...arr].sort((x,y)=>x-y),q1=a[Math.floor((a.length-1)*.25)],q3=a[Math.floor((a.length-1)*.75)],iqr=q3-q1,f=a.filter(x=>x>=q1-1.5*iqr&&x<=q3+1.5*iqr),med=f[Math.floor(f.length/2)],avg=f.reduce((s,x)=>s+x,0)/f.length;return {n:arr.length,used:f.length,value:Math.round((med*.6+avg*.4)*10)/10}}
function analysis(){
 return db.protocols.map(p=>{let o={p,stages:{}};["prep","position","scan"].forEach(st=>o.stages[st]=robust(db.samples.filter(x=>x.protocolId===p.id&&x.stage===st).map(x=>x.min)));return o})
}
function renderLearning(){
 let a=analysis(),total=db.samples.length,ready=a.reduce((n,x)=>n+Object.values(x.stages).filter(y=>y&&y.n>=db.settings.samples).length,0);
 $("learnStats").innerHTML=`<article><b>${fa(total)}</b><small>نمونه واقعی</small></article><article><b>${fa(ready)}</b><small>پیشنهاد آماده</small></article><article><b>${fa(db.protocols.length)}</b><small>پروتکل در حال یادگیری</small></article><article><b>${fa(new Set(db.samples.map(x=>x.patientId)).size)}</b><small>بیمار تحلیل‌شده</small></article>`;
 let names={prep:"آماده‌سازی",position:"خواباندن",scan:"تصویربرداری"},props={prep:"prep",position:"position",scan:"scan"},sugs=[];
 a.forEach(x=>Object.entries(x.stages).forEach(([st,z])=>{if(z&&z.n>=db.settings.samples&&Math.abs(z.value-x.p[props[st]])>=1)sugs.push({p:x.p,st,z,current:x.p[props[st]]})}));
 $("suggestions").innerHTML=sugs.map((x,i)=>`<div class="suggest"><b>${esc(x.p.name)} — ${names[x.st]}</b><p>زمان فعلی: ${fa(x.current)} دقیقه؛ زمان پیشنهادی بر اساس ${fa(x.z.used)} نمونه معتبر: ${fa(x.z.value)} دقیقه.</p><button onclick="applyLearn('${x.p.id}','${x.st}',${x.z.value})">اعمال با تأیید مدیر</button></div>`).join("")||'<div class="empty">هنوز نمونه کافی یا اختلاف معنادار وجود ندارد.</div>';
 $("learnTable").innerHTML=`<div style="overflow:auto"><table><tr><th>پروتکل</th><th>آماده‌سازی</th><th>خواباندن</th><th>اسکن</th></tr>${a.map(x=>`<tr><td>${esc(x.p.name)}</td>${["prep","position","scan"].map(st=>`<td>${x.stages[st]?fa(x.stages[st].value)+" دقیقه ("+fa(x.stages[st].n)+" نمونه)":"—"}</td>`).join("")}</tr>`).join("")}</table></div>`
}
function applyLearn(pid,st,val){if(confirm("زمان پیشنهادی روی پروتکل اعمال شود؟")){let map={prep:"prep",position:"position",scan:"scan"};proto(pid)[map[st]]=Math.round(val);save()}}
function renderSettings(){$("setMachines").value=db.settings.machines;$("setAlarm").value=db.settings.alarm;$("setConfirm").value=db.settings.confirm;$("setSamples").value=db.settings.samples;$("setSound").value=String(db.settings.sound);$("setGuest").value=String(db.settings.guest);$("setShiftStart").value=db.settings.shiftStart;$("setShiftEnd").value=db.settings.shiftEnd}
function addAlert(title,text,critical=false){db.alerts.push({id:uid(),title,text,critical,date:selected(),at:new Date().toISOString()});notify(title,text)}
function notify(title,body){if(Notification.permission==="granted")navigator.serviceWorker?.ready.then(r=>r.showNotification(title,{body,icon:"icons/icon-192.png",tag:title+body}));navigator.vibrate?.([180,80,180])}
function scheduleAlarms(){alarms.forEach(clearTimeout);alarms=[];let now=Date.now();plan().flatMap(x=>x.items).forEach(x=>{let p=db.patients.find(y=>y.id===x.pid);[[x.start.getTime()-db.settings.alarm*60000,"آماده‌سازی بیمار",`${p.name} را آماده کنید.`],[x.start.getTime(),"زمان اسکن",`زمان پیشنهادی اسکن ${p.name} فرا رسید.`]].forEach(([at,t,b])=>{let z=at-now;if(z>0&&z<2147483647)alarms.push(setTimeout(()=>{addAlert(t,b);save()},z))})})}
function modal(t,x,acts){$("mt").textContent=t;$("mx").textContent=x;$("ma").innerHTML="";acts.forEach(([l,f])=>{let b=document.createElement("button");b.textContent=l;b.onclick=f;$("ma").appendChild(b)});$("modal").classList.remove("hidden")}function closeM(){$("modal").classList.add("hidden")}function toast(x){$("toast").textContent=x;$("toast").classList.remove("hidden");setTimeout(()=>$("toast").classList.add("hidden"),1800)}
function go(id){document.querySelectorAll("nav button,.tab").forEach(x=>x.classList.remove("active"));document.querySelector(`[data-tab="${id}"]`).classList.add("active");$(id).classList.add("active")}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>go(b.dataset.tab));
$("date").onchange=()=>{db.session.date=selected();$("shDate").value=selected();save()};$("prev").onclick=()=>{$("date").value=new Date(new Date(selected())-86400000).toISOString().slice(0,10);$("date").onchange()};$("next").onclick=()=>{$("date").value=new Date(new Date(selected()).getTime()+86400000).toISOString().slice(0,10);$("date").onchange()};
$("user").onchange=()=>{if($("user").value==="guest")$("guest").click();else{db.session.user=$("user").value;db.session.guest="";save()}};
$("guest").onclick=()=>{if(!db.settings.guest)return alert("حالت مهمان غیرفعال است.");let n=prompt("نام کاربر موقت");if(n){db.session.user="guest";db.session.guest=n;save()}};
$("patientForm").onsubmit=e=>{e.preventDefault();db.patients.push({id:uid(),date:selected(),name:$("pname").value.trim(),protocolId:$("pprotocol").value,injection:$("ptime").value,priority:$("ppriority").value,machine:$("pmachine").value?+$("pmachine").value:null,mobility:$("pmobility").value,code:$("pcode").value,phone:$("pphone").value,note:$("pnote").value,status:"injected",times:{injected:localDT(selected(),$("ptime").value).toISOString()},logs:[{at:new Date().toISOString(),by:activeName(),action:"created"}]});e.target.reset();$("ptime").value=new Date().toTimeString().slice(0,5);save();toast("بیمار ثبت شد")};
$("staffForm").onsubmit=e=>{e.preventDefault();let id=$("stid").value||uid(),o={id,name:$("stname").value,code:$("stcode").value,role:$("strole").value,phone:$("stphone").value,username:$("stuser").value,note:$("stnote").value,active:true},i=db.staff.findIndex(x=>x.id===id);i>=0?db.staff[i]=o:db.staff.push(o);e.target.reset();$("stid").value="";save()};
$("shiftForm").onsubmit=e=>{e.preventDefault();db.shifts.push({id:uid(),staffId:$("shStaff").value,date:$("shDate").value,start:$("shStart").value,end:$("shEnd").value,role:$("shRole").value,place:$("shPlace").value});save()};
$("monthGen").onclick=()=>{let days=[...document.querySelectorAll("#weekdays input:checked")].map(x=>+x.value);if(!days.length)return alert("روزهای هفته را انتخاب کنید.");let base=new Date(selected()+"T12:00"),y=base.getFullYear(),m=base.getMonth(),count=0;for(let d=1;d<=31;d++){let z=new Date(y,m,d,12);if(z.getMonth()!=m)break;if(days.includes(z.getDay())){let date=z.toISOString().slice(0,10);if(!db.shifts.some(x=>x.staffId===$("shStaff").value&&x.date===date)){db.shifts.push({id:uid(),staffId:$("shStaff").value,date,start:$("shStart").value,end:$("shEnd").value,role:$("shRole").value,place:$("shPlace").value});count++}}}save();alert(`${count} شیفت ایجاد شد.`)};
$("protocolForm").onsubmit=e=>{e.preventDefault();let id=$("prid").value||uid(),o={id,name:$("prname").value,uptake:+$("pruptake").value,prep:+$("prprep").value,position:+$("prposition").value,scan:+$("prscan").value,exit:+$("prexit").value,late:+$("prlate").value,color:$("prcolor").value,custom:$("prcustom").value.split(/[,،]/).map(x=>x.trim()).filter(Boolean)},i=db.protocols.findIndex(x=>x.id===id);i>=0?db.protocols[i]=o:db.protocols.push(o);e.target.reset();$("prid").value="";save()};
$("saveSettings").onclick=()=>{db.settings={machines:+$("setMachines").value,alarm:+$("setAlarm").value,confirm:+$("setConfirm").value,samples:+$("setSamples").value,sound:$("setSound").value==="true",guest:$("setGuest").value==="true",shiftStart:$("setShiftStart").value,shiftEnd:$("setShiftEnd").value};save();toast("تنظیمات ذخیره شد")};
$("notify").onclick=async()=>{if(!("Notification"in window))return alert("مرورگر اعلان وب را پشتیبانی نمی‌کند.");alert(await Notification.requestPermission()==="granted"?"اعلان فعال شد.":"اجازه اعلان داده نشد.")};
$("search").oninput=renderPatients;$("recalc").onclick=()=>{save();toast("برنامه بازچینی شد")};$("clearAlerts").onclick=()=>{db.alerts=db.alerts.filter(x=>x.date!==selected());save()};
$("export").onclick=()=>{let b=new Blob([JSON.stringify(db,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="NMOS-backup-"+selected()+".json";a.click();URL.revokeObjectURL(a.href)};
$("import").onchange=async e=>{try{db=JSON.parse(await e.target.files[0].text());save();alert("بازیابی شد.")}catch{alert("فایل معتبر نیست.")}};
$("reset").onclick=()=>{if(confirm("همه اطلاعات پاک شود؟")){db=cp(BASE);initDate();save()}};
$("demo").onclick=()=>{let date=selected();["علی رضایی","سارا محمدی","رضا احمدی"].forEach((n,i)=>db.patients.push({id:uid(),date,name:n,protocolId:db.protocols[i%db.protocols.length].id,injection:["08:00","08:20","09:00"][i],priority:i==2?"urgent":"normal",machine:null,mobility:"عادی",note:"",status:"injected",times:{injected:localDT(date,["08:00","08:20","09:00"][i]).toISOString()},logs:[]}));save()};
let wd=["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"];$("weekdays").innerHTML=wd.map((x,i)=>`<label><input type="checkbox" value="${i}"> ${x}</label>`).join("");
function initDate(){let z=db.session.date||new Date().toISOString().slice(0,10);$("date").value=z;$("shDate").value=z;$("ptime").value=new Date().toTimeString().slice(0,5);$("shStart").value=db.settings.shiftStart;$("shEnd").value=db.settings.shiftEnd}
setInterval(()=>{$("clock").textContent=new Intl.DateTimeFormat("fa-IR",{hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date());renderHome()},1000);
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");initDate();render();scheduleAlarms();
window.advance=advance;window.correct=correct;window.delayP=delayP;window.editP=editP;window.removeP=removeP;window.editStaff=editStaff;window.delStaff=delStaff;window.delShift=delShift;window.editPr=editPr;window.delPr=delPr;window.applyLearn=applyLearn;
