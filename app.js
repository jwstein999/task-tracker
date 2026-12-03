{
const CFG=window.TT_CONFIG||{};
const IN_CLAUDE=!!(window.claude&&window.claude.use);
const PAL=['purple','green','blue','orange','teal','pink','gold','gray'];
const DEFCATS=[{k:'work',n:'Work',col:'purple'},{k:'pers',n:'Personal',col:'blue'},{k:'other',n:'Other',col:'green'}];
const TAGS=[{k:'started',n:'Started'},{k:'simple',n:'Simple'},{k:'complex',n:'Complicated'},{k:'help',n:'Need help'},{k:'win',n:'Big win'}];
const DURS=[5,10,15,20,30,45,60,90,120,180,240,300,480];
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const REPS=[{k:'none',n:'Never'},{k:'daily',n:'Daily'},{k:'weekdays',n:'Weekdays'},{k:'weekly',n:'Weekly'},{k:'biweekly',n:'Every 2 weeks'},{k:'monthly',n:'Monthly'},{k:'custom',n:'Pick days…'}];
const DOWITEMS=DOW.map((n,i)=>({k:String(i),n}));
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const dnum=s=>{const[a,b,c]=s.split('-').map(Number);return Math.round(Date.UTC(a,b-1,c)/864e5)};
const diffDays=(a,b)=>dnum(a)-dnum(b);
const dim=(y,m)=>new Date(y,m,0).getDate();
const today=()=>ymd(new Date());
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fmtDur=m=>m<60?m+'m':(m%60?(Math.floor(m/60)+'h '+m%60+'m'):(m/60)+'h');
const wpct=m=>Math.round(16+84*Math.log(Math.min(480,Math.max(5,m))/5)/Math.log(480/5))+'%';
const nice=s=>{const d=parse(s);return DOW[d.getDay()]+' '+d.toLocaleDateString(undefined,{month:'short',day:'numeric'})};
const short=s=>parse(s).toLocaleDateString(undefined,{month:'short',day:'numeric'});
const ORD=n=>n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th');
const ls={get(k,d){try{return localStorage.getItem(k)??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

/* ---------- state ---------- */
const DEFSET=()=>({weekEnd:0,sound:true,cats:DEFCATS});
let tasks={},rules={},settings=DEFSET(),hasSettings=false,ready=false,confirmed=false,setupShown=false;
let store=null,unsub=null,me=null;
let nav='tasks',filter='all',calOpen=false,moving=null,lastDay=today(),W=null;
const needsSetup=()=>!hasSettings||settings.setup!==2;
let sel=(v=>({mode:{today:'day',week:'week',month:'month',all:'all'}[v]||'day',anchor:today()}))(ls.get('tt-view','today'));
let calYM=today().slice(0,7);
const add={cat:'',due:'today',date:'',mins:15,urgent:false,tags:[],rep:{freq:'none',days:[]}};
const padd={cat:'',mins:15};
const cats=()=>(settings.cats&&settings.cats.length)?settings.cats:DEFCATS;
const catOf=k=>cats().find(c=>c.k===k)||{k,n:'Other',col:'gray'};
const cvar=k=>{const c=catOf(k).col;return 'var(--p-'+(PAL.includes(c)?c:'gray')+')'};
const tagsOf=t=>{const g=[...(t.tags||[])];if(t.status==='started'&&!g.includes('started'))g.push('started');return g};
const isStarted=t=>tagsOf(t).includes('started');
const doneOn=t=>t.doneAt?ymd(new Date(t.doneAt)):'';
const strip=({virtual,more,...t})=>t;

/* ---------- finished tasks read in the past tense ("Review the notes" -> "Reviewed the notes") ----------
   Only the first word changes, and only when it is a verb on these lists, so nouns are left alone. */
const IRREG={send:'sent',resend:'resent',write:'wrote',rewrite:'rewrote',buy:'bought',pay:'paid',repay:'repaid',get:'got',make:'made',do:'did',redo:'redid',go:'went',run:'ran',meet:'met',give:'gave',take:'took',bring:'brought',build:'built',rebuild:'rebuilt',find:'found',read:'read',proofread:'proofread',set:'set',reset:'reset',put:'put',cut:'cut',tell:'told',sell:'sold',teach:'taught',catch:'caught',think:'thought',begin:'began',choose:'chose',draw:'drew',drive:'drove',eat:'ate',feed:'fed',fly:'flew',hold:'held',keep:'kept',leave:'left',lead:'led',speak:'spoke',spend:'spent',swim:'swam',win:'won',have:'had',see:'saw',say:'said',hear:'heard',hang:'hung',ride:'rode',sit:'sat',sleep:'slept',sweep:'swept',throw:'threw',break:'broke',lay:'laid',let:'let',lose:'lost',withdraw:'withdrew',hit:'hit',shut:'shut',split:'split',dig:'dug',hide:'hid',sing:'sang',stick:'stuck',grow:'grew',bid:'bid',lend:'lent',sew:'sewed',wake:'woke',wear:'wore',freeze:'froze',shake:'shook',mow:'mowed',troubleshoot:'troubleshot',overcome:'overcame',undo:'undid',stand:'stood',bind:'bound',grind:'ground',light:'lit',shoot:'shot',deal:'dealt',swing:'swung',forgive:'forgave',forget:'forgot'};
const DOUBLE=new Set('plan stop ship drop prep shop chat swap wrap grab scan trim log tag jog submit resubmit map mop pin plug rub scrub skip slip snap step strip tap tip top trap trip zip chop clip commit transfer refer admit permit omit equip format reformat program debug jot nap pat pet prop rip vet hug tug bag pop hop dip dim fit knit nod pad rig spot stir tan thin wet brag drag flag blog unplug unzip unwrap upskill'.split(' '));
const REG=new Set('email call text message review schedule reschedule draft update finish renew book order reorder clean check confirm cancel edit upload download print post sign file mail ask answer reply respond follow pick return register replace repair fix install test retest prepare organize reorganize sort wash cook bake water walk exercise stretch practice study research outline revise approve request remind invite contact reach connect introduce discuss present share forward attach copy save back move pack unpack load unload deliver collect gather compile create design redesign develop deploy launch publish record film photograph measure calculate estimate budget invoice bill deposit reconcile track enter fill complete close open start continue resume pause postpone delay arrange coordinate manage assign delegate hire interview train coach mentor grade mark assess evaluate analyze summarize document list note label name rename number count compare verify validate inspect audit monitor observe watch listen attend join host visit tour travel tidy vacuum dust fold iron paint rake prune plant weed shovel clear change charge recharge refill restock stock purchase exchange donate recycle dispose empty lock unlock turn switch adjust tune calibrate configure sync export import convert merge combine add remove delete archive restore refresh reboot restart apply enroll subscribe unsubscribe vote volunteer brainstorm sketch model prototype code refactor push pull release announce promote advertise market pitch propose negotiate finalize notarize fax ping nudge thank congratulate celebrate wish greet welcome help support assist serve groom bathe brush floss shower shave dress pray meditate journal reflect rest relax lift bike hike climb row ski play rehearse perform learn memorize translate type transcribe proof cite reference collate staple laminate frame mount assemble disassemble sand stain seal caulk patch tighten loosen oil grease inflate pump rotate align balance detail wax fuel park tow insure appraise stage show refinance cash wire issue refund dispute appeal amend extend onboard pilot recruit screen consent randomize process visualize plot chart graph tabulate report brief debrief escalate resolve triage investigate reproduce isolate roll revert look work talk touch circle hand figure decide try use handle wrap sign pick tackle knock cross line box mop sweep'.split(' '));
const NOUNISH=new Set('meeting club review appointment session class report plan list due day night party trip'.split(' '));
function pastTitle(s){
  if(settings.pastTense===false||!s)return s;
  const m=/^([A-Za-z]+)(?:\s+([A-Za-z]+))?/.exec(s);if(!m)return s;
  const w=m[1],lw=w.toLowerCase();
  if((w.length>1&&w===w.toUpperCase())||NOUNISH.has((m[2]||'').toLowerCase()))return s;
  let p=IRREG[lw];
  if(!p){if(DOUBLE.has(lw))p=lw+lw.slice(-1)+'ed';else if(REG.has(lw))p=/e$/.test(lw)?lw+'d':/[^aeiou]y$/.test(lw)?lw.slice(0,-1)+'ied':lw+'ed';else return s}
  if(w[0]!==w[0].toLowerCase())p=p[0].toUpperCase()+p.slice(1);
  return p+s.slice(w.length)}
const shown=t=>t.status==='done'?pastTitle(t.title):t.title;
window.TTDebug={pastTitle};

/* ---------- storage ---------- */
function banner(m){$('#banner').textContent=m||''}
function put(id,obj){if(!store)return;store.put(id,obj).catch(e=>banner(e&&e.code==='quota_exceeded'?'Storage is full. Delete some old tasks.':'A change did not save. Check your connection.'))}
function saveTask(t,quiet){t=strip(t);if(!t.created)t.created=Date.now();tasks[t.id]=t;const{id,...rest}=t;put(id,rest);if(!quiet)render()}
function delTask(id,quiet){if(tasks[id]){delete tasks[id];put(id,null)}if(!quiet)render()}
function saveRule(r){rules[r.id]=r;const{id,...rest}=r;put(id,rest)}
function delRule(id){delete rules[id];put(id,null)}
function saveSettings(){hasSettings=true;put('settings',{kind:'settings',...settings});render()}
const upd=(t,ch)=>saveTask({...strip(t),...ch});
const undoTo=prev=>()=>{if(prev.virtual)delTask(prev.id);else saveTask(prev)};

async function boot(){
  store=await window.TTStore.open(CFG);
  store.onDegrade=()=>banner(store.note);
  banner(store.note);
  if(store.mode==='offline'){showAuth('offline');return}
  if(store.auth)store.auth.onChange(u=>{me=u;if(u){hideAuth();subscribe()}else{teardown();showAuth()}});
  else subscribe();
  if(IN_CLAUDE){window.claude.use('desktop').then(setupDesktop).catch(()=>{});window.claude.use('dictation').then(setupDictation).catch(()=>{})}
  else if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
function teardown(){W=null;$('#welcome').hidden=true;if(unsub){try{unsub()}catch(e){}unsub=null}tasks={};rules={};settings=DEFSET();hasSettings=false;ready=false;confirmed=false;setupShown=false;render()}
function subscribe(){
  teardown();
  const slow=setTimeout(()=>{if(!confirmed){banner("Can't reach your list yet. What you see may be out of date.");if(!ready)start()}},8000);
  unsub=store.start((docs,meta)=>{
    const T={},R={};let S=null;
    docs.forEach(({id,data:v})=>{if(!v)return;if(id==='settings')S=v;else if(v.kind==='rep')R[id]={...v,id};else if(v.kind==='task')T[id]={...v,id}});
    tasks=T;rules=R;if(S){settings={...DEFSET(),...S};hasSettings=true}
    if(!meta.fromCache&&!confirmed){confirmed=true;clearTimeout(slow);if($('#banner').textContent.startsWith("Can't"))banner(store.note)}
    if(!ready){if(confirmed||docs.length)start()}
    else{if(confirmed&&needsSetup()&&!setupShown)openWelcome();render()}
  },()=>{clearTimeout(slow);banner('Your list stopped syncing. Reopen the app to reconnect.')});
}
function start(){ready=true;if(confirmed&&needsSetup()&&!setupShown)openWelcome();genRecurring();cleanup();drawAdd();drawPlanAdd();route()}
function cleanup(){const cut=Date.now()-120*864e5;for(const t of Object.values(tasks))if(t.status==='done'&&t.doneAt&&t.doneAt<cut)delTask(t.id,true)}

/* ---------- repeats ---------- */
function occursOn(r,d){
  if(r.anchor&&d<r.anchor)return false;
  const dow=parse(d).getDay(),f=r.anchor?(r.freq||'custom'):'custom';
  if(f==='daily')return true;
  if(f==='weekdays')return dow>=1&&dow<=5;
  if(f==='custom')return (r.days||[]).includes(dow);
  if(f==='weekly')return dow===parse(r.anchor).getDay();
  if(f==='biweekly')return dow===parse(r.anchor).getDay()&&Math.floor(diffDays(d,r.anchor)/7)%2===0;
  if(f==='monthly'){const x=parse(d);return x.getDate()===Math.min(r.dom||parse(r.anchor).getDate(),dim(x.getFullYear(),x.getMonth()+1))}
  return false}
function repLabel(r){const f=r.anchor?(r.freq||'custom'):'custom',a=r.anchor?parse(r.anchor):null;
  return f==='daily'?'Daily':f==='weekdays'?'Weekdays':f==='weekly'?'Weekly on '+DOW[a.getDay()]:f==='biweekly'?'Every 2 weeks on '+DOW[a.getDay()]:f==='monthly'?'Monthly on the '+ORD(r.dom||a.getDate()):((r.days||[]).map(d=>DOW[d]).join(', ')||'Custom')}
const instId=(r,d)=>'t-'+r.id+'-'+d;
const virtTask=(r,d)=>({id:instId(r,d),kind:'task',title:r.title,cat:r.cat,mins:r.mins||15,due:d,status:'todo',urgent:!!r.urgent,tags:[...(r.tags||[])],notes:r.notes||'',steps:[],repId:r.id,repDate:d,created:0,...(r.sample?{sample:true}:{}),virtual:true});
function getT(id){if(tasks[id])return tasks[id];const m=/^t-([^-]+)-(\d{4}-\d\d-\d\d)$/.exec(id),r=m&&rules[m[1]];return r?virtTask(r,m[2]):null}
function virtuals(from,to){const out=[];
  for(const r of Object.values(rules)){const skip=r.skip||[];
    for(let d=from,n=0;d<=to&&n<400;d=addDays(d,1),n++){if(!occursOn(r,d)||skip.includes(d)||tasks[instId(r,d)])continue;out.push(virtTask(r,d))}}
  return out}
/* Today's occurrence becomes a real task. If the app wasn't opened on a repeat day, the latest missed one
   shows as overdue; older missed copies are dropped so they can't pile up. Future ones are drawn from the rule. */
function genRecurring(){
  const td=today();
  for(const r of Object.values(rules)){
    const skip=r.skip||[],seen=r.seen||td;let missed=null;
    if(seen<td)for(let d=addDays(td,-1),n=0;d>seen&&n<45;d=addDays(d,-1),n++)if(occursOn(r,d)&&!skip.includes(d)){missed=d;break}
    for(const d of [missed,td]){if(!d||!occursOn(r,d)||skip.includes(d)||tasks[instId(r,d)])continue;saveTask({...strip(virtTask(r,d)),created:Date.now()},true)}
    Object.values(tasks).filter(t=>t.repId===r.id&&t.status!=='done'&&t.due&&t.due<td).sort((a,b)=>a.due<b.due?1:-1).slice(1).forEach(t=>delTask(t.id,true));
    const cut=addDays(td,-45);
    if(r.seen!==td||skip.some(d=>d<cut))saveRule({...r,seen:td,skip:skip.filter(d=>d>=cut)});
  }
}
function stopRule(id,keepId){const td=today();delRule(id);for(const t of Object.values(tasks))if(t.repId===id&&t.id!==keepId&&t.status!=='done'&&t.due&&t.due>td)delTask(t.id,true)}
/* Attach, change or remove a repeat on a task. Returns the task (its id changes when it becomes the first occurrence). */
function applyRepeat(t,rep){
  const has=t.repId&&rules[t.repId],td=today();
  const want=rep&&rep.freq!=='none'&&!(rep.freq==='custom'&&!(rep.days||[]).length);
  if(!want){if(has)stopRule(t.repId,t.id);delete t.repId;delete t.repDate;return t}
  const core={title:t.title,cat:t.cat,mins:t.mins||15,urgent:!!t.urgent,tags:(t.tags||[]).filter(x=>x!=='started'),notes:t.notes||''};
  if(has){const r=rules[t.repId],same=(r.anchor?(r.freq||'custom'):'custom')===rep.freq&&String(r.days||[])===String(rep.days||[]);
    if(same)saveRule({...r,...core});
    else{const base=t.due||td;saveRule({...r,...core,freq:rep.freq,days:rep.days||[],anchor:base,dom:parse(base).getDate(),seen:td})}
    return t}
  const base=t.due||td,r={id:rid(),kind:'rep',...core,freq:rep.freq,days:rep.days||[],anchor:base,dom:parse(base).getDate(),seen:td,skip:[],...(t.sample?{sample:true}:{})};
  let first=base;for(let i=0;i<400&&!occursOn(r,first);i++)first=addDays(first,1);
  saveRule(r);return {...t,id:instId(r,first),repId:r.id,repDate:first,due:first}}

/* ---------- dates and periods ---------- */
const eowOf=d=>addDays(d,(settings.weekEnd-parse(d).getDay()+7)%7);
const sowOf=d=>addDays(eowOf(d),-6);
function dueFor(key,date){const t=today();return key==='today'?t:key==='tom'?addDays(t,1):key==='week'?eowOf(t):key==='7d'?addDays(t,7):key==='date'?(date||null):null}
function rangeOf(s){const a=s.anchor;
  if(s.mode==='day')return{from:a,to:a};if(s.mode==='week')return{from:sowOf(a),to:eowOf(a)};
  if(s.mode==='month'){const x=parse(a),y=x.getFullYear(),m=x.getMonth()+1;return{from:y+'-'+pad(m)+'-01',to:y+'-'+pad(m)+'-'+pad(dim(y,m))}}
  return{from:null,to:null}}
function preset(){if(sel.mode==='all')return'all';const{from,to}=rangeOf(sel),td=today();return from<=td&&td<=to?{day:'today',week:'week',month:'month'}[sel.mode]:null}
function selLabel(){const{from,to}=rangeOf(sel);return sel.mode==='all'?'All tasks':sel.mode==='day'?(sel.anchor===today()?'Today, ':'')+nice(sel.anchor):sel.mode==='week'?nice(from)+' to '+nice(to):parse(sel.anchor).toLocaleDateString(undefined,{month:'long',year:'numeric'})}
function periodVirtuals(){const td=today(),{from,to}=rangeOf(sel),all=sel.mode==='all';
  if(!all&&to<td)return[];
  const f=all||from<td?td:from,t=all?addDays(td,60):to;let v=virtuals(f,t);
  if(all||diffDays(t,f)>7){const g={};v.forEach(x=>(g[x.repId]=g[x.repId]||[]).push(x));v=Object.values(g).map(a=>({...a[0],more:a.length-1}))}
  return v}

/* ---------- pickers ---------- */
const openMenus=new Set();
let popKey=null,popCfg=null,popClosed={key:null,t:0},lastScroll=0;
const wheelGest={t:0,start:null};
document.addEventListener('wheel',e=>{const now=Date.now();if(now-wheelGest.t>400)wheelGest.start=e.target;wheelGest.t=now},{capture:true,passive:true});
addEventListener('scroll',()=>{lastScroll=Date.now();if(!$('#pop').hidden)closePop()},{passive:true});
document.addEventListener('pointerdown',e=>{for(const m of openMenus)if(!m.parentNode.contains(e.target)){m.hidden=true;openMenus.delete(m)}
  if(!$('#pop').hidden&&!$('#pop').contains(e.target)){popClosed={key:popKey,t:Date.now()};closePop()}});
function makeWheel(el,o){
  el.classList.add('wheel');
  el.innerHTML=(o.title?'<span class="wl">'+esc(o.title)+'</span>':'')+'<button type="button" class="wv" aria-haspopup="listbox"><span class="drum"><s></s><b></b><s></s></span><i></i></button><div class="menu" role="listbox" hidden></div>';
  const btn=el.querySelector('.wv'),menu=el.querySelector('.menu'),[sp,sn]=btn.querySelectorAll('s'),bc=btn.querySelector('b'),bar=btn.querySelector('i'),drum=btn.querySelector('.drum');
  const roll=dir=>{if(drum.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)drum.animate([{transform:'translateY('+(dir>0?15:-15)+'px)',opacity:.35},{transform:'none',opacity:1}],{duration:150,easing:'cubic-bezier(.2,.8,.2,1)'})};
  if(o.width)btn.style.setProperty('--ww',o.width);
  const idx=()=>Math.max(0,o.items().findIndex(x=>x.k===o.get()));
  function draw(){const it=o.items(),i=idx();if(!it.length)return;sp.textContent=i>0?it[i-1].n:'';sn.textContent=i<it.length-1?it[i+1].n:'';
    bc.textContent=o.label?o.label(it[i]):it[i].n;btn.setAttribute('aria-label',o.name+': '+bc.textContent);
    if(o.bar){const b=o.bar();bar.style.width=b.w;btn.style.setProperty('--bar',b.c)}}
  function go(i,dir){const it=o.items();while(it[i]&&o.skip&&o.skip(it[i].k))i+=dir;i=Math.max(0,Math.min(it.length-1,i));
    if(o.skip&&o.skip(it[i].k))return;const ch=it[i].k!==o.get();if(ch){o.set(it[i].k);tick()}draw();if(ch)roll(dir)}
  function toggle(){if(!menu.hidden){menu.hidden=true;openMenus.delete(menu);return}
    for(const m of openMenus)m.hidden=true;openMenus.clear();
    const cur=o.get();menu.innerHTML=o.items().map(x=>'<button type="button" role="option" data-k="'+esc(x.k)+'" aria-selected="'+(x.k===cur)+'"'+(x.c?' style="--c:'+x.c+'"':'')+'>'+(x.c?'<i class="dot"></i>':'')+esc(x.n)+'</button>').join('');
    menu.hidden=false;openMenus.add(menu);(menu.querySelector('[aria-selected=true]')||menu.firstChild).scrollIntoView({block:'nearest'})}
  menu.onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=o.items().find(i=>String(i.k)===b.dataset.k);menu.hidden=true;openMenus.delete(menu);
    if(o.pick&&o.pick(x.k))return;const was=idx();o.set(x.k);draw();if(idx()!==was){tick();roll(idx()>was?1:-1)}};
  // Mouse wheel changes the value only when the scroll gesture began on the picker, so scrolling the page past it does nothing.
  btn.addEventListener('wheel',e=>{if(!btn.contains(wheelGest.start)||Date.now()-lastScroll<400)return;e.preventDefault();const d=e.deltaY>0?1:-1;go(idx()+d,d)},{passive:false});
  btn.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();go(idx()+1,1)}if(e.key==='ArrowUp'){e.preventDefault();go(idx()-1,-1)}if(e.key==='Escape'&&!menu.hidden){e.stopPropagation();toggle()}};
  // Drag to spin with a mouse; on a touchscreen the picker is tap-only so swipes scroll the page.
  let y=null,base=0,moved=false;
  btn.onpointerdown=e=>{if(e.pointerType==='touch')return;y=e.clientY;base=idx();moved=false;btn.setPointerCapture(e.pointerId)};
  btn.onpointermove=e=>{if(y===null)return;const dy=e.clientY-y;if(Math.abs(dy)>6)moved=true;if(moved){const n=Math.round(-dy/18);go(base+n,n>=0?1:-1)}};
  btn.onpointerup=btn.onpointercancel=()=>{y=null};
  btn.onclick=()=>{if(moved){moved=false;return}toggle()};
  draw();return{draw,btn};
}
function openPop(anchor,cfg,key){
  if(popClosed.key===key&&Date.now()-popClosed.t<400){popClosed.key=null;return}
  popKey=key;popCfg=cfg;drawPop();
  const p=$('#pop'),r=anchor.getBoundingClientRect();p.hidden=false;
  const w=p.offsetWidth,h=p.offsetHeight;
  p.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';
  p.style.top=(r.bottom+6+h>innerHeight?Math.max(8,r.top-6-h):r.bottom+6)+'px';
}
function drawPop(){$('#pop').innerHTML=popCfg.items().map(x=>x.sep?'<hr>':x.act?'<button type="button" role="menuitem" data-k="'+x.k+'">'+esc(x.n)+'</button>':'<button type="button" role="menuitemcheckbox" data-k="'+x.k+'" aria-checked="'+!!popCfg.on(x.k)+'"><span class="bx"></span>'+esc(x.n)+'</button>').join('')}
function closePop(){$('#pop').hidden=true;popKey=null;popCfg=null}
$('#pop').onclick=e=>{const b=e.target.closest('button');if(!b||!popCfg)return;const k=b.dataset.k;if(b.getAttribute('role')==='menuitem'){const c=popCfg;closePop();c.act(k)}else{popCfg.toggle(k);if(popCfg)drawPop()}};
function pickDate(inp,cb){inp.onchange=()=>{if(inp.value){inp.classList.add('hiddate');cb(inp.value);inp.value=''}};
  try{inp.showPicker()}catch(_){inp.classList.remove('hiddate');inp.focus()}}

const DUEOPTS=[{k:'today',n:'Today'},{k:'tom',n:'Tomorrow'},{k:'week',n:'This week'},{k:'7d',n:'1 week'},{k:'date',n:'Pick date…'},{k:'none',n:'No deadline'}];
const TIMEOPTS=DURS.map(m=>({k:m,n:fmtDur(m)}));
const dueWheel=(get,set,getDate,setDate,inp)=>({name:'Deadline',title:'Task due',items:()=>DUEOPTS,get,set,skip:k=>k==='date'&&!getDate(),
  label:x=>x.k==='date'&&getDate()?nice(getDate()):x.n,
  pick:k=>{if(k!=='date')return false;pickDate(inp,v=>{setDate(v);set('date')});return true}});
const timeWheel=(get,set,cat)=>({name:'Time needed',title:'Time for task',width:'96px',items:()=>TIMEOPTS,get,set,bar:()=>({w:wpct(get()),c:cvar(cat())})});
const repWheel=(get,set,anchor,key)=>({name:'Repeat',title:'Repeat',width:'128px',items:()=>REPS,get:()=>get().freq,set:k=>set({freq:k,days:k==='custom'?get().days:[]}),
  skip:k=>k==='custom'&&!get().days.length,
  label:x=>x.k==='custom'&&get().days.length?get().days.map(d=>DOW[d].slice(0,2)).join(' '):x.n,
  pick:k=>{if(k!=='custom')return false;if(get().freq!=='custom')set({freq:'custom',days:get().days});
    openPop(anchor(),{items:()=>DOWITEMS,on:d=>get().days.includes(+d),toggle:d=>{d=+d;const c=get().days;set({freq:'custom',days:c.includes(d)?c.filter(x=>x!==d):[...c,d].sort()})}},key);return true}});
function catPicker(el,get,set){
  const list=cats();
  if(list.length<=3){el.innerHTML='<span class="wl">Category</span><div class="chips seg">'+list.map(c=>'<button type="button" class="chip cat" style="--c:'+cvar(c.k)+'" data-k="'+esc(c.k)+'" aria-pressed="'+(c.k===get())+'">'+esc(c.n)+'</button>').join('')+'</div>';
    el.onclick=e=>{const b=e.target.closest('.chip');if(b)set(b.dataset.k)};return}
  el.onclick=null;el.innerHTML='<div></div>';
  makeWheel(el.firstChild,{name:'Category',title:'Category',width:'130px',items:()=>cats().map(c=>({k:c.k,n:c.n,c:cvar(c.k)})),get,set:k=>set(k),bar:()=>({w:'100%',c:cvar(get())})});
}

/* ---------- sound + confetti ---------- */
let actx=null;
function audio(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)()}catch(e){}return actx}
function tick(){if(!settings.sound)return;const a=audio();if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=1400;g.gain.setValueAtTime(.04,a.currentTime);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.04);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.05)}
function chime(level){if(!settings.sound)return;const a=audio();if(!a)return;
  const notes=level===2?[523.25,659.25,783.99,1046.5,783.99,1046.5,1318.5,1568]:level===1?[523.25,659.25,783.99,1046.5,1318.5]:[659.25,783.99,1046.5];
  notes.forEach((f,i)=>{const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*(level===2?.11:.09);o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.55);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.6)})}
const fx=$('#fx'),ctx=fx.getContext('2d');let parts=[],raf=0;
function confetti(x,y,n,gold){
  if(settings.confetti===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  fx.width=innerWidth*devicePixelRatio;fx.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  const cs=gold?['#e2b33a','#f6d77a','#b7860b','#ffffff','#5b2a8c']:['#5b2a8c','#1f9d55','#2f6fde','#e0352b','#e2b33a'];
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=3+Math.random()*8;parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-5,w:5+Math.random()*5,h:3+Math.random()*4,c:cs[i%cs.length],life:80+Math.random()*50,rot:Math.random()*6})}
  if(!raf)raf=requestAnimationFrame(step)}
function step(){ctx.clearRect(0,0,innerWidth,innerHeight);parts=parts.filter(p=>p.life-->0);
  for(const p of parts){p.vy+=.25;p.vx*=.985;p.x+=p.vx;p.y+=p.vy;p.rot+=.2;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=Math.min(1,p.life/30);ctx.fillStyle=p.c;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.restore()}
  raf=parts.length?requestAnimationFrame(step):0;if(!raf)ctx.clearRect(0,0,innerWidth,innerHeight)}
function bigWinFx(){chime(2);confetti(innerWidth*.25,innerHeight*.4,160,true);setTimeout(()=>confetti(innerWidth*.75,innerHeight*.4,160,true),220);setTimeout(()=>confetti(innerWidth/2,innerHeight*.25,200,true),450)}

let undoFn=null,tt=0;
function toast(m,fn){$('#tmsg').textContent=m;undoFn=fn;$('#tundo').hidden=!fn;$('#toast').classList.add('show');clearTimeout(tt);tt=setTimeout(()=>{$('#toast').classList.remove('show');undoFn=null},5000)}
$('#tundo').onclick=()=>{if(undoFn)undoFn();undoFn=null;$('#toast').classList.remove('show')};

/* ---------- quick add ---------- */
let addDue,addTime,addRep;
function drawAdd(){
  if(!cats().some(c=>c.k===add.cat))add.cat=cats()[0].k;
  catPicker($('#addcat'),()=>add.cat,k=>{add.cat=k;drawAdd()});
  addDue.draw();addTime.draw();addRep.draw();
  $('#addurg').setAttribute('aria-pressed',add.urgent);
  const tb=$('#addtags');tb.textContent=add.tags.length?(add.tags.length===1?TAGS.find(x=>x.k===add.tags[0]).n:add.tags.length+' tags')+' ▾':'Tags ▾';tb.classList.toggle('has',add.tags.length>0);
  const due=DUEOPTS.find(x=>x.k===add.due),rp=add.rep.freq==='none'?'':' · repeats';
  $('#addsum').textContent=catOf(add.cat).n+' · '+(add.due==='date'&&add.date?nice(add.date):due.n)+' · '+fmtDur(add.mins)+rp+(add.urgent?' · urgent':'')+'   Change ▾';
}
addDue=makeWheel($('#adddue'),dueWheel(()=>add.due,k=>{add.due=k;drawAdd()},()=>add.date,v=>{add.date=v},$('#adddate')));
addTime=makeWheel($('#addtime'),timeWheel(()=>add.mins,v=>{add.mins=v;drawAdd()},()=>add.cat));
addRep=makeWheel($('#addrep'),repWheel(()=>add.rep,v=>{add.rep=v;drawAdd()},()=>addRep.btn,'addrep'));
$('#addurg').onclick=()=>{add.urgent=!add.urgent;drawAdd()};
$('#addtags').onclick=e=>openPop(e.currentTarget,{items:()=>TAGS,on:k=>add.tags.includes(k),toggle:k=>{add.tags=add.tags.includes(k)?add.tags.filter(x=>x!==k):[...add.tags,k];drawAdd()}},'addtags');
$('#addsum').onclick=()=>{const f=$('#addform');f.classList.toggle('open');$('#addsum').setAttribute('aria-expanded',f.classList.contains('open'))};
$('#addform').onsubmit=e=>{e.preventDefault();const title=$('#addt').value.trim();if(!title){$('#addt').focus();return}
  if(dictOn&&dict)dict.stop().catch(()=>{});
  let t={id:'t-'+rid(),kind:'task',title,cat:add.cat,mins:add.mins,due:dueFor(add.due,add.date),status:'todo',urgent:add.urgent,tags:[...add.tags],notes:'',steps:[],created:Date.now()};
  t=applyRepeat(t,add.rep);
  // the date, repeat and flags go back to their defaults so the next task can't inherit them by accident
  add.due='today';add.date='';add.urgent=false;add.tags=[];add.rep={freq:'none',days:[]};
  $('#addt').value='';$('#addform').classList.remove('open');drawAdd();saveTask(t);$('#addt').focus()};
function drawPlanAdd(){
  if(!cats().some(c=>c.k===padd.cat))padd.cat=cats()[0].k;
  catPicker($('#plancat'),()=>padd.cat,k=>{padd.cat=k;drawPlanAdd()});planTime.draw()}
const planTime=makeWheel($('#plantime'),timeWheel(()=>padd.mins,v=>{padd.mins=v},()=>padd.cat));
const planDate=()=>sel.mode==='all'?today():sel.anchor;
$('#planform').onsubmit=e=>{e.preventDefault();const title=$('#plant').value.trim();if(!title){$('#plant').focus();return}
  $('#plant').value='';saveTask({id:'t-'+rid(),kind:'task',title,cat:padd.cat,mins:padd.mins,due:planDate(),status:'todo',urgent:false,tags:[],notes:'',steps:[],created:Date.now()});$('#plant').focus()};

/* ---------- view, filter, calendar ---------- */
const VIEWS=[{k:'today',n:'Today',m:'day'},{k:'week',n:'This week',m:'week'},{k:'month',n:'This month',m:'month'},{k:'all',n:'All',m:'all'}];
$('#viewseg').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=VIEWS.find(x=>x.k===b.dataset.k);sel={mode:v.m,anchor:today()};calYM=today().slice(0,7);ls.set('tt-view',v.k);render()};
$('#caltog').onclick=()=>{calOpen=!calOpen;render()};
const filterItems=()=>[{k:'all',n:'All tasks'},...cats().map(c=>({k:'c:'+c.k,n:c.n,c:cvar(c.k)})),{k:'urgent',n:'Urgent'},{k:'quick',n:'Quick wins (15m or less)'},...TAGS.map(t=>({k:'t:'+t.k,n:t.n}))];
const filtWheel=makeWheel($('#filt'),{name:'Filter',title:'Filter',width:'150px',items:filterItems,get:()=>filter,set:k=>{filter=k;render()}});
function pass(t){if(filter==='all')return true;if(filter==='urgent')return !!t.urgent;if(filter==='quick')return (t.mins||15)<=15;
  if(filter.startsWith('c:'))return t.cat===filter.slice(2);if(filter.startsWith('t:'))return tagsOf(t).includes(filter.slice(2));return true}
function loadMap(from,to){const m={},td=today(),at=d=>m[d]=m[d]||{n:0,mins:0,cats:{},done:0};
  const bump=t=>{const x=at(t.due),v=t.mins||15;x.n++;x.mins+=v;x.cats[t.cat]=(x.cats[t.cat]||0)+v};
  for(const t of Object.values(tasks)){if(t.status==='done'){const d=doneOn(t);if(d>=from&&d<=to)at(d).done++}else if(t.due&&t.due>=from&&t.due<=to)bump(t)}
  if(to>=td)virtuals(from<td?td:from,to).forEach(bump);return m}
function calHTML(){
  const [y,mo]=calYM.split('-').map(Number),first=calYM+'-01',last=calYM+'-'+pad(dim(y,mo)),s0=(settings.weekEnd+1)%7;
  const gs=addDays(first,-((parse(first).getDay()-s0+7)%7)),weeks=Math.ceil((diffDays(last,gs)+1)/7),lm=loadMap(gs,addDays(gs,weeks*7-1)),{from,to}=rangeOf(sel),td=today();
  let h='<div class="calhead"><h3>'+esc(parse(first).toLocaleDateString(undefined,{month:'long',year:'numeric'}))+'</h3><div class="segv">'+
    [['day','Day'],['week','Week'],['month','Month'],['all','All']].map(([k,n])=>'<button type="button" data-cm="'+k+'" aria-pressed="'+(sel.mode===k)+'">'+n+'</button>').join('')+
    '</div><button type="button" class="icon" data-cal="prev" aria-label="Previous month">‹</button><button type="button" class="pill" data-cal="today" style="height:40px">Today</button><button type="button" class="icon" data-cal="next" aria-label="Next month">›</button></div>';
  h+='<div class="caldow">'+[0,1,2,3,4,5,6].map(i=>'<span>'+DOW[(s0+i)%7]+'</span>').join('')+'</div><div class="calgrid">';
  for(let i=0;i<weeks*7;i++){const d=addDays(gs,i),L=lm[d],inr=sel.mode!=='all'&&d>=from&&d<=to;
    h+='<button type="button" class="cd'+(d.slice(0,7)!==calYM?' out':'')+(inr?' in':'')+(d===td?' now':'')+(sel.mode!=='all'&&d===sel.anchor?' anc':'')+'" data-d="'+d+'" aria-label="'+esc(nice(d))+(L&&L.n?', '+L.n+' to do':'')+'"><b>'+parse(d).getDate()+'</b>'+
      (L&&L.n?'<small>'+L.n+' · '+fmtDur(L.mins)+'</small>':L&&L.done?'<small>'+L.done+' done</small>':'')+
      (L&&L.n?'<span class="ld">'+Object.entries(L.cats).map(([k,v])=>'<i style="width:'+(v/L.mins*100)+'%;background:'+cvar(k)+'"></i>').join('')+'</span>':'')+'</button>'}
  return h+'</div>'}
function calClick(e){const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cal){const[y,m]=calYM.split('-').map(Number);
    if(b.dataset.cal==='today'){calYM=today().slice(0,7);sel={mode:sel.mode==='all'?'day':sel.mode,anchor:today()}}
    else{calYM=ymd(new Date(y,m-1+(b.dataset.cal==='next'?1:-1),1)).slice(0,7);if(sel.mode==='month')sel={mode:'month',anchor:calYM+'-01'}}
    render();return}
  if(b.dataset.cm){sel={mode:b.dataset.cm,anchor:sel.anchor};const p=preset();if(p)ls.set('tt-view',p);render();return}
  if(b.dataset.d){const d=b.dataset.d;if(moving){moveTo(moving,d);return}sel={mode:sel.mode==='all'?'day':sel.mode,anchor:d};calYM=d.slice(0,7);render()}}
$('#minical').onclick=calClick;$('#plancal').onclick=calClick;
function moveTo(id,d){const t=getT(id);moving=null;if(!t){render();return}upd(t,{due:d});toast('Moved to '+nice(d),undoTo(t))}

/* ---------- rows and lists ---------- */
function rowHTML(t,sec){
  const td=today(),done=t.status==='done',steps=t.steps||[],sd=steps.filter(s=>s.d).length,g=tagsOf(t),r=t.repId&&rules[t.repId];
  const over=!done&&t.due&&t.due<td,isToday=!done&&t.due===td;
  const cls=['task',isToday?'today':'',over?'over':'',t.urgent&&!done?'urg':'',isStarted(t)&&!done?'started':'',done?'done':'',t.virtual?'virt':''].join(' ');
  const due=done?(sec==='fin'?'Finished '+nice(doneOn(t)):''):over?'Was due '+nice(t.due):(t.due&&t.due>addDays(td,1)&&sec!=='day')?nice(t.due):'';
  const tg=[t.urgent?'<span class="tg urgent">Urgent</span>':'',...g.map(k=>{const x=TAGS.find(y=>y.k===k);return x?'<span class="tg '+k+'">'+x.n+'</span>':''})].join('');
  const meta=[tg,due?'<span>'+esc(due)+'</span>':'',steps.length?'<span>'+sd+'/'+steps.length+' steps</span>':'',r?'<span>Repeats '+esc(repLabel(r).replace(/^./,c=>c.toLowerCase()))+(t.more?', '+t.more+' more ahead':'')+'</span>':'',t.notes?'<span>Notes</span>':'',t.sample?'<span>Sample</span>':''].join('');
  let acts='';
  if(!done){
    if(sec==='tray'&&sel.mode!=='all')acts+='<button class="act" data-a="put">Put on '+esc(short(sel.anchor))+'</button>';
    else if(nav==='plan')acts+='<button class="act hidephone" data-a="move">Move</button>';
    else if(!t.due||t.due>td)acts+='<button class="act hidephone" data-a="pull">Do today</button>';
    acts+='<button class="act" data-a="tags" aria-haspopup="menu">Tags ▾</button>'}
  return '<li class="'+cls+'" data-id="'+esc(t.id)+'"'+(nav==='plan'&&!done?' draggable="true"':'')+' style="--c:'+cvar(t.cat)+';--w:'+wpct(t.mins||15)+'"><button class="chk" data-a="chk" aria-label="'+(done?'Mark not done':'Mark done')+'"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i></button>'+
    '<div class="body" data-a="open"><div class="t">'+esc(shown(t))+'</div>'+(meta?'<div class="meta">'+meta+'</div>':'')+'</div><span class="dur">'+fmtDur(t.mins||15)+'</span>'+acts+'</li>';
}
const order=(a,b)=>(!!b.urgent-!!a.urgent)||((a.due||'9')<(b.due||'9')?-1:(a.due||'9')>(b.due||'9')?1:0)||(isStarted(b)-isStarted(a))||(a.created||0)-(b.created||0);
function secHTML(k,label,list,empty){
  if(!list.length&&!empty)return'';
  list=[...list].sort(k==='done'||k==='fin'?(a,b)=>b.doneAt-a.doneAt:order);
  const mins=list.reduce((s,t)=>s+(t.mins||15),0);
  return '<section class="'+k+'"><h2>'+esc(label)+'<span>'+(list.length?list.length+' · '+fmtDur(mins):'')+'</span></h2>'+(list.length?'<ul>'+list.map(t=>rowHTML(t,k)).join('')+'</ul>':empty)+'</section>'}
function byDay(list){const m={},td=today();list.forEach(t=>(m[t.due]=m[t.due]||[]).push(t));
  return Object.keys(m).sort().map(d=>['day',(d===td?'Today · ':d===addDays(td,1)?'Tomorrow · ':'')+nice(d),m[d]])}
function taskSections(){
  const td=today(),tm=addDays(td,1),{from,to}=rangeOf(sel),all=sel.mode==='all',cur=all||(from<=td&&td<=to),real=Object.values(tasks);
  const pool=[...real.filter(t=>t.status!=='done'),...periodVirtuals()].filter(pass),S=[];
  if(cur){
    const inR=t=>t.due&&t.due>td&&(all||t.due<=to),we=eowOf(td);
    S.push(['over','Overdue',pool.filter(t=>t.due&&t.due<td)]);
    S.push(['today','Today',pool.filter(t=>t.due===td)]);
    if(sel.mode!=='day'){
      S.push(['tom','Tomorrow',pool.filter(t=>t.due===tm&&inR(t))]);
      if(sel.mode==='week')S.push(['week','Rest of this week',pool.filter(t=>t.due>tm&&inR(t))]);
      else{S.push(['week','This week',pool.filter(t=>t.due>tm&&t.due<=we&&inR(t))]);
        S.push(['later',all?'Later':'Later this month',pool.filter(t=>t.due>tm&&t.due>we&&inR(t))]);
        if(all)S.push(['none','No deadline',pool.filter(t=>!t.due)])}}
    S.push(['done','Done today',real.filter(t=>t.status==='done'&&doneOn(t)===td&&pass(t))]);
  }else{
    S.push(...byDay(pool.filter(t=>t.due&&t.due>=from&&t.due<=to)));
    S.push(['fin','Finished in this period',real.filter(t=>t.status==='done'&&doneOn(t)>=from&&doneOn(t)<=to&&pass(t))]);
  }
  return{S,cur}}
function renderTasks(){
  $('#viewseg').innerHTML=VIEWS.map(v=>'<button type="button" data-k="'+v.k+'" aria-pressed="'+(preset()===v.k)+'">'+v.n+'</button>').join('');
  if(!filterItems().some(x=>x.k===filter))filter='all';filtWheel.draw();
  $('#caltog').setAttribute('aria-pressed',calOpen);$('#caltog').textContent=calOpen?'Calendar ▴':'Calendar ▾';
  $('#selnote').innerHTML='Showing <b>'+esc(selLabel())+'</b>'+(filter!=='all'?' · filtered':'');
  $('#minical').hidden=!calOpen;if(calOpen)$('#minical').innerHTML=calHTML();
  const{S,cur}=taskSections(),n=Object.keys(tasks).length,doneToday=Object.values(tasks).some(t=>t.status==='done'&&doneOn(t)===today());
  const hasOver=S.some(s=>s[0]==='over'&&s[2].length);
  let h='';
  for(const [k,label,list] of S){
    let empty='';
    if(k==='today')empty=!ready?'<div class="empty">Loading…</div>':!n?'<div class="sample"><span class="empty">Your list is empty.</span><button class="pill" id="loadsample">Show me with sample tasks</button></div>':(doneToday&&!hasOver&&filter==='all')?'<div class="clear">Today is clear. Nice work'+(settings.name?', '+esc(settings.name):'')+'.</div>':'<div class="empty">Nothing due today'+(filter!=='all'?' in this filter':'')+'.</div>';
    h+=secHTML(k,label,list,empty)}
  if(!cur&&!S.some(s=>s[2].length))h='<div class="empty" style="margin-top:14px">Nothing scheduled for this period.</div>';
  $('#list').innerHTML=h;
}
function renderPlan(){
  $('#plancal').innerHTML=calHTML();
  const mv=moving&&getT(moving),mb=$('#moving');mb.hidden=!mv;
  if(mv){mb.innerHTML='<span>Tap a day on the calendar to move "'+esc(mv.title)+'".</span><button type="button" class="link" id="movecancel">Cancel</button>'}
  $('#planlbl').textContent='Add a task for '+nice(planDate());
  const td=today(),{from,to}=rangeOf(sel),all=sel.mode==='all',cur=all||(from<=td&&td<=to),real=Object.values(tasks);
  const pool=[...real.filter(t=>t.status!=='done'),...periodVirtuals()],S=[];
  if(cur)S.push(['over','Overdue',pool.filter(t=>t.due&&t.due<td)]);
  S.push(...byDay(pool.filter(t=>t.due&&(all?t.due>=td:(t.due>=from&&t.due<=to&&!(cur&&t.due<td))))));
  if(!all&&from<=td)S.push(['fin','Finished',real.filter(t=>t.status==='done'&&doneOn(t)>=from&&doneOn(t)<=to)]);
  let h='<div class="selnote" style="margin-top:14px">Showing <b>'+esc(selLabel())+'</b></div>';
  if(!S.some(s=>s[2].length))h+='<div class="empty">Nothing scheduled here yet.</div>';
  for(const [k,label,list] of S)h+=secHTML(k,label,list,'');
  const tray=pool.filter(t=>!t.due);
  h+=secHTML('tray','No date yet',tray,tray.length?'':'<div class="empty">Tasks with no deadline wait here until you give them a day.</div>');
  $('#planlist').innerHTML=h;
}
function applyLook(){const a=(W&&W.accent)||settings.accent||'ink',ink=!PAL.includes(a),st=document.documentElement.style;
  st.setProperty('--accent',ink?'var(--ink)':'var(--p-'+a+')');st.setProperty('--on-accent',ink?'var(--bg)':'light-dark(#fff,#14161a)');st.setProperty('--ringc',ink?'var(--p-green)':'var(--p-'+a+')')}
function render(){
  const d=new Date(),td=today(),nm=settings.name,wd=d.toLocaleDateString(undefined,{weekday:'long'});
  applyLook();
  $('#hday').textContent=nm?nm+"'s tasks":wd;
  const all=Object.values(tasks),left=all.filter(t=>t.status!=='done'&&t.due&&t.due<=td),doneToday=all.filter(t=>t.status==='done'&&doneOn(t)===td).length;
  if(ready)$('#hsub').textContent=(nm?wd+', ':'')+d.toLocaleDateString(undefined,{month:'long',day:'numeric'})+' · '+(left.length?left.length+' left today, about '+fmtDur(left.reduce((s,t)=>s+(t.mins||15),0)):'nothing left today');
  const tot=left.length+doneToday,f=tot?doneToday/tot:0,C=2*Math.PI*22;
  $('#ring').innerHTML='<circle cx="27" cy="27" r="22" fill="none" stroke="var(--soft)" stroke-width="6"/><circle cx="27" cy="27" r="22" fill="none" stroke="var(--ringc)" stroke-width="6" stroke-linecap="round" stroke-dasharray="'+(C*f)+' '+C+'" transform="rotate(-90 27 27)"/><text x="27" y="31" text-anchor="middle" font-size="12" font-weight="600" fill="currentColor">'+doneToday+'/'+tot+'</text>';
  document.querySelectorAll('[data-nav]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.nav===nav));
  if(nav==='tasks')renderTasks();else if(nav==='plan')renderPlan();else renderProgress();
}

/* ---------- row actions ---------- */
const busy=new Set();let swiped=0;
function complete(t,el){
  if(busy.has(t.id))return;busy.add(t.id);
  const td=today(),r=el.getBoundingClientRect(),win=tagsOf(t).includes('win');
  const wasLeft=Object.values(tasks).filter(x=>x.status!=='done'&&x.due&&x.due<=td).length;
  const clearDay=!t.virtual&&t.due&&t.due<=td&&wasLeft===1;
  el.closest('.task').classList.add('done');
  if(win)bigWinFx();else{chime(clearDay?1:0);confetti(r.left+r.width/2,r.top+r.height/2,clearDay?220:70)}
  if(clearDay&&!win)setTimeout(()=>confetti(innerWidth/2,innerHeight/3,160),250);
  setTimeout(()=>{busy.delete(t.id);upd(t,{status:'done',doneAt:Date.now(),tags:tagsOf(t).filter(x=>x!=='started')});
    const pt=pastTitle(t.title);toast(win?'BIG WIN: '+pt+'!':clearDay?'Today is clear!':pt!==t.title?pt:'Done: '+t.title,undoTo(t))},350);
}
function pushDay(t){const td=today(),d=addDays(!t.due||t.due<td?td:t.due,1);upd(t,{due:d});toast('Moved to '+nice(d),undoTo(t))}
const ROWMENU=()=>[{k:'urgent',n:'Urgent'},...TAGS,{sep:1},{k:'a:today',n:'Move to today',act:1},{k:'a:tom',n:'Move to tomorrow',act:1},{k:'a:pick',n:'Move to a date…',act:1}];
function onListClick(e){
  if(e.target.id==='loadsample'){addSamples();return}
  if(e.target.id==='movecancel'){moving=null;render();return}
  if(Date.now()-swiped<400)return;
  const el=e.target.closest('[data-a]'),li=e.target.closest('.task');if(!el||!li)return;
  const id=li.dataset.id,t=getT(id);if(!t)return;const a=el.dataset.a;
  if(a==='chk'){if(t.status==='done')saveTask({...t,status:'todo',doneAt:null});else complete(t,el)}
  else if(a==='tags')openPop(el,{items:ROWMENU,on:k=>{const x=getT(id);return !!x&&(k==='urgent'?!!x.urgent:tagsOf(x).includes(k))},
    toggle:k=>{const x=getT(id);if(!x)return;if(k==='urgent')upd(x,{urgent:!x.urgent});else{const g=tagsOf(x);upd(x,{status:'todo',tags:g.includes(k)?g.filter(y=>y!==k):[...g,k]})}},
    act:k=>{const x=getT(id);if(!x)return;if(k==='a:pick'){pickDate($('#movedate'),v=>moveTo(id,v));return}moveTo(id,k==='a:today'?today():addDays(today(),1))}},'row:'+id);
  else if(a==='pull'){upd(t,{due:today()});toast('Moved to today',undoTo(t))}
  else if(a==='put')moveTo(id,sel.anchor);
  else if(a==='move'){moving=moving===id?null:id;render();$('#plancal').scrollIntoView({behavior:'smooth',block:'nearest'})}
  else if(a==='open')openSheet(id);
}
function swipeable(root){let s=null;
  const reset=li=>{li.style.transition='';li.style.transform='';li.style.opacity=''};
  root.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;const li=e.target.closest('.task');if(!li||li.classList.contains('done'))return;s={li,x:e.clientX,y:e.clientY,dx:0,on:false}});
  root.addEventListener('pointermove',e=>{if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;
    if(!s.on){if(Math.abs(dx)>14&&Math.abs(dx)>Math.abs(dy)*1.5)s.on=true;else{if(Math.abs(dy)>14)s=null;return}}
    s.dx=dx;s.li.style.transition='none';s.li.style.transform='translateX('+dx+'px)';s.li.style.opacity=String(1-Math.min(.5,Math.abs(dx)/300))});
  root.addEventListener('pointerup',()=>{if(!s)return;const{li,dx,on}=s;s=null;reset(li);if(!on)return;swiped=Date.now();
    const t=getT(li.dataset.id);if(!t)return;if(dx>90)complete(t,li.querySelector('.chk'));else if(dx<-90)pushDay(t)});
  root.addEventListener('pointercancel',()=>{if(s){reset(s.li);s=null}});
}
for(const q of ['#list','#planlist']){$(q).addEventListener('click',onListClick);swipeable($(q))}
$('#moving').addEventListener('click',onListClick);
$('#planlist').addEventListener('dragstart',e=>{const li=e.target.closest('.task');if(li)e.dataTransfer.setData('text/plain',li.dataset.id)});
$('#plancal').addEventListener('dragover',e=>{const c=e.target.closest('.cd');if(!c)return;e.preventDefault();document.querySelectorAll('.cd.drop').forEach(x=>x.classList.remove('drop'));c.classList.add('drop')});
$('#plancal').addEventListener('dragleave',e=>{const c=e.target.closest('.cd');if(c)c.classList.remove('drop')});
$('#plancal').addEventListener('drop',e=>{const c=e.target.closest('.cd');if(!c)return;e.preventDefault();const id=e.dataTransfer.getData('text/plain');if(id)moveTo(id,c.dataset.d)});

/* ---------- navigation ---------- */
function route(){const h=location.hash;nav=h==='#progress'?'progress':h==='#plan'?'plan':'tasks';
  $('#tasksview').hidden=nav!=='tasks';$('#planview').hidden=nav!=='plan';$('#progview').hidden=nav!=='progress';
  if(nav!=='plan')moving=null;
  render();
  if(nav==='progress'){const ws=sowOf(today());if(!route.cel&&Object.values(tasks).some(t=>t.status==='done'&&tagsOf(t).includes('win')&&doneOn(t)>=ws)){route.cel=1;setTimeout(bigWinFx,300)}}else route.cel=0}
addEventListener('hashchange',route);
function go(n){const h=n==='tasks'?'':n;if(location.hash.replace('#','')===h){route();return}location.hash=h;if(!h)route()}
$('#topnav').onclick=$('#tabbar').onclick=e=>{const b=e.target.closest('[data-nav]');if(b)go(b.dataset.nav)};

/* ---------- progress ---------- */
function renderProgress(){
  const all=Object.values(tasks),td=today(),ws=sowOf(td),we=eowOf(td);
  const wk=all.filter(t=>t.status==='done'&&doneOn(t)>=ws&&doneOn(t)<=we);
  const mins=wk.reduce((s,t)=>s+(t.mins||15),0);
  const withDue=wk.filter(t=>t.due),ontime=withDue.filter(t=>doneOn(t)<=t.due).length;
  let streak=0,dd=td;const has=d=>all.some(t=>t.status==='done'&&doneOn(t)===d);
  if(!has(dd))dd=addDays(dd,-1);while(has(dd)){streak++;dd=addDays(dd,-1)}
  const isWin=t=>tagsOf(t).includes('win'),winsWk=wk.filter(isWin);
  const days=[...Array(7)].map((_,i)=>addDays(ws,i)),per=days.map(d=>all.filter(t=>t.status==='done'&&doneOn(t)===d)),mx=Math.max(1,...per.map(p=>p.length));
  const bars=days.map((d,i)=>{const p=per[i],segs=cats().map(c=>{const n=p.filter(t=>t.cat===c.k).length;return n?'<i style="height:'+(n/mx*130)+'px;background:'+cvar(c.k)+'"></i>':''}).join('');
    const other=p.filter(t=>!cats().some(c=>c.k===t.cat)).length;
    return '<div class="bar'+(d===td?' now':'')+'"><em>'+(p.length||'')+'</em><div class="stk">'+segs+(other?'<i style="height:'+(other/mx*130)+'px;background:var(--p-gray)"></i>':'')+(p.length?'':'<i style="height:4px"></i>')+'</div><small>'+DOW[parse(d).getDay()]+'</small></div>'}).join('');
  const byCat=cats().map(c=>({c,m:wk.filter(t=>t.cat===c.k).reduce((s,t)=>s+(t.mins||15),0)})),cm=Math.max(1,...byCat.map(x=>x.m));
  const top=[...wk].sort((a,b)=>(isWin(b)-isWin(a))||(!!b.urgent-!!a.urgent)||((b.mins||15)-(a.mins||15))).slice(0,5);
  const inWorks=all.filter(t=>t.status!=='done'&&isWin(t));
  const recent=all.filter(t=>t.status==='done'&&isWin(t)&&doneOn(t)<ws&&t.doneAt>Date.now()-30*864e5).sort((a,b)=>b.doneAt-a.doneAt);
  const overdue=all.filter(t=>t.status!=='done'&&t.due&&t.due<td).length;
  let h='<div class="stats">';
  h+=winsWk.length?'<div class="card wins"><h3>'+(winsWk.length===1?'A big win this week!':winsWk.length+' big wins this week!')+'</h3><ul class="acc" style="list-style:none;padding:0">'+winsWk.map(t=>'<li><b>'+esc(shown(t))+'</b> <small>· '+nice(doneOn(t))+'</small></li>').join('')+'</ul></div>'
    :'<div class="card"><h3>No big wins logged yet this week</h3><div class="empty" style="padding:0">'+(inWorks.length?'In the works: '+inWorks.slice(0,3).map(t=>esc(t.title)).join(', ')+'.':'Tag a task "Big win" and it gets celebrated here when you finish it.')+'</div></div>';
  h+='<div class="card"><h3>This week · '+nice(ws)+' to '+nice(we)+'</h3><div class="nums">'+
    '<div class="num"><b>'+wk.length+'</b><span>tasks done</span></div>'+
    '<div class="num"><b>'+fmtDur(mins)+'</b><span>of work finished</span></div>'+
    '<div class="num"><b>'+(withDue.length?Math.round(ontime/withDue.length*100)+'%':'–')+'</b><span>done on time</span></div>'+
    '<div class="num"><b>'+streak+'</b><span>day streak'+(overdue?' · '+overdue+' overdue now':'')+'</span></div></div></div>';
  h+='<div class="card"><h3>Tasks finished each day</h3><div class="bars">'+bars+'</div></div>';
  h+='<div class="card"><h3>Time spent by category this week</h3>'+byCat.map(x=>'<div class="hrow" style="--c:'+cvar(x.c.k)+'"><span>'+esc(x.c.n)+'</span><div class="tr"><i style="width:'+(x.m/cm*100)+'%"></i></div><b>'+(x.m?fmtDur(x.m):'0')+'</b></div>').join('')+'</div>';
  h+='<div class="card"><h3>Top accomplishments this week</h3>'+(top.length?'<ol class="acc">'+top.map(t=>'<li>'+esc(shown(t))+' <small>· '+esc(catOf(t.cat).n)+' · '+fmtDur(t.mins||15)+(isWin(t)?' · Big win':'')+'</small></li>').join('')+'</ol>':'<div class="empty" style="padding:0">Finish a task and it shows up here.</div>')+'</div>';
  if(recent.length)h+='<div class="card"><h3>Earlier big wins (last 30 days)</h3><ul class="acc" style="list-style:none;padding:0">'+recent.map(t=>'<li>'+esc(shown(t))+' <small>· '+nice(doneOn(t))+'</small></li>').join('')+'</ul></div>';
  $('#progview').innerHTML=h+'</div>';
}

/* ---------- sheets ---------- */
let sheetMode=null,edit=null,sheetRep=null;
function openVeil(mode){sheetMode=mode;$('#veil').classList.add('open')}
function closeSheet(){$('#veil').classList.remove('open');sheetMode=null;edit=null}
function openSheet(id){
  const t=getT(id);if(!t)return;const r=t.repId&&rules[t.repId];
  edit={...t,tags:tagsOf(t),steps:(t.steps||[]).map(s=>({...s})),rep:r?{freq:r.anchor?(r.freq||'custom'):'custom',days:[...(r.days||[])]}:{freq:'none',days:[]}};
  edit.dueKey=!edit.due?'none':edit.due===today()?'today':edit.due===addDays(today(),1)?'tom':'date';
  drawSheet();openVeil('edit');
}
function drawSheet(){
  const e=edit,flag=[{k:'urgent',n:'Urgent'},...TAGS];
  $('#sheet').innerHTML='<h3>Edit task</h3>'+
  '<div class="field"><label for="et">Task</label><input type="text" id="et" value="'+esc(e.title)+'"></div>'+
  '<div class="field"><div class="opts" style="margin:0"><div class="catbox" id="ecat"></div><div id="edue"></div><div id="etime"></div><div id="erep"></div><input type="date" id="edate" class="hiddate" tabindex="-1" aria-hidden="true"></div></div>'+
  '<div class="field"><span class="lbl">Flags</span><div class="chips" id="eflags">'+flag.map(x=>'<button type="button" class="chip" data-f="'+x.k+'" aria-pressed="'+(x.k==='urgent'?!!e.urgent:e.tags.includes(x.k))+'">'+x.n+'</button>').join('')+'</div></div>'+
  '<div class="field"><span class="lbl">Steps</span><ul class="steps" id="esteps">'+e.steps.map((s,i)=>'<li><button type="button" class="chk" data-i="'+i+'" aria-label="Toggle step" style="width:36px;height:36px;--c:'+cvar(e.cat)+'"><i style="width:22px;height:22px;'+(s.d?'background:var(--c)':'')+'"></i></button><input type="text" data-s="'+i+'" value="'+esc(s.t)+'" style="flex:1;border:1px solid var(--line);background:var(--soft);border-radius:10px;padding:8px 10px"><button type="button" class="act" data-x="'+i+'" aria-label="Remove step">✕</button></li>').join('')+
    '</ul><div class="addrow" style="margin-top:8px"><input id="enew" placeholder="Add a step and press Enter"></div></div>'+
  '<div class="field"><label for="enotes">Notes</label><textarea id="enotes">'+esc(e.notes)+'</textarea></div>'+
  '<div class="row"><button type="button" class="pill danger" id="edel">'+(e.repId&&rules[e.repId]?'Delete this one':'Delete')+'</button><span style="display:flex;gap:8px"><button type="button" class="pill" id="ecancel">Cancel</button><button type="button" class="go" id="esave">Save</button></span></div>';
  catPicker($('#ecat'),()=>edit.cat,k=>{grab();edit.cat=k;drawSheet()});
  makeWheel($('#edue'),dueWheel(()=>edit.dueKey,k=>{edit.dueKey=k;edit.due=k==='date'?edit.due:dueFor(k)},()=>edit.dueKey==='date'?edit.due:'',v=>{edit.due=v},$('#edate')));
  makeWheel($('#etime'),timeWheel(()=>edit.mins||15,v=>{edit.mins=v},()=>edit.cat));
  sheetRep=makeWheel($('#erep'),repWheel(()=>edit.rep,v=>{edit.rep=v;sheetRep&&sheetRep.draw()},()=>sheetRep.btn,'erep'));
}
function grab(){if(!edit)return;edit.title=$('#et').value;edit.notes=$('#enotes').value;
  document.querySelectorAll('#esteps input[data-s]').forEach(i=>edit.steps[+i.dataset.s].t=i.value)}
function sheetEditClick(b){
  if(b.closest('.wheel')||b.closest('#ecat'))return;
  grab();
  if(b.dataset.f){const k=b.dataset.f;if(k==='urgent')edit.urgent=!edit.urgent;else edit.tags=edit.tags.includes(k)?edit.tags.filter(x=>x!==k):[...edit.tags,k];drawSheet()}
  else if(b.dataset.i!==undefined&&b.closest('#esteps')){const s=edit.steps[+b.dataset.i];s.d=!s.d;drawSheet()}
  else if(b.dataset.x!==undefined){edit.steps.splice(+b.dataset.x,1);drawSheet()}
  else if(b.id==='ecancel')closeSheet();
  else if(b.id==='edel'){const t=getT(edit.id),r=t&&t.repId&&rules[t.repId];
    if(r){const d=t.repDate||t.due;if(d&&!(r.skip||[]).includes(d))saveRule({...r,skip:[...(r.skip||[]),d]})}
    const was=tasks[edit.id];delTask(edit.id);closeSheet();toast('Task deleted',was?()=>saveTask(was):null)}
  else if(b.id==='esave'){
    if(!edit.title.trim()){$('#et').focus();return}
    const{dueKey,rep,virtual,more,...t0}=edit,oldId=t0.id;
    t0.title=t0.title.trim();t0.steps=t0.steps.filter(s=>s.t.trim());if(t0.status==='started')t0.status='todo';
    const t=applyRepeat(t0,rep);
    if(t.id!==oldId&&tasks[oldId])delTask(oldId,true);
    closeSheet();saveTask(t,true);genRecurring();render()}
}
$('#sheet').addEventListener('keydown',ev=>{if(sheetMode==='edit'&&ev.target.id==='enew'&&ev.key==='Enter'){ev.preventDefault();const v=ev.target.value.trim();if(!v)return;grab();edit.steps.push({t:v,d:false});drawSheet();$('#enew').focus()}});
$('#veil').onclick=e=>{if(e.target.id==='veil'&&sheetMode!=='setup')closeSheet()};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(!$('#pop').hidden){closePop();return}if(sheetMode&&sheetMode!=='setup')closeSheet();else if(moving){moving=null;render()}}
  if(e.key==='n'&&!/input|textarea/i.test(document.activeElement.tagName)&&!sheetMode&&!W&&nav==='tasks'&&$('#auth').hidden){e.preventDefault();$('#addt').focus()}});

/* ---------- welcome: one question at a time, each sliding in from the right ---------- */
const WN=6,celOf=()=>settings.confetti===false?'quiet':settings.sound===false?'silent':'full';
function openWelcome(){
  setupShown=true;
  W={step:0,name:settings.name||'',cats:cats().map(c=>({...c})),weekEnd:settings.weekEnd,accent:settings.accent||'ink',cel:celOf(),custom:false};
  $('#wstage').innerHTML='';$('#welcome').hidden=false;drawW(1)}
function wHTML(){
  const s=W.step,nm=W.name?', '+esc(W.name):'';
  const foot=(label,extra)=>'<div class="wfoot">'+(s?'<button type="button" class="link" id="wback">Back</button>':'<span></span>')+'<span class="wbtns">'+(extra||'')+'<button type="button" class="go" id="wnext">'+label+'</button></span></div>';
  if(s===0)return '<h2>What should I call you?</h2><p>A first name is plenty.</p><input class="winput" id="wname" value="'+esc(W.name)+'" placeholder="Your name" autocomplete="given-name" enterkeyhint="next" maxlength="30">'+foot('Continue');
  if(s===1){
    if(!W.custom)return '<h2>'+(W.name?'Good to meet you'+nm+'. ':'')+'What do you want to keep track of?</h2><p>Tasks are sorted into categories, each with its own color. Here is where things stand.</p><div class="wcats">'+W.cats.map(c=>'<span class="wcat" style="--c:var(--p-'+esc(c.col)+')">'+esc(c.n)+'</span>').join('')+'</div>'+foot('Keep these','<button type="button" class="pill" id="wcustom">Customize</button>');
    return '<h2>Make them yours</h2><p>Rename, recolor (tap a dot), remove or add. Up to eight.</p><div class="wedit">'+W.cats.map((c,i)=>'<div class="catrow"><button type="button" class="sw" data-wsw="'+i+'" style="--c:var(--p-'+esc(c.col)+')" aria-label="Change color"></button><input type="text" data-wcn="'+i+'" value="'+esc(c.n)+'" aria-label="Category name" maxlength="24"><button type="button" class="act" data-wcd="'+i+'"'+(W.cats.length<2?' disabled':'')+' aria-label="Remove">✕</button></div>').join('')+'</div>'+(W.cats.length<8?'<button type="button" class="chip" id="wcadd" style="margin-top:10px">+ Add another</button>':'')+foot('Continue')}
  if(s===2)return '<h2>When does your week end?</h2><p>"This week" deadlines land on that day.</p><div class="wchoices">'+[[5,'Friday'],[6,'Saturday'],[0,'Sunday']].map(([v,n])=>'<button type="button" class="wchoice" data-wk="'+v+'" aria-pressed="'+(W.weekEnd===v)+'">'+n+'</button>').join('')+'</div>'+foot('Continue');
  if(s===3)return '<h2>Pick a color for the app</h2><p>It tints buttons, the calendar and your progress ring.</p><div class="swatches">'+['ink',...PAL.filter(p=>p!=='gray')].map(p=>'<button type="button" class="swatch" data-wac="'+p+'" style="--c:'+(p==='ink'?'var(--ink)':'var(--p-'+p+')')+'" aria-pressed="'+(W.accent===p)+'" aria-label="'+(p==='ink'?'Classic':p)+'"></button>').join('')+'</div>'+foot('Continue');
  if(s===4)return '<h2>When you finish a task…</h2><p>Pick how much fanfare you want.</p><div class="wchoices">'+[['full','Confetti and a chime'],['silent','Confetti, no sound'],['quiet','Keep it quiet']].map(([v,n])=>'<button type="button" class="wchoice" data-cel="'+v+'" aria-pressed="'+(W.cel===v)+'">'+n+'</button>').join('')+'</div>'+foot('Continue');
  const has=Object.keys(tasks).length>0;
  return '<h2>You are all set'+nm+'.</h2><p>Everything here can be changed later in Settings.</p>'+foot(has?'Go to my tasks':'Start with a clean list',has?'':'<button type="button" class="pill" id="wsample">Show me sample tasks</button>')}
function drawW(dir){
  const st=$('#wstage'),old=st.firstElementChild,el=document.createElement('div');
  el.className='wstep '+(dir>0?'in-r':dir<0?'in-l':'');el.innerHTML=wHTML();
  if(old&&dir){old.className='wstep '+(dir>0?'out-l':'out-r');old.inert=true;old.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));setTimeout(()=>old.remove(),320)}else if(old)old.remove();
  st.appendChild(el);
  $('#wdots').innerHTML=[...Array(WN)].map((_,i)=>'<i class="'+(i===W.step?'on':'')+'"></i>').join('');
  applyLook();
  const inp=el.querySelector('#wname');if(inp&&matchMedia('(pointer:fine)').matches)setTimeout(()=>inp.focus(),350)}
function wGrab(){const n=$('#wstage .wstep:last-child #wname');if(n)W.name=n.value.trim();document.querySelectorAll('#wstage .wstep:last-child input[data-wcn]').forEach(i=>{const v=i.value.trim();if(v)W.cats[+i.dataset.wcn].n=v})}
function wGo(d){wGrab();W.step=Math.max(0,Math.min(WN-1,W.step+d));drawW(d)}
function wFinish(sample){
  const keep=new Set(W.cats.map(c=>c.k)),first=W.cats[0].k;
  for(const t of Object.values(tasks))if(!keep.has(t.cat))saveTask({...t,cat:first},true);
  for(const r of Object.values(rules))if(!keep.has(r.cat))saveRule({...r,cat:first});
  settings={...settings,name:W.name,cats:W.cats,weekEnd:W.weekEnd,accent:W.accent,confetti:W.cel!=='quiet',sound:W.cel==='full',setup:2};
  W=null;$('#welcome').hidden=true;saveSettings();drawAdd();drawPlanAdd();if(sample)addSamples()}
$('#welcome').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!W)return;
  if(b.id==='wback')wGo(-1);
  else if(b.id==='wnext'){if(W.step===WN-1)wFinish(false);else{if(W.step===1)W.custom=false;wGo(1)}}
  else if(b.id==='wsample')wFinish(true);
  else if(b.id==='wcustom'){W.custom=true;drawW(0)}
  else if(b.id==='wcadd'){wGrab();const used=W.cats.map(c=>c.col);W.cats.push({k:'c'+rid(),n:'',col:PAL.find(p=>!used.includes(p))||'gray'});drawW(0);const ins=document.querySelectorAll('#wstage input[data-wcn]');ins[ins.length-1].focus()}
  else if(b.dataset.wsw!==undefined){wGrab();const c=W.cats[+b.dataset.wsw];c.col=PAL[(PAL.indexOf(c.col)+1)%PAL.length];drawW(0)}
  else if(b.dataset.wcd!==undefined){wGrab();W.cats.splice(+b.dataset.wcd,1);drawW(0)}
  else if(b.dataset.wk!==undefined){W.weekEnd=+b.dataset.wk;setTimeout(()=>W&&W.step===2&&wGo(1),180);b.parentNode.querySelectorAll('.wchoice').forEach(x=>x.setAttribute('aria-pressed',x===b))}
  else if(b.dataset.wac){W.accent=b.dataset.wac;applyLook();b.parentNode.querySelectorAll('.swatch').forEach(x=>x.setAttribute('aria-pressed',x===b))}
  else if(b.dataset.cel){W.cel=b.dataset.cel;b.parentNode.querySelectorAll('.wchoice').forEach(x=>x.setAttribute('aria-pressed',x===b));
    const was={c:settings.confetti,s:settings.sound};settings.confetti=W.cel!=='quiet';settings.sound=W.cel==='full';
    if(W.cel!=='quiet'){const r=b.getBoundingClientRect();confetti(r.left+r.width/2,r.top+r.height/2,60);chime(0)}
    settings.confetti=was.c;settings.sound=was.s;setTimeout(()=>W&&W.step===4&&wGo(1),W.cel==='quiet'?180:650)}});
$('#welcome').addEventListener('keydown',e=>{if(e.key==='Enter'&&W&&e.target.id==='wname'){e.preventDefault();wGo(1)}});
function openSettings(){
  const ends=[[5,'Friday'],[6,'Saturday'],[0,'Sunday']],rl=Object.values(rules);
  const cel=celOf();
  let h='<h3>Settings</h3>'+
  '<div class="field"><label for="sname">Your name</label><input type="text" id="sname" value="'+esc(settings.name||'')+'" maxlength="30" placeholder="Shown at the top, like “Sam’s tasks”"></div>'+
  '<div class="field"><span class="lbl">App color</span><div class="swatches sm">'+['ink',...PAL.filter(p=>p!=='gray')].map(p=>'<button class="swatch" data-ac="'+p+'" style="--c:'+(p==='ink'?'var(--ink)':'var(--p-'+p+')')+'" aria-pressed="'+((settings.accent||'ink')===p)+'" aria-label="'+(p==='ink'?'Classic':p)+'"></button>').join('')+'</div></div>'+
  '<div class="field"><span class="lbl">Categories (tap a color dot to change it)</span><div id="scats" style="display:grid;gap:8px">'+cats().map((c,i)=>'<div class="catrow"><button class="sw" data-sw="'+i+'" style="--c:'+cvar(c.k)+'" aria-label="Change color for '+esc(c.n)+'"></button><input type="text" data-cn="'+i+'" value="'+esc(c.n)+'" aria-label="Category name"><button class="act" data-cd="'+i+'"'+(cats().length<2?' disabled':'')+' aria-label="Delete '+esc(c.n)+'">✕</button></div>').join('')+'</div>'+
    '<button class="chip" id="scadd" style="margin-top:8px">+ Add category</button></div>'+
  '<div class="field"><span class="lbl">Week ends on</span><div class="chips" id="swk">'+ends.map(([v,n])=>'<button class="chip" data-w="'+v+'" aria-pressed="'+(settings.weekEnd===v)+'">'+n+'</button>').join('')+'</div></div>'+
  '<div class="field"><span class="lbl">When you finish a task</span><div class="chips">'+[['full','Confetti and a chime'],['silent','Confetti, no sound'],['quiet','Quiet']].map(([v,n])=>'<button class="chip" data-scel="'+v+'" aria-pressed="'+(cel===v)+'">'+n+'</button>').join('')+'</div></div>'+
  '<div class="field"><span class="lbl">Show finished tasks in the past tense (“Review” becomes “Reviewed”)</span><div class="chips"><button class="chip" data-pt="1" aria-pressed="'+(settings.pastTense!==false)+'">On</button><button class="chip" data-pt="0" aria-pressed="'+(settings.pastTense===false)+'">Off</button></div></div>'+
  '<div class="field"><span class="lbl">Repeating tasks</span>'+(rl.length?'<ul>'+rl.map(r=>'<li style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span>'+esc(r.title)+' · '+esc(repLabel(r))+'</span><button class="act" data-r="'+esc(r.id)+'">Stop</button></li>').join('')+'</ul>':'<div class="empty">None yet. Use the Repeat picker when you add a task.</div>')+'</div>'+
  '<div class="field"><span class="lbl">Sample tasks</span><div class="chips"><button class="chip" id="saddsamp">Add sample tasks</button><button class="chip" id="srmsamp">Remove sample tasks</button></div></div>'+
  '<div class="field"><span class="lbl">Welcome setup</span><div class="chips"><button class="chip" id="srewel">Run the welcome setup again</button></div></div>';
  if(!IN_CLAUDE){
    h+='<div class="field"><span class="lbl">Your data</span>'+(store.mode==='cloud'&&me?'<p style="margin:0 0 8px">Signed in as '+esc(me.email)+'</p>':'<p style="margin:0 0 8px">'+esc(store.note||'')+'</p>')+
      '<div class="chips"><button class="chip" id="sexport">Download a copy</button>'+(store.mode==='cloud'?'<button class="chip" id="sout">Sign out</button><button class="chip danger" id="sdel">Delete my account</button>':'')+'</div></div>'+
      '<div class="field"><span class="lbl">Put it on your phone</span><p style="margin:0">iPhone: open this page in Safari, tap Share, then "Add to Home Screen". Android: open it in Chrome, tap the menu, then "Add to Home screen" or "Install app". <a href="privacy.html">Privacy</a></p></div>';
  }
  h+='<p class="lbl">Tip: press N to jump to the add box. Finished tasks clear out after 120 days.</p><div class="row"><span></span><button class="go" id="sclose">Done</button></div>';
  $('#sheet').innerHTML=h;openVeil('settings');
}
$('#gear').onclick=openSettings;
function setCats(list){settings.cats=list;saveSettings();drawAdd();drawPlanAdd()}
$('#sheet').addEventListener('change',e=>{if(sheetMode!=='settings')return;if(e.target.id==='sname'){settings.name=e.target.value.trim();saveSettings();return}const i=e.target.dataset.cn;if(i===undefined)return;const v=e.target.value.trim();if(!v)return;const l=cats().map(c=>({...c}));l[+i].n=v;setCats(l)});
function sheetSettingsClick(b){
  if(b.dataset.sw!==undefined){const l=cats().map(c=>({...c})),c=l[+b.dataset.sw];c.col=PAL[(PAL.indexOf(c.col)+1)%PAL.length];setCats(l);openSettings()}
  else if(b.dataset.cd!==undefined){const l=cats().map(c=>({...c})),gone=l.splice(+b.dataset.cd,1)[0];if(!l.length)return;
    const moved=Object.values(tasks).filter(t=>t.cat===gone.k);moved.forEach(t=>saveTask({...t,cat:l[0].k},true));
    Object.values(rules).filter(r=>r.cat===gone.k).forEach(r=>saveRule({...r,cat:l[0].k}));setCats(l);openSettings();
    toast('Removed '+gone.n+(moved.length?'. Its '+moved.length+' task'+(moved.length>1?'s':'')+' moved to '+l[0].n+'.':'.'))}
  else if(b.id==='scadd'){const used=cats().map(c=>c.col),colr=PAL.find(p=>!used.includes(p))||'gray';setCats([...cats().map(c=>({...c})),{k:'c'+rid(),n:'New category',col:colr}]);openSettings();const ins=document.querySelectorAll('#scats input'),last=ins[ins.length-1];last.focus();last.select()}
  else if(b.dataset.w!==undefined&&b.closest('#swk')){settings.weekEnd=+b.dataset.w;saveSettings();openSettings()}
  else if(b.dataset.ac){settings.accent=b.dataset.ac;saveSettings();openSettings()}
  else if(b.dataset.scel){settings.confetti=b.dataset.scel!=='quiet';settings.sound=b.dataset.scel==='full';saveSettings();openSettings();if(settings.sound)chime(0)}
  else if(b.dataset.pt!==undefined){settings.pastTense=b.dataset.pt==='1';saveSettings();openSettings()}
  else if(b.id==='srewel'){closeSheet();openWelcome()}
  else if(b.dataset.r){stopRule(b.dataset.r);render();openSettings()}
  else if(b.id==='saddsamp'){closeSheet();addSamples()}
  else if(b.id==='srmsamp'){for(const r of Object.values(rules))if(r.sample)delRule(r.id);for(const t of Object.values(tasks))if(t.sample)delTask(t.id,true);closeSheet();render();toast('Sample tasks removed')}
  else if(b.id==='sexport')exportData();
  else if(b.id==='sout'){closeSheet();store.auth.signOut()}
  else if(b.id==='sdel'){
    $('#sheet').innerHTML='<h3>Delete my account</h3><p>This permanently deletes your account and every task in it, on all your devices. It cannot be undone.</p>'+
      '<div class="field"><label for="dpw">Type your password to confirm</label><input type="password" id="dpw" autocomplete="current-password"></div><div class="autherr" id="derr" role="alert"></div>'+
      '<div class="row"><button class="pill" id="dcancel">Cancel</button><button class="go" id="dgo" style="background:var(--red);color:#fff">Delete everything</button></div>';
    sheetMode='delete'}
  else if(b.id==='sclose')closeSheet();
}
function sheetDeleteClick(b){
  if(b.id==='dcancel'){openSettings();return}
  if(b.id==='dgo'){const pw=$('#dpw').value;if(!pw){$('#dpw').focus();return}b.disabled=true;$('#derr').textContent='';
    store.auth.deleteAccount(pw).then(()=>{closeSheet()},e=>{b.disabled=false;$('#derr').textContent=authMsg(e)})}
}
$('#sheet').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(sheetMode==='edit')sheetEditClick(b);else if(sheetMode==='settings')sheetSettingsClick(b);else if(sheetMode==='delete')sheetDeleteClick(b)});
function exportData(){
  const blob=new Blob([JSON.stringify({exported:new Date().toISOString(),settings,tasks:Object.values(tasks),repeats:Object.values(rules)},null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='tasks-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}

/* ---------- sign-in (standalone only) ---------- */
function authMsg(e){const c=(e&&e.code)||'';
  return c.includes('invalid-credential')||c.includes('wrong-password')||c.includes('user-not-found')?'That email and password do not match.':
    c.includes('email-already-in-use')?'That email already has an account. Use Sign in.':c.includes('weak-password')?'Use a password of at least 6 characters.':
    c.includes('invalid-email')?'That email address does not look right.':c.includes('network')?'No connection. Check your internet and try again.':
    c.includes('too-many-requests')?'Too many tries. Wait a few minutes and try again.':c.includes('operation-not-allowed')?'Sign-in is not switched on for this app yet.':'Something went wrong. Please try again.'}
function showAuth(kind){
  const off=kind==='offline';$('#auth').hidden=false;$('#app').hidden=true;$('#tabbar').hidden=true;
  $('#authmsg').textContent=off?"Can't reach the sync service. Check your connection and try again.":'Sign in to keep your tasks in sync between your phone and computer.';
  for(const id of ['alemail','alpw','abtns','areset'])$('#'+id).hidden=off;$('#aretry').hidden=!off;$('#aerr').textContent=''}
function hideAuth(){$('#auth').hidden=true;$('#app').hidden=false;$('#tabbar').hidden=false;$('#apw').value=''}
function authDo(fn,okMsg){const em=$('#aemail').value.trim(),pw=$('#apw').value;$('#aerr').style.color='';$('#aerr').textContent='';
  fn(em,pw).then(()=>{if(okMsg){$('#aerr').style.color='var(--p-green)';$('#aerr').textContent=okMsg}},e=>{$('#aerr').textContent=authMsg(e)})}
$('#authform').onsubmit=e=>{e.preventDefault();authDo(store.auth.signIn)};
$('#asignup').onclick=()=>{if(!$('#authform').reportValidity())return;authDo(store.auth.signUp)};
$('#areset').onclick=()=>{if(!$('#aemail').value.trim()){$('#aerr').textContent='Type your email first, then tap Forgot password.';return}authDo(em=>store.auth.reset(em),'If that email has an account, a reset link is on its way.')};
$('#aretrybtn').onclick=()=>location.reload();

/* ---------- samples ---------- */
function addSamples(){
  const t0=today(),ws=sowOf(t0),k=cats().map(c=>c.k),K=i=>k[Math.min(i,k.length-1)];
  const back=n=>{const d=addDays(t0,-n);return d<ws?ws:d},at=(d,h)=>{const x=parse(d);x.setHours(h,15);return x.getTime()};
  const S=[
    {title:'Email Sam about the budget',cat:K(0),mins:10,due:t0,tags:['simple']},
    {title:'Draft the project proposal',cat:K(0),mins:120,due:t0,tags:['started','complex'],notes:'First draft is due to the team on Friday.',steps:[{t:'Outline the ask',d:true},{t:'Write the impact section',d:false},{t:'Send for review',d:false}]},
    {title:'Review last week\'s notes',cat:K(0),mins:20,due:addDays(t0,-1)},
    {title:'Plan next month\'s schedule',cat:K(1),mins:45,due:addDays(t0,1),tags:['complex']},
    {title:'Submit the grant application',cat:K(0),mins:240,due:addDays(t0,5),urgent:true,tags:['win','help']},
    {title:'Schedule dentist appointment',cat:K(1),mins:5,due:eowOf(t0),tags:['simple']},
    {title:'Plan holiday travel',cat:K(2),mins:30,due:null},
    {title:'Submit the quarterly report',cat:K(0),mins:180,due:back(1),status:'done',doneAt:at(back(1),15),tags:['win']},
    {title:'Send thank-you notes',cat:K(1),mins:30,due:back(2),status:'done',doneAt:at(back(2),11)},
    {title:'Book flights',cat:K(2),mins:20,due:back(1),status:'done',doneAt:at(back(1),9)},
    {title:'Renew car registration',cat:K(2),mins:15,due:back(3),status:'done',doneAt:at(back(3),17)}];
  S.forEach((x,i)=>saveTask({id:'t-sample-'+i,kind:'task',status:'todo',urgent:false,tags:[],notes:'',steps:[],created:Date.now()+i,sample:true,...x},true));
  if(!Object.values(rules).some(r=>r.sample)){const d=addDays(t0,2);
    saveTask(applyRepeat({id:'t-'+rid(),kind:'task',title:'Send the weekly team update',cat:K(0),mins:15,due:d,status:'todo',urgent:false,tags:[],notes:'',steps:[],created:Date.now()+20,sample:true},{freq:'weekly',days:[]}),true)}
  render();toast('Added sample tasks, a weekly repeat and a few finished ones. Remove them in Settings.');
}

/* ---------- Claude desktop + dictation ---------- */
async function setupDesktop(d){
  if(!d||d.fs)return;
  try{const st=await d.install?.state?.();const b=$('#install');
    if(st==='available'){b.hidden=false;b.textContent='Install app';b.onclick=()=>d.install.request().catch(()=>{})}
    else if(st==='installed'&&d.install.open){b.hidden=false;b.textContent='Open app';b.onclick=()=>d.install.open().catch(()=>{})}}catch(e){}
}
let dict=null,dictOn=false,dictBase='';
function setupDictation(d){if(!d)return;dict=d;const m=$('#mic');m.style.display='grid';
  d.onPartial(({text})=>{$('#addt').value=(dictBase+' '+text).trim()});
  d.onFinal(({text})=>{dictBase=(dictBase+' '+text).trim();$('#addt').value=dictBase});
  d.onState(({state})=>{dictOn=state==='listening';m.classList.toggle('on',dictOn)});
  m.onclick=()=>{if(dictOn){d.stop().catch(()=>{});return}dictBase=$('#addt').value.trim();d.start().catch(()=>{})};
}

function newDay(){const td=today();if(td===lastDay)return false;
  if(sel.anchor===lastDay){sel={mode:sel.mode,anchor:td};calYM=td.slice(0,7)}lastDay=td;return true}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ready){newDay();genRecurring();render()}});
setInterval(()=>{if(!ready)return;const nd=newDay();if(nd)genRecurring();if(nd||(!sheetMode&&$('#pop').hidden&&!openMenus.size))render()},60000);
drawAdd();drawPlanAdd();route();boot();
}
