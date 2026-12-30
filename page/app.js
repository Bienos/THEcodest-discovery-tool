{
const $=i=>document.getElementById(i), KEY='codest-call-sheet-1', LIB='codest-call-sheet-calls-1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fresh=()=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),src:{url:'',name:'',hint:'',paste:''},brief:null,crm:null,err:'',t:0,up:0,pitch:'',opening:'',ctx:{company:'',contact:'',role:'',need:'unsure',region:'',industry:'',group:'',bank:false,init:'',trigger:'',hypo:''},len:30,step:0,asked:{},heard:{},auto:{},notes:{},score:{},done:{},timer:{at:0,acc:0},demo:false,type:'discovery',deal:'',prev:[],known:null,status:'active'});
const kit=(c=S)=>KIT[c.type]||KIT.discovery, times=()=>kit().times[S.len];
const VIEWS=['prep','call','wrapup','why'];
let S=fresh(), undo=null, view='call', hideT=0, sample=null, mcp=null, canSearch=false, job=null, col=null, synced='', CALLS=[];
// Calls live in CALLS. Each is kept in this browser at once, and in the viewer's own private part of the page's database when that's available.
const lib=()=>CALLS;
const keep=c=>!c.demo&&c.id!=='example'&&!!label(c);
const wait=new Map(),busy=new Set(),gone=new Set();let localT=0;
const saveLocal=()=>{clearTimeout(localT);localT=0;let l=[...CALLS].sort((a,b)=>b.t-a.t).slice(0,60);while(l.length)try{localStorage.setItem(LIB,JSON.stringify(l));return}catch{l=l.slice(0,l.length>>1)}try{localStorage.removeItem(LIB)}catch{}};
const syncNote=()=>{const t=wait.size||busy.size?'Saving…':{ok:'Saved to your account',full:'Storage is full. Remove some old calls.',local:'Saved in this browser only'}[synced]||'Saved in this browser';document.querySelectorAll('.sync').forEach(e=>{if(e.textContent!==t)e.textContent=t})};
async function push(c){
  clearTimeout(wait.get(c.id));wait.delete(c.id);if(!col||gone.has(c.id))return syncNote();
  if(busy.has(c.id)){wait.set(c.id,setTimeout(()=>push(c),600));return}
  busy.add(c.id);const t=c.t;let again=0;
  try{await col.doc(c.id).set({label:label(c),t,s:JSON.stringify({...c,up:t})});c.up=t;synced='ok';if(!localT)localT=setTimeout(saveLocal,1000)}
  catch(e){if(e?.code==='quota_exceeded')synced='full';else if(['unavailable','resource_exhausted'].includes(e?.code)&&!c.tries){c.tries=1;again=3000+Math.random()*3000}else{synced='local';if(['revoked','not_granted','capability_disabled','capability_removed'].includes(e?.code))col=null}}
  busy.delete(c.id);if(!again)delete c.tries;
  if(again||(c.t>t&&synced==='ok'&&!wait.has(c.id)))wait.set(c.id,setTimeout(()=>push(c),again||900));
  syncNote()}
const save=(c=S)=>{c.t=Date.now();
  if(c===S){window.claude?.hot?.snapshot?.(()=>S);try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}}
  if(!keep(c))return;if(!CALLS.includes(c))CALLS.push(c);gone.delete(c.id);
  if(!localT)localT=setTimeout(saveLocal,1000);
  clearTimeout(wait.get(c.id));wait.set(c.id,setTimeout(()=>push(c),1200));syncNote()};
const flush=()=>{if(localT)saveLocal();for(const id of[...wait.keys()]){const c=CALLS.find(x=>x.id===id);if(c)push(c)}};
const dropCall=c=>{const i=CALLS.indexOf(c);if(i<0)return;CALLS.splice(i,1);clearTimeout(wait.get(c.id));wait.delete(c.id);gone.add(c.id);saveLocal();col?.doc(c.id).delete().catch(()=>{});syncNote()};
const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'');
function merge(snap){
  const seenIds=new Set();let redraw=false,list=false;
  for(const d of snap.docs){const x=d.data();seenIds.add(d.id);if(gone.has(d.id)||!x?.s)continue;
    const c=CALLS.find(z=>z.id===d.id);
    if(c&&(x.t<=c.t||wait.has(c.id)||busy.has(c.id)||job?.T===c))continue;
    let v;try{v=load(JSON.parse(x.s))}catch{continue}v.id=d.id;v.t=v.up=x.t;
    if(!c)CALLS.push(v);else{if(c===S&&typing())continue;for(const k in c)delete c[k];Object.assign(c,v);if(c===S)redraw=true}
    list=true}
  if(!snap.metadata?.fromCache){synced='ok';
    for(const c of[...CALLS])if(!seenIds.has(c.id)){if(c.up&&c.up>=c.t&&c!==S){CALLS.splice(CALLS.indexOf(c),1);list=true}else if(!wait.has(c.id)&&!busy.has(c.id)&&(!c.up||c.t>c.up))push(c)}}
  if(list)saveLocal();if(redraw){strip();show()}else callList();syncNote()}
const label=s=>{const a=[s.brief?.name||s.ctx.contact,s.ctx.company].filter(Boolean);return(a.length?a:[s.src.name,s.src.url].filter(Boolean)).join(', ')};
// Your opening: edited, written for them, or the standard one.
const opening=()=>(S.opening||S.brief?.draft.opening?.join('\n\n')||kit().steps[0].say(C())).replace(/\{minutes\}/g,S.len);
const about=()=>S.brief?.draft.about||LINES[S.ctx.group]||LINES.scale;
const paras=t=>esc(t).replace(/\n+/g,'<br><br>');
const asksBox=()=>{const L=S.brief?.draft.asks||[],pick=L.length?L:[{a:1,link:''},{a:4,link:''},{a:7,link:''}];return pick.map(x=>`<details><summary>“${ASKED[x.a-1][0]}”</summary><p class="big">“${esc(ASKED[x.a-1][1])}${x.link?` ${esc(x.link)}`:''}”</p></details>`).join('')};
const pitch=()=>S.pitch||S.brief?.draft.pitch||basePitch(S.ctx);
const first=()=>S.ctx.contact.trim().split(' ')[0];
const load=d=>{const f=fresh();if(!d||typeof d!=='object')return f;return{...f,...d,src:{...f.src,...d.src},ctx:{...f.ctx,...d.ctx},timer:{...f.timer,...d.timer}}};
const steps=()=>kit().steps.filter(s=>times()[s.id]);
const cur=()=>steps()[Math.min(S.step,steps().length-1)];
const start=s=>{const l=steps(),i=l.indexOf(s);return i?times()[l[i-1].id]:0};
const C=()=>({...S.ctx,n,len:S.len,init:S.ctx.init.trim()||'this project',trigger:S.ctx.trigger.trim(),contact:S.ctx.contact.trim()});
const need=()=>NEEDS[S.ctx.need]||NEEDS.unsure, role=()=>ROLES[S.ctx.role];
function n(k){return(S.notes[k]||'').trim()}
const secs=()=>Math.floor((S.timer.acc+(S.timer.at?Date.now()-S.timer.at:0))/1000);
const mm=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
const opts=(o,v)=>Object.entries(o).map(([k,t])=>`<option value="${k}"${k===v?' selected':''}>${esc(t)}</option>`).join('');

// Timer and step strip
function strip(){
  const c=cur();$('steps').style.setProperty('--n',steps().length);
  $('steps').innerHTML=steps().map((s,i)=>`<button data-step="${i}"${s===c?' aria-current="step"':''}>${s.tab}<small>${start(s)} to ${times()[s.id]}</small><i></i></button>`).join('');
  $('len').value=S.len;tick();
  const b=$('steps').querySelector('[aria-current]');if(b)$('steps').scrollLeft=b.offsetLeft-$('steps').offsetLeft-20;
}
function tick(){
  const t=secs();$('clock').textContent=mm(t);
  $('run').textContent=S.timer.at?'Pause':t?'Resume':'Start';
  steps().forEach((s,i)=>{const a=start(s)*60,b=times()[s.id]*60,e=$('steps').children[i]?.querySelector('i');if(e)e.style.width=Math.max(0,Math.min(100,(t-a)/(b-a)*100))+'%'});
  const p=$('pace');if(p){const end=times()[cur().id]*60;const from=start(cur())*60;p.textContent=!t?`Finish this step by ${mm(end)}`:t<from?`Ahead of time. This step is planned from ${mm(from)}`:t>end?`${mm(t-end)} over. Move on`:`${mm(end-t)} left for this step`;p.className=t>end?'late':''}
}
const asked=()=>Object.values(S.asked).filter(Boolean).length;
const covered=(k,id)=>!!(n(k)||S.asked[COVERS[k]]||(!COVERS[k]&&Object.keys(S.asked).some(q=>S.asked[q]&&q.startsWith(id+'-'))));
const missing=()=>steps().flatMap(s=>s.notes.filter(k=>!covered(k,s.id)&&!['attend','goal','next'].includes(k)).map(k=>({k,id:s.id})));

function questions(s){
  const c=C(),r=[...s.ask.map(q=>typeof q==='function'?{t:q(c)}:typeof q==='string'?{t:q}:{t:q.t,tag:'Added from research'})];
  const all=r.map((q,i)=>({...q,k:`${s.id}-${i}`}));
  const mine=(S.brief?.draft.questions||[]).map((q,i)=>({...q,i})).filter(q=>q.step===s.id);
  if(mine.length)all.unshift(...mine.map(q=>({t:q.q,know:q.know,good:q.good,k:`${s.id}-x${q.i}`,tag:`${first()?`For ${first()}`:'Tailored'}: ${q.why}${q.tests?` Finds out ${TESTS[q.tests]}.`:''}`})));
  else if(s.slot==='role'&&role())role()[4].forEach((t,i)=>all.push({t,k:`${s.id}-${S.ctx.role}${i}`,tag:`For a ${role()[0]}`}));
  const gq=!mine.length&&ICP[S.ctx.group]?.q?.[s.id];if(gq)all.push({t:gq[0],k:`${s.id}-g${S.ctx.group}`,tag:`ICP: ${gq[1]}`});
  if(s.slot==='need'&&!mine.length)all.unshift({t:need().q,k:`${s.id}-${S.ctx.need}`,tag:S.ctx.need==='unsure'?'When the need is unclear':`For ${need().n}`});
  if(s.bank&&S.ctx.bank)s.bank.forEach((t,i)=>all.push({t,k:`${s.id}-b${i}`,tag:'For a bank or regulated firm'}));
  return all;
}
const inp=(k,p='n')=>`<label class="f" for="${p}-${k}">${NOTES[k][0]}<small>${NOTES[k][1]}</small></label><textarea id="${p}-${k}" data-note="${k}">${esc(S.notes[k])}</textarea>`;
const m=(k,alt)=>n(k)?`<mark>${esc(n(k).replace(/^[“"]+|[.”"]+$/g,''))}</mark>`:`<mark class="gap">${alt}</mark>`;
const recap=()=>`Let me play back what I’ve heard. Your priority is ${m('success','the outcome')}. The date that matters is ${m('date','the date')}. The main constraint appears to be ${m(n('problem')?'problem':'cause','the problem')}, and the cost is ${m('impact','what it costs')}. Your team will keep ${m('owns','what stays with them')}. Before recommending a model, we should validate ${m('unknown','what we don’t know yet')}. Is that accurate?`;
const EXTRA={
  intro:()=>`${S.brief?.draft.opener&&!S.brief.draft.opening?.length?`<div class="sig"><p><b>To break the ice:</b> “${esc(S.brief.draft.opener)}”</p></div>`:''}<details><summary>If they ask what we do</summary><p class="big">“${esc(about())}”</p><p class="lab">If they want more</p><p class="big">“${esc(pitch())}”</p></details>${asksBox()}`,
  insight:()=>`<div class="sig"><p class="lab">Then play it back and ask</p><div class="say" style="margin:0">“${n('problem')?`So ${m('problem','')}. Have I got that right?`:'Let me check I’ve understood. Have I got that right?'} ${esc(S.brief?.draft.insight||need().i)}”</div></div>`,
  expert:()=>`<details><summary>Must know before a proposal: ${esc(need().n)}</summary><ul>${need().m.map(x=>`<li>${x}</li>`).join('')}</ul><p style="margin-top:10px"><b>Avoid:</b> ${need().x}</p></details>
   <details><summary>When to hand over instead of answering</summary><p>They ask how we’d architect it, want a fixed price or an estimate, need a security or compliance answer, or use a term you can’t explain back.</p><p>Say: “I want our CTO, Jakub, to answer that properly. Can I set that up?”</p></details>`,
  rates:()=>`<details><summary>If they push for a price: 2027 list rates, EUR per hour</summary><p>Say: “For one senior backend engineer on our 2027 card the list rate is 69 euros an hour. The exact figure depends on the term, onsite needs and the profile we agree.” Then stop talking.</p>
   <table class="num"><thead><tr><th>Role</th><th>Junior</th><th>Mid</th><th>Senior</th><th>Expert</th></tr></thead><tbody>${RATES.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>
   <p style="margin-top:10px">Some backend technologies are lower, so check the full card. Anything off the card goes to Finance first.</p></details>`,
  close:()=>`<div class="sig"><p class="lab">Then recommend one next step</p><div class="say" style="margin:0">“${esc(S.brief?.draft.plan?.moves?.[2]?.say||`Here’s what I’d suggest: ${kit().suggest||need().s}. Does that sound right, and can we find a time now?`)}”</div></div>`};

// The live prompter: one question at a time, then the right follow-up for what they said.
const answers=s=>[...(S.brief?.draft.listen||[]).map((x,i)=>({k:`${s.id}-h${i}`,step:x.step,say:x.say,ask:[x.ask],mine:true})).filter(x=>x.step===s.id),...HEARD[s.id].map(([say,ask,note,text],i)=>({k:`${s.id}-r${i}`,say,ask,note,text}))];
function nowAsk(s){
  const A=answers(s).filter(a=>S.heard[a.k]).sort((a,b)=>S.heard[b.k]-S.heard[a.k]);
  for(const a of A)for(const[i,t]of a.ask.entries())if(!S.asked[`${a.k}-${i}`])return{k:`${a.k}-${i}`,t,tag:`Because they said “${a.say}”`};
  return questions(s).find(q=>!S.asked[q.k])||null}
function askBox(){const e=$('ask');if(!e)return;const s=cur(),q=nowAsk(s),l=steps(),nx=l[l.indexOf(s)+1];
  e.innerHTML=`<p class="lab">Ask now</p>${q?`<div class="say" id="nowq">“${esc(q.t)}”${q.tag&&!q.know?`<em>${esc(q.tag)}</em>`:''}</div>${q.know?`<div class="ctxt"><p><b>You know:</b> ${esc(q.know)}</p>${q.good?`<p><b>Good answer:</b> ${esc(q.good)}</p>`:''}</div>`:''}<button class="go" data-asked="${esc(q.k)}">Asked, next question</button>`:`<div class="say" id="nowq">${nx?`You’ve covered this step. Move on to ${nx.tab}.`:'You’ve covered everything. Book the next step before you hang up.'}</div>`}
  <p class="lab" style="margin-top:20px">What did they say?</p><div class="hear">${answers(s).map(a=>`<button data-heard="${a.k}" aria-pressed="${!!S.heard[a.k]}">${esc(a.say)}</button>`).join('')}</div>`}
function hear(k){const s=cur(),A=answers(s),a=A.find(x=>x.k===k);if(!a)return;
  if(S.heard[k]){delete S.heard[k];a.ask.forEach((_,i)=>delete S.asked[`${k}-${i}`])}else S.heard[k]=Date.now();
  // Taps leave a note, but never over something typed.
  if(a.note&&(!n(a.note)||n(a.note)===S.auto[a.note])){const v=A.filter(x=>x.note===a.note&&S.heard[x.k]).map(x=>x.text).join('; ');S.notes[a.note]=S.auto[a.note]=v;const t=$('n-'+a.note);if(t)t.value=v}
  save();askBox();side();$('ask').querySelector(`[data-heard="${k}"]`)?.focus({preventScroll:true})}
const useNews=()=>(S.brief?.draft.news||[]).filter(x=>x.say);
const bringUp=i=>{const M=!i?S.brief?.draft.mentions||[]:i===1?useNews().slice(0,3):[];return M.length?`<div class="sig"><p class="lab">${!i?'Worth mentioning':'News you can bring up'}</p>${M.map(x=>`<p>“${esc(x.say)}” ${x.url?link(x.url,x.date||'source'):''}</p>`).join('')}</div>`:''};
function call(){
  const noting=!!document.querySelector('#mynotes[open]');
  const s=cur(),c=C(),l=steps(),i=l.indexOf(s),nx=l[i+1],last=!!s.last;
  const say=last?(s.recap?s.recap(m):recap()):!i?paras(opening()):esc(s.say(c)), br=S.len===15&&s.bridge15?s.bridge15:s.bridge?.(c);
  $('v-call').innerHTML=`<div class="call"><div class="first"><p class="lab">Say</p>
  <div class="say" id="say">“${say}”${s.pause?'<em>Then stop. Count to four.</em>':''}${last?'<em>Underlined parts are your notes. Say them in your own words.</em>':''}</div>${bringUp(i)}</div>
  <div class="right"><div id="ask" aria-live="polite"></div></div>
  <div class="rest"><p class="lab">All questions in this step</p>${questions(s).map(q=>`<label class="q"><input type="checkbox" id="q-${q.k}" data-q="${q.k}"${S.asked[q.k]?' checked':''}><span>${esc(q.t)}${q.tag?`<small>${esc(q.tag)}</small>`:''}</span></label>`).join('')}
  ${['insight','close'].includes(s.extra)?EXTRA[s.extra]():''}
  <div class="sig"><p><b>Good sign:</b> ${s.good}</p><p><b>Warning sign:</b> ${s.bad} ${s.fix}</p></div>
  <details><summary>Go deeper</summary><ul class="dig">${s.dig.map(d=>`<li>${esc(d.t||d)}</li>`).join('')}</ul></details>
  ${s.extra&&!['insight','close'].includes(s.extra)?EXTRA[s.extra]():''}</div>
  <div class="more"><details id="mynotes"${noting?' open':''}><summary>Write something down (optional)</summary><div class="notes">${s.notes.map(k=>`<div>${inp(k)}</div>`).join('')}</div></details><div id="side"></div></div></div>`;
  $('bridge').innerHTML=`<small id="pace"></small>${nx?`“${esc(br)}”`:'Book the next step before you hang up.'}`;
  $('next').innerHTML=nx?`Next<span class="wide">: ${nx.tab}</span>`:'Finish';$('back').disabled=!i;
  askBox();side();tick();
}
function side(){
  const g=missing(),last=!!cur().last,a=asked(),here=cur().notes,l=steps().map(s=>s.id),now=l.indexOf(cur().id);
  const list=last?g:g.filter(x=>l.indexOf(x.id)<now&&!here.includes(x.k)).slice(0,3);
  const e=$('side');if(!e)return;
  e.innerHTML=`${S.demo?'<p class="lab">Practice example: company, people and notes are fictional</p>':''}<div class="known">${kit().fields.map(([t,k])=>{const h=k.filter(x=>covered(x,kit().steps.find(s=>s.notes.includes(x))?.id)).length;return`<div role="img" aria-label="${t}: ${h} of ${k.length} covered"><span>${t}</span><div class="bar">${k.map((_,i)=>`<i class="${i<h?'on':''}"></i>`).join('')}</div></div>`}).join('')}</div>
  ${list.length?`<p class="lab">${last?'Still to ask before you hang up':'You haven’t asked yet'}</p><div class="gaps">${list.map(x=>`<button data-gap="${x.k}" data-to="${x.id}">${NOTES[x.k][2]}</button>`).join('')}</div>`:last?'<p>You’ve covered everything.</p>':''}
  <p style="margin-top:10px;font-size:14px">${a>16?`${a} questions asked. Listen more, ask less.`:`${a} questions asked. Aim for 12 to 16.`} <span class="sync"></span></p>`;syncNote();
}
function roleCard(){const r=role(),x=need(),g=REGIONS[S.ctx.region];
  return `<div class="two">${r?`<div><h3>Talking to a ${r[0]}</h3><p><b>Measured on:</b> ${r[1]}</p><p><b>Worried about:</b> ${r[2]}</p><p><b>Style:</b> ${r[3]}</p><p>Confirm their part in the decision. A title doesn’t prove they hold the budget.</p></div>`:'<div><h3>Who you’re talking to</h3><p>Pick a role and you’ll see what they’re measured on, what worries them, and the questions that work. Those questions also go into the script.</p></div>'}
  <div><h3>${x.n}: what you must know</h3><ul>${x.m.map(y=>`<li>${y}</li>`).join('')}</ul><p style="margin-top:8px"><b>Avoid:</b> ${x.x}</p>${g&&g[1]?`<p><b>${g[0]}:</b> ${g[1]}</p>`:''}</div></div>`}
const ck=(p,a)=>a.map((t,i)=>`<label class="ck"><input type="checkbox" id="${p}${i}" data-done="${p}${i}"${S.done[p+i]?' checked':''}><span>${t}</span></label>`).join('');
const TESTS={trigger:'why now',job:'what they need done',fear:'what worries them about suppliers',fit:'if they’re our kind of client'};
const STEPNAME=Object.fromEntries(EVERY.map(s=>[s.id,s.tab]));
const link=(u,t)=>u?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`:'';
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return''}};
const icpBox=()=>{const g=ICP[S.ctx.group],k=S.brief?.draft.icp||{};if(!S.ctx.group)return'';return `<div class="block"><h3>Our ICP: ${g.n}</h3><div class="two" style="margin-bottom:8px"><div><p><b>Usual situation:</b> ${g.sit}</p><p><b>Listen for:</b> ${g.trig}.</p></div><div><p><b>Biggest fear:</b> ${g.fear}</p><p><b>Best way in:</b> ${g.way}</p></div></div>
  <ul class="icp">${ICPFIT.map(([id,t,q])=>`<li><span><b>${t}</b><br>${k[id]?esc(k[id]):`Ask: “${q}”`}</span><span class="${k[id]?'':'ask'}">${k[id]?'Known':'Find out'}</span></li>`).join('')}</ul></div>`};
const sayBox=()=>`<div class="says"><div><h3>Your opening</h3><p>About 30 to 40 seconds. Change it until it sounds like you.</p><textarea data-opening aria-label="Your opening script" rows="6">${esc(opening())}</textarea>${S.opening?'<button data-reset="opening">Go back to the suggested version</button>':''}</div>
  <div><h3>If they ask what you do</h3><p class="big">“${esc(about())}”</p><details><summary>If they want more</summary><textarea id="pitch" data-pitch rows="5" aria-label="The longer answer">${esc(pitch())}</textarea>${S.brief?.draft.swapped?'<p class="dim">The drafted version made a claim we can’t back up, so this is the standard one.</p>':''}${S.pitch?'<button id="unpitch">Go back to the suggested version</button>':''}</details>
  <p class="lab" style="margin-top:14px">They may also ask</p>${asksBox()}</div></div>`;
const TABS=[['ask','Step by step'],['person','Person'],['company','Company and news'],['ready','Be ready for'],['fit','Fit']];let sheetTab='ask';
const winBox=d=>{const p=d.plan||{};if(!p.goal&&!p.moves?.length)return'';return`<div class="win"><h3>How you win this call</h3>${p.goal?`<p>${esc(p.goal)}</p>`:''}${p.moves?.length?`<ol>${p.moves.map((x,i)=>`<li><b>${i+1}. ${esc(x.do)}</b><q>${esc(x.say)}</q></li>`).join('')}</ol>`:''}</div>`};
const fromLine=q=>q.src?`<span class="from">${q.src.url?link(q.src.url,q.src.t):esc(q.src.t)}</span> `:'';
const newsList=l=>`<ul>${l.map(x=>`<li>${link(x.url,x.title)} <span class="dim">${esc([x.source,x.date].filter(Boolean).join(', '))}</span><br>${esc(x.why)}${x.say?`<br><b>Say:</b> “${esc(x.say)}”`:''}</li>`).join('')}</ul>`;
function sheet(){
  const b=S.brief;if(!b)return'';const R=b.research,d=b.draft,p2=d.plan||{},li=b.li||{},p=li.person?{found:true,name:li.person.name,title:li.person.now[0]?.title||li.person.headline,about:'',url:li.person.url}:R.person;
  const c=li.company?{name:li.company.name,does:li.company.tagline||R.company.does,industry:li.company.industry,size:li.company.people?`about ${li.company.people.toLocaleString('en-GB')} people`:R.company.size,hq:li.company.hq||R.company.hq}:R.company;
  const fit={good:'Looks like a fit',check:'Check the fit',poor:'Probably not a fit'}[d.fit.level];
  const panel={
   ask:`<p>Your call, step by step. The large questions are written for ${esc(first()||'this person')}. Click one to change the wording.</p>
    ${steps().map((s,i)=>{const mine=d.questions.map((q,k)=>({...q,k})).filter(q=>q.step===s.id),std=s.ask.map(q=>typeof q==='function'?q(C()):q.t||q);return`<section class="stp"><div class="sh"><h3>${s.tab}</h3><span>${start(s)} to ${times()[s.id]} min</span><p>${esc(s.goal||'')}</p><button data-step="${i}">Open in script</button></div>
     <div class="ql">${s.last?'<p><b>Start by</b> playing back what you heard.</p>':!i?'<p><b>Start with</b> your opening, above.</p>':`<p><b>Start with:</b> “${esc(s.say(C()))}”</p>`}
     ${mine.map(q=>`<div class="mq"><div><textarea id="bq-${q.k}" data-bq="${q.k}" rows="1" aria-label="Question for ${s.tab}">${esc(q.q)}</textarea><button data-rm="${q.k}" aria-label="Remove this question">Remove</button></div>${q.know?`<p><b>You know:</b> ${esc(q.know)} ${fromLine(q)}</p>`:`<p>${fromLine(q)}${esc(q.why)}</p>`}${q.good?`<p><b>Good answer:</b> ${esc(q.good)}</p>`:''}</div>`).join('')}
     <details><summary>${mine.length?'Also useful here':'Ask here'} (${std.length})</summary><ul>${std.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details></div></section>`}).join('')}`,
   person:li.person?`<div class="two"><div><h3>Their career</h3>${d.background?`<p>${esc(d.background)}</p>`:''}<ul>${[...li.person.now,...li.person.past].slice(0,5).map(x=>`<li><b>${esc(x.title)}</b>, ${esc(x.company)} <span class="dim">${esc([x.from,x.to].filter(Boolean).join(' to '))}</span></li>`).join('')}</ul><p style="margin-top:8px">${link(li.person.url,'Open their LinkedIn')}</p></div>
    <div><h3>Worth mentioning</h3>${d.mentions?.length?`<ul>${d.mentions.map(m=>`<li>“${esc(m.say)}” ${m.url?link(m.url,m.date||'post'):''}</li>`).join('')}</ul>`:'<p>No recent work posts to bring up.</p>'}${li.posts?.length?`<details><summary>All their recent posts (${li.posts.length})</summary><ul>${li.posts.map(x=>`<li>${esc(x.text)} ${link(x.url,x.date||'post')}</li>`).join('')}</ul></details>`:''}${li.person.articles?.length?`<h3 style="margin-top:16px">They wrote</h3><ul>${li.person.articles.map(a=>`<li>${a.url?link(a.url,a.title):esc(a.title)} <span class="dim">${esc(a.where)}</span></li>`).join('')}</ul>`:''}</div></div>`:`<p>${p.about?`${esc(p.about)} ${link(p.url,host(p.url))}`:'I have no LinkedIn profile for them. Paste their link and update the sheet.'}</p>`,
   company:`<div class="two"><div>${d.news?.some(x=>!x.careful)?`<h3>News you can use</h3>${newsList(d.news.filter(x=>!x.careful))}`:'<h3>News</h3><p>No recent headlines that would help.</p>'}${d.news?.some(x=>x.careful)?`<h3 style="margin-top:16px">Know about it, but don’t raise it</h3>${newsList(d.news.filter(x=>x.careful))}`:''}${b.headlines?.length?`<details><summary>Every headline found (${b.headlines.length})</summary><ul>${b.headlines.map(x=>`<li>${link(x.url,x.title)} <span class="dim">${esc([x.source,x.date].filter(Boolean).join(', '))}</span></li>`).join('')}</ul></details>`:''}${li.companyPosts?.length?`<details><summary>Company posts (${li.companyPosts.length})</summary><ul>${li.companyPosts.map(x=>`<li>${esc(x.text)} ${link(x.url,x.date||'post')}</li>`).join('')}</ul></details>`:''}</div>
    <div>${li.company?.about?`<h3>The company</h3><p>${esc(li.company.about)}</p><p style="margin-bottom:16px">${li.company.founded?`Founded ${li.company.founded}. `:''}${link(li.company.url,'Open their company page')}</p>`:''}<h3>From the web</h3><ul>${R.facts.map(f=>`<li>${esc(f.text)}${f.date?` <span class="dim">${esc(f.date)}</span>`:''} ${f.url?link(f.url,host(f.url)):'<span class="dim">no source, check it</span>'}</li>`).join('')||'<li>Nothing extra found on the web.</li>'}</ul>
    ${R.stack?.length?`<p style="margin-top:8px"><b>Technology they mention:</b> ${esc(R.stack.join(', '))}</p>`:''}${R.suppliers?.length?`<p><b>Suppliers they’ve named:</b> ${esc(R.suppliers.join(', '))}</p>`:''}${R.others?.length?`<p><b>Others there:</b> ${R.others.map(o=>`${o.url?link(o.url,o.name):esc(o.name)}, ${esc(o.title)}`).join('; ')}</p>`:''}</div></div>`,
   ready:`<div class="two"><div>${p2.objections?.length?`<h3>They’ll probably say</h3>${p2.objections.map(x=>{const o=OBJ[x.o-1];return`<details><summary>“${o[0]}”</summary><p class="dim">${esc(x.why)}</p>${o[2]?`<p><b>Ask:</b> “${o[2]}”</p>`:''}<p><b>Then say:</b> “${o[5].startsWith('intro')?esc(pitch()):o[3]}”</p><p><b>Next step:</b> ${o[4]}</p></details>`}).join('')}`:''}
    <h3 style="margin-top:16px">What might really be going on</h3><ul>${d.hypotheses.map(h=>`<li><b>${esc(h.text)}</b> ${esc(h.why)}</li>`).join('')}</ul><p class="dim">These are guesses to test, never to state.</p></div>
    <div>${p2.gaps?.length?`<h3>Find out before you hang up</h3><ul>${p2.gaps.map(g=>`<li><b>${CRIT[g.c-1]}.</b> ${esc(g.why)}<br>Ask: “${CRITQ[g.c]}”</li>`).join('')}</ul>`:''}${p2.room?.length?`<h3 style="margin-top:16px">Get in the next call</h3><ul>${p2.room.map(r=>`<li><b>${esc(r.who)}</b> ${esc(r.why)}</li>`).join('')}</ul>`:''}
    ${p2.terms?.length?`<h3 style="margin-top:16px">Words they may use</h3><ul>${p2.terms.map(t=>`<li><b>${esc(t.term)}:</b> ${esc(t.means)}</li>`).join('')}</ul>`:''}${d.dontAsk.length?`<h3 style="margin-top:16px">Don’t ask, it’s public</h3><ul>${d.dontAsk.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</div></div>`,
   fit:`<p><b>${fit}.</b> ${esc(d.fit.why)}</p>${icpBox()}${R.unsure.length?`<h3>What I couldn’t confirm</h3><ul>${R.unsure.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`};
  return `<div class="sheet"><div class="hd2"><div><h2>${esc([p.name||b.name,p.title].filter(Boolean).join(', ')||c.name)}</h2><ul class="facts">${[c.name&&`<b>${esc(c.name)}</b>`,c.industry&&esc(c.industry),c.size&&esc(c.size),c.hq&&esc(c.hq),`<b>${fit}</b>`].filter(Boolean).map(x=>`<li>${x}</li>`).join('')}</ul></div>
  <div class="end"><button class="go" id="tocall">Open the script</button><button data-copy="plain">Copy cheat sheet</button></div></div>
  ${b.warn?`<p class="note"><b>${/^(Their profile lists|The LinkedIn page)/.test(b.warn)?'Check the company.':'Check this is the right person.'}</b> ${esc(b.warn)}</p>`:''}${!p.found&&b.name&&!b.maybe?.length?`<p class="note"><b>I couldn’t confirm ${esc(b.name)} at this company.</b> The questions rest on the company and any text you pasted. Check their title before the call.</p>`:''}
  ${b.maybe?.length?`<div class="note"><b>Is one of these ${esc(b.name)}?</b> I couldn’t confirm that any of them work at this company, so I used none of them.<ul class="pick">${b.maybe.map((m,i)=>`<li><span>${link(m.url,m.title)}</span><button data-maybe="${i}">Use this one</button></li>`).join('')}</ul></div>`:''}
  ${S.type!=='discovery'&&!S.prev.some(x=>Object.keys(x.notes).length)&&!S.src.paste.trim()?`<p class="note"><b>I don’t know what was said before this call.</b> Add your notes or their emails under “Correct or update” below, and the questions will build on them.</p>`:''}
  ${!d.plan?.moves&&!d.opening?`<div class="note"><p><b>This sheet is from an older version.</b> Update it to add your opening script, what to say about us, how to win the call and recent news. It uses the web research you already have.</p><button class="go" data-renew>Update this sheet</button></div>`:''}
  <p style="font-size:18px;color:var(--navy);margin-top:14px">${esc(d.summary)}</p>${winBox(d)}${sayBox()}
  <div class="tabs" role="tablist">${TABS.map(([k,t])=>`<button role="tab" id="tab-${k}" data-tab="${k}" aria-selected="${k===sheetTab}" aria-controls="pan-${k}">${t}${k==='ask'?` (${d.questions.length})`:''}</button>`).join('')}</div>
  ${TABS.map(([k])=>`<div role="tabpanel" id="pan-${k}" aria-labelledby="tab-${k}"${k===sheetTab?'':' hidden'}>${panel[k]}</div>`).join('')}</div>`;
}
// The deal: one call of each kind, linked. Later calls start from what earlier ones found out.
const dealOf=c=>c.deal||c.id, inDeal=t=>[S,...CALLS].filter(c=>dealOf(c)===dealOf(S)&&c.type===t).sort((a,b)=>(b===S)-(a===S)||b.t-a.t)[0];
const journey=()=>`<div class="journey" role="group" aria-label="Which call is it?">${Object.entries(KIT).map(([t,k])=>{const c=inDeal(t),on=t===S.type;return`<button data-type="${t}"${on?' aria-current="true"':''}>${k.n}<small>${on?k.line:c?state(c):S.brief?'Plan this call':k.line}</small></button>`}).join('')}</div>`;
const FRESHNOTES=['attend','goal','next','changed','reaction'];
function toType(t){if(t===S.type)return;const c=inDeal(t);if(c)return openCall(c);
  if(!S.brief||S.demo||S.id==='example'){S.type=t;S.step=0;save();strip();return prep()}
  const old=S,x=fresh();old.deal=dealOf(old);save(old);
  Object.assign(x,{type:t,len:old.len,deal:old.deal,src:{...old.src,paste:''},crm:old.crm,ctx:{...old.ctx},pitch:old.pitch||old.brief.draft.pitch,known:{key:old.brief.key,at:old.brief.webAt||old.brief.at,research:old.brief.research},
    notes:Object.fromEntries(Object.entries(old.notes).filter(([k,v])=>v&&!FRESHNOTES.includes(k))),
    prev:[...old.prev,{call:kit(old).n,date:new Date(old.t||Date.now()).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}),notes:Object.fromEntries(Object.entries(old.notes).filter(([,v])=>(v||'').trim()).map(([k,v])=>[NOTES[k][0],v.trim().slice(0,600)]))}]});
  sheetTab='ask';openCall(x);save();const why=begin(x);stat(why||undefined)}
const pitchBox=()=>`<div class="block"><h3>What we do, in plain words</h3><p>Follows their role and industry. Edit it until you’d say it out loud.${S.brief?.draft.swapped?' The drafted version made a claim we can’t back up, so this is the standard one.':''}</p><textarea id="pitch" data-pitch rows="5">${esc(pitch())}</textarea>${S.pitch?'<button id="unpitch" style="margin-top:8px">Go back to the suggested version</button>':''}</div>`;
const plain=()=>{const b=S.brief,d=b.draft,R=b.research;return[`${[b.li?.person?.name||R.person.name||b.name,b.li?.person?.now[0]?.title||R.person.title,b.li?.company?.name||R.company.name].filter(Boolean).join(', ')}`,`${kit().n.toUpperCase()} CALL`,d.summary,'','YOUR OPENING',opening(),'','IF THEY ASK WHAT YOU DO',about(),pitch(),...(d.asks||[]).map(x=>`- ${ASKED[x.a-1][0]} ${ASKED[x.a-1][1]} ${x.link}`),...(d.plan?.moves?.length?['','HOW YOU WIN IT',d.plan.goal,...d.plan.moves.map((x,i)=>`${i+1}. ${x.do}: “${x.say}”`)]:[]),...(d.background?[d.background]:[]),...(d.mentions?.length?['','WORTH MENTIONING',...d.mentions.map(m=>`- ${m.say}`)]:[]),...(d.news?.length?['','NEWS',...d.news.map(x=>`- ${x.title}${x.date?` (${x.date})`:''}: ${x.careful?'know about it, don’t raise it':x.say||x.why} ${x.url}`)]:[]),...(d.plan?.goal?['','FIND OUT AND BE READY',...d.plan.gaps.map(g=>`- Find out: ${CRIT[g.c-1]}. “${CRITQ[g.c]}”`),...d.plan.objections.map(x=>`- They may say “${OBJ[x.o-1][0]}” Answer: “${OBJ[x.o-1][5].startsWith('intro')?pitch():OBJ[x.o-1][3]}”`)]:[]),'','PUBLIC FACTS',...R.facts.map(f=>`- ${f.text}${f.url?` (${f.url})`:''}`),'','GUESSES TO TEST',...d.hypotheses.map(h=>`- ${h.text} ${h.why}`),'','QUESTIONS',...d.questions.map(q=>`- [${STEPNAME[q.step]}] ${q.q}`)].join('\n')};
function prep(){
  const c=S.ctx,s=S.src,t=(k,l,h)=>`<div><label class="f" for="c-${k}">${l}<small>${h}</small></label><input id="c-${k}" data-ctx="${k}" value="${esc(c[k])}"></div>`;
  const sel=(k,l,h,o)=>`<div><label class="f" for="c-${k}">${l}<small>${h}</small></label><select id="c-${k}" data-ctx="${k}">${opts(o,c[k])}</select></div>`;
  const map=(o,f)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,f(v)]));
  const src=(k,l,h,p)=>`<div><label class="f" for="s-${k}">${l}<small>${h}</small></label><input id="s-${k}" data-src="${k}" value="${esc(s[k])}" placeholder="${p}" autocomplete="off"></div>`;
  
  const later=S.type!=='discovery',open=[...document.querySelectorAll('#v-prep details[id][open]')].map(e=>e.id);
  const extra=`<details class="paste"${s.paste||(later&&!S.prev.length)?' open':''}><summary>${later?'What happened so far: your notes, their emails, the proposal':'Add anything else you have: an email, a job ad, notes (optional)'}</summary><textarea id="s-paste" data-src="paste" rows="4" aria-label="Text about them">${esc(s.paste)}</textarea></details>`,
   fields=src('name','Their name','First and last name, or their LinkedIn link','Jane Example')+src('url','Company website','Or the company’s name or LinkedIn page','example.com');
  const running=`<div class="end"><button id="stop" hidden>Stop</button><p id="status" role="status"></p></div><ul id="prog" class="prog" style="margin-top:14px" hidden></ul>`;
  $('v-prep').innerHTML=(S.brief?`<div class="who"><a href="#people">All people</a><button data-new>New person</button></div>${journey()}${running}
  ${sheet()}<details id="redo"><summary>Correct or update ${esc(first()||'this person')}’s sheet</summary><div class="two" style="margin-bottom:14px">${fields}</div>${extra}<div class="end block"><button class="go" id="research">Update the call sheet</button><button id="anew">Search the web again too</button></div></details>`
  :`<h2>Prepare a call</h2><div class="newp">${fields}<button class="go" id="research">Prepare me</button></div>${running}
  <p class="lab" style="margin-top:14px">Which call is it?</p>${journey()}${extra}
  <details class="paste" id="crmwrap"${crmQ?' open':''}><summary>Find them in Pipedrive instead</summary><div id="crm"><label class="f" for="crmq">A person or a company<small>Prepare several in a row. They queue up in the list below.</small></label><div class="find"><input id="crmq" type="search" value="${esc(crmQ)}" autocomplete="off"><button id="crmgo">Find</button></div><div id="crmres"></div></div></details>
  <div id="callbox"></div>`)+`
  <details class="block" id="extra"><summary>${S.brief?'Call details and checklists':'What we do, call details and checklists'}</summary>${S.brief?'':`<div id="icpbox">${icpBox()}</div>`}${S.brief?'':pitchBox()}
  <h3>Call details${S.brief?': filled in from the research, change anything that’s wrong':', if you’d rather fill them in by hand'}</h3>
  <div class="three">${t('company','Company','Used in your notes and email')}${t('contact','Contact’s first name','Used in your opening line')}
  ${sel('role','Their role','Sets the questions and the pitch',{'':'Not set',...map(ROLES,v=>v[0])})}${sel('industry','Industry','Sets the examples in the pitch',map(INDUSTRIES,v=>v[0]))}${sel('group','ICP group','Sets the ICP questions',map(ICP,v=>v.n))}${sel('need','What they seem to need','Your best guess for now',map(NEEDS,v=>v.n))}${sel('region','Where they are','Adds local cautions',map(REGIONS,v=>v[0]))}
  ${t('init','The initiative','Finishes “what’s happening with…”')}${t('trigger','The trigger','Finishes “I read about…”')}${t('hypo','Your hypothesis','What you think the real problem is')}</div>
  <label class="ck"><input type="checkbox" id="c-bank" data-ctx="bank"${c.bank?' checked':''}><span>They’re a bank or another regulated firm. Add the risk, data and supplier questions.</span></label>
  <div id="card" style="margin-top:20px">${roleCard()}</div>
  <div class="two"><div><h3>Before you dial in</h3>${ck('p',kit().prep)}</div><div><h3>Never on a call</h3><ul>${NEVER.map(x=>`<li>${x}</li>`).join('')}</ul><p style="margin-top:12px"><b>Aim of a ${S.len}-minute ${kit().n.toLowerCase()} call:</b> ${kit().aim[S.len]}</p></div></div></details>
  <div class="end">${S.brief?'':'<button id="tocall">Open a blank script</button>'}<button id="demo">Load a practice call</button>${window.claude?.hosted?'':'<button id="example">See a real example</button>'}</div>
  <p class="dim" style="margin-top:14px">This page is internal, so don’t share your screen with it open. Calls and notes are saved privately to your account on this page, and only you can open them. LinkedIn is found and read through MONID, for about one US cent a person. Searches use only names, titles, companies and links. Your own notes go to Claude to write the questions, but not into any search. <span class="sync"></span></p>`;
  open.forEach(id=>{const e=$(id);if(e)e.open=true});grow();
  crmShow();stat();callList();syncNote();
}
const grow=()=>document.querySelectorAll('.ql textarea,.says textarea').forEach(e=>{if(!CSS.supports('field-sizing','content')){e.style.height='auto';e.style.height=e.scrollHeight+'px'}});
const HOSTED=!!window.claude?.hosted,NOAI=HOSTED?'Research isn’t switched on yet. The AI key still needs adding.':'This works when the page is open in Claude.';
let crmQ='',crmR=null,crmMsg='',listQ='',listAll=false;const queue=[];
const state=c=>job?.T===c?'Preparing…':queue.includes(c)?'In line':c.brief?'Ready':c.err?'Needs a look':'Not prepared';
function crmShow(){const e=$('crmres');if(!e)return;
  e.innerHTML=crmMsg?`<p class="dim" style="margin-top:8px">${esc(crmMsg)}</p>`:crmR?`<ul class="pick">${crmR.map((p,i)=>{const c=CALLS.find(x=>x.crm?.person===p.id);return`<li><span><b>${esc(p.name)}</b><br>${esc([p.title,p.org].filter(Boolean).join(', '))}${p.li?'':' <span class="dim">No LinkedIn link saved</span>'}</span>${c?`<button data-open="${esc(c.id)}">Open</button>`:`<button class="go" data-pick="${i}">Prepare</button>`}</li>`}).join('')}</ul>`:''}
async function crmSearch(){const q=$('crmq').value.trim();crmQ=q;crmR=null;
  if(q.length<2)crmMsg='Type at least two letters.';else if(!mcp)crmMsg='Pipedrive works when this page is open in Claude.';
  else{crmMsg='Searching…';crmShow();try{const r=await crmFind(mcp,q);if(crmQ!==q)return;crmR=r;crmMsg=r.length?'':'Nobody found. Try the company name, or type their name and website above.'}
    catch(e){if(crmQ!==q)return;crmMsg={server_not_connected:HOSTED?'Pipedrive isn’t set up on this site yet.':'Pipedrive isn’t connected. Connect it in your Claude settings.',needs_reauth:'Reconnect Pipedrive in your Claude settings.',not_in_manifest:'Pipedrive wasn’t allowed on this page. Reload and allow it.',approval_required:'Pipedrive needs your approval. Press Find again and allow it.'}[e?.code]||'Pipedrive didn’t answer. Try again.'}}
  crmShow()}
async function crmPick(p,b){b.disabled=true;const c=fresh();c.len=S.len;c.type=S.brief?'discovery':S.type;c.crm={person:p.id,org:p.org};c.src.name=p.li||p.name;c.ctx.contact=p.name.split(' ')[0];c.ctx.company=p.org;
  if(!p.li&&p.orgId)c.src.url=await crmCompany(mcp,p.orgId).catch(()=>'');
  save(c);const why=begin(c);if(why){c.err=why;save(c)}
  crmShow();callList();toast(why?`${p.name}: ${why}`:`${p.name} is being prepared. See the list below.`)}
const SIZE={scale:'Scale-up',ent:'Enterprise',bank:'Large bank',small:'Below our size','':'Not sorted yet'},FIT={good:'Good fit',check:'Check the fit',poor:'Poor fit','':'Not checked yet'},STATUS={active:'Active',later:'Later',won:'Won',lost:'Lost'};
const GROUPS={stage:['Call stage',p=>KIT[p.stage].n,Object.values(KIT).map(k=>k.n)],size:['Company type',p=>SIZE[p.group],Object.values(SIZE)],fit:['Fit',p=>FIT[p.fit],Object.values(FIT)],industry:['Industry',p=>p.sector,null],status:['Status',p=>STATUS[p.status],Object.values(STATUS)]};
let groupBy='stage';try{const g=localStorage.getItem(KEY+'-group');if(GROUPS[g])groupBy=g}catch{}
// One entry per person, whatever number of calls they've had.
function people(){const D=new Map(),rank=Object.keys(KIT);for(const c of CALLS)if(keep(c)){const k=dealOf(c);D.has(k)?D.get(k).push(c):D.set(k,[c])}
  return[...D.values()].map(L=>{L.sort((a,b)=>rank.indexOf(b.type)-rank.indexOf(a.type)||b.t-a.t);const top=L[0],c=L.find(x=>x.brief)||top,b=c.brief,li=b?.li||{},co=li.company||{},R=b?.research||{company:{},person:{}},note=k=>L.map(x=>(x.notes[k]||'').trim()).find(Boolean)||'';
    return{calls:L,top,name:li.person?.name||R.person.name||b?.name||c.ctx.contact||c.src.name||c.src.url,title:li.person?.now[0]?.title||R.person.title||'',company:c.ctx.company||co.name||'',site:co.website||(classify(c.src.url)?.type==='site'?classify(c.src.url).url:''),profile:li.person?.url||'',
      industry:co.industry||R.company.industry||'',sector:INDUSTRIES[c.ctx.industry]?.[0]||'Not set',size:co.people?co.people.toLocaleString('en-GB'):'',hq:co.hq||R.company.hq||'',group:SIZE[c.ctx.group]?c.ctx.group:'',fit:b?.draft.fit.level||'',stage:KIT[top.type]?top.type:'discovery',status:STATUS[top.status]?top.status:'active',
      state:state(top),next:note('next'),problem:note('problem')||note('cause'),worry:note('concern'),at:Math.max(...L.map(x=>x.brief?.at||x.t||0)),summary:b?.draft.summary||'',stack:(R.stack||[]).join(', ')}}).sort((a,b)=>b.at-a.at)}
const day=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const matches=p=>{const h=[p.name,p.title,p.company,p.industry,p.sector,p.hq,p.stack,p.next,p.problem,SIZE[p.group],FIT[p.fit],STATUS[p.status],KIT[p.stage].n].join(' ').toLowerCase();return listQ.toLowerCase().split(/\s+/).every(w=>h.includes(w))};
function callList(){const e=$('callbox');if(!e)return;const all=people(),L=all.filter(matches),max=listAll||listQ?L.length:60;
  if(!all.length){e.innerHTML='<h2>People</h2><p class="lead">Everyone you search for is saved here and sorted for you.</p>';return}
  if(!$('calls'))e.innerHTML=`<div class="phead"><div><h2 id="callh"></h2><span class="sync"></span></div><div class="end"><button data-out="copy">Copy for Google Sheets</button><button data-out="file">Download as CSV</button></div></div>
  <div class="ptools"><input id="listq" type="search" aria-label="Search your people" placeholder="Search by name, company, technology or notes" value="${esc(listQ)}"><label for="groupby">Sort into</label><select id="groupby">${Object.entries(GROUPS).map(([k,g])=>`<option value="${k}"${k===groupBy?' selected':''}>${g[0]}</option>`).join('')}</select></div><div id="calls"></div>`;
  $('callh').textContent=`People (${all.length})`;syncNote();
  const [,of,order]=GROUPS[groupBy],G=new Map();for(const p of L.slice(0,max)){const k=of(p);G.has(k)?G.get(k).push(p):G.set(k,[p])}
  const names=order?order.filter(k=>G.has(k)):[...G.keys()].sort();
  const row=p=>`<li class="${p.status}"><div><b>${esc(p.name)}</b><span>${esc(p.title)}</span></div><div><b>${esc(p.company)}</b><span>${esc([p.industry,p.size&&`${p.size} people`].filter(Boolean).join(', '))}</span></div>
   <div><span>${SIZE[p.group]}</span><span class="fit ${p.fit}">${FIT[p.fit]}</span></div><div><span>${KIT[p.stage].n}: ${p.state.toLowerCase()}</span><span>${p.next?`Next: ${esc(p.next)}`:day(p.at)}</span></div>
   <div class="end"><select data-status="${esc(dealOf(p.top))}" aria-label="Status of ${esc(p.name)}">${Object.entries(STATUS).map(([k,t])=>`<option value="${k}"${k===p.status?' selected':''}>${t}</option>`).join('')}</select><button class="go" data-open="${esc(p.top.id)}">Open</button><button data-del="${esc(dealOf(p.top))}" aria-label="Remove ${esc(p.name)}">Remove</button></div></li>`;
  const h=names.map(k=>`<section><h3>${esc(k)} <small>${G.get(k).length}</small></h3><ul class="ppl">${G.get(k).map(row).join('')}</ul></section>`).join('')+(L.length>max?`<button id="listall">Show all ${L.length}</button>`:'')+(L.length?'':'<p>Nobody matches that.</p>');
  if($('calls').dataset.h!==h&&!$('calls').contains(document.activeElement?.closest?.('select'))){$('calls').innerHTML=h;$('calls').dataset.h=h}}
const COLS=[['Name','name'],['Title','title'],['Company','company'],['Website','site'],['LinkedIn','profile'],['Industry','industry'],['People','size'],['Head office','hq'],['Company type',p=>SIZE[p.group]],['Fit',p=>FIT[p.fit]],['Stage',p=>KIT[p.stage].n],['Status',p=>STATUS[p.status]],['Next step','next'],['Problem','problem'],['Worry','worry'],['Technology','stack'],['Summary','summary'],['Prepared',p=>p.at?new Date(p.at).toISOString().slice(0,10):'']];
// A leading = + - or @ would run as a formula in a spreadsheet, so those cells start with an apostrophe.
const cell=v=>{v=String(v??'').replace(/\s+/g,' ').trim();return/^[=+\-@]/.test(v)?"'"+v:v};
const table=()=>[COLS.map(c=>c[0]),...people().filter(matches).map(p=>COLS.map(([,f])=>cell(typeof f==='function'?f(p):p[f])))];
async function sendOut(how){const T=table();
  if(how==='copy'){try{await navigator.clipboard.writeText(T.map(x=>x.join('\t')).join('\n'));toast(`${T.length-1} copied. Click a cell in your sheet and paste.`)}catch{toast('Your browser blocked copying. Use Download as CSV.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+T.map(x=>x.map(v=>`"${v.replace(/"/g,'""')}"`).join(',')).join('\r\n')],{type:'text/csv'}));a.download=`people-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function stat(msg){callList();const e=$('status');if(!e)return;const mine=job?.T===S,line=queue.indexOf(S);
  $('research').disabled=mine||line>=0;$('stop').hidden=!(mine||line>=0);
  const P=(mine?job.steps:S.err?S.lastSteps:null)||[];$('prog').hidden=!P.length;$('prog').innerHTML=P.map(s=>`<li class="${s.state}">${esc(s.t)}<span>${{wait:'',run:'reading…',ok:'done',bad:esc(s.why||'skipped')}[s.state]}</span></li>`).join('');
  e.textContent=mine?`Usually one to three minutes. You can leave this open and work on another call. ${mm(Math.floor((Date.now()-job.at)/1000))}`:line>=0?`In line, ${line+1} ahead of it.`:msg!==undefined?msg:S.err||S.note||(sample?'':NOAI+' You can fill in the details by hand.')}
// P profile, K company page, W website, N person's name, C company's name. The two boxes can be filled in either way round.
const parts=T=>{const a=classify(T.src.name),b=classify(T.src.url),A=[a,b].filter(Boolean),get=t=>A.find(x=>x.type===t),P=get('person'),nm=x=>x?.type==='name'?x:null;
  const N=P?null:nm(a)||(a&&nm(b)),org=T.crm?.org;return{P,K:get('company'),W:get('site'),N,C:nm(b)&&nm(b)!==N?nm(b):org?{type:'name',name:org,id:org.toLowerCase()}:null,bad:get('badlink')}};
const keyOf=p=>[p.P?.id||p.N?.id,p.K?.id||p.W?.id||p.C?.id].filter(Boolean).join('|');
// Puts a call in line. Returns a reason if it can't be prepared.
function begin(T){if(!sample)return NOAI;const p=parts(T);
  if(p.bad)return'That LinkedIn link isn’t a profile or company page. Open the profile and copy the address, for example linkedin.com/in/their-name.';
  if(!p.P&&!p.K&&!p.W&&!p.C)return p.N?'Add the company’s website too, so I find the right person.':'Type their name and the company’s website.';
  if(job?.T===T||queue.includes(T))return'';T.err='';T.note='';queue.push(T);nextUp();return''}
async function nextUp(){if(job||!queue.length)return;const T=queue.shift();try{await run(T)}finally{job=null;stat();nextUp()}}
function research(anew){at_('prep');
  if(job?.T===S||queue.includes(S))return;S.anew=!!anew;const key=keyOf(parts(S));
  if(key&&(S.demo||S.id==='example'||(S.brief&&S.brief.key!==key))){const src={...S.src},len=S.len,type=S.type,firm=k=>String(k||'').split('|').pop(),link=S.brief&&firm(S.brief.key)===firm(key)?{deal:dealOf(S),prev:S.prev,notes:S.notes}:{},hyp=S.demo||S.id==='example'?'':S.ctx.hypo;if(S.brief?.src){S.src=S.brief.src;save()}S=fresh();Object.assign(S,{src,len,type},link);if(hyp&&!CALLS.some(c=>c.ctx.hypo===hyp))S.ctx.hypo=hyp;save();strip();prep()}
  const why=begin(S);stat(why||undefined);if(why)$('s-name').focus()}
const limit=(p,ms)=>{let t;return Promise.race([p,new Promise((_,j)=>t=setTimeout(()=>j({code:'server_unavailable'}),ms))]).finally(()=>clearTimeout(t))};
async function run(T){
  const {P,K,W,N,C:CN}=parts(T),key=keyOf(parts(T)),me=job={T,ctl:new AbortController(),at:Date.now(),steps:[]},sig=me.ctl.signal;
  const step=(t,on)=>{const s={t,state:'wait'};if(on)me.steps.push(s);return s};
  const sP=step(P?'LinkedIn profile':'Finding them on LinkedIn',P||N),sQ=step('Their recent posts',P||N),sK=step('Company page',true),sL=step('Company posts',true),sN=step('Recent news',true),sW=step('Website and hiring',true),sD=step('Writing your call sheet',true);
  const stopped=new Promise((_,j)=>sig.addEventListener('abort',()=>j({code:'cancelled'})));stopped.catch(()=>{});
  const go=async(s,f)=>{s.state='run';stat();try{const r=await Promise.race([f(),stopped]);s.state='ok';stat();return r}catch(e){if(sig.aborted)throw{code:'cancelled'};s.state='bad';s.why=WHYNOT[e?.code]||'couldn’t read it';stat();return null}};
  const need=()=>{if(!mcp)throw{code:'server_not_connected'}};
  const clock=setInterval(()=>job===me&&stat(),1000);stat();let msg='',stopCode='';
  try{
    const li={person:null,posts:[],company:null,companyPosts:[]};
    // The web search is the dearest part, so a recent one for the same person is used again.
    const had=[T.known,T.brief&&{key:T.brief.key,at:T.brief.webAt||T.brief.at,research:T.brief.research}].find(x=>x&&x.key===key&&x.research?.facts?.length&&Date.now()-x.at<14*864e5),old=T.anew?null:had;delete T.anew;
    const search=(site,company,name,title)=>go(sW,()=>{if(!canSearch)throw{code:'web_search_unavailable'};return sample.json(researchPrompt({site,company,name,hint:title}),{webSearch:true,signal:sig,cache:T.brief?false:{gcTime:36e5}})});
    const readPosts=url=>{const p=go(sQ,()=>{need();return limit(getPosts(mcp,url,sig),75e3)});p.catch(()=>{});return p};
    // The web search is the slowest part, so it starts straight away when a website or company name was typed.
    let posts=P?readPosts(P.url):null,webP=old?go(sW,async()=>old.research):!P&&!K&&(W||CN)?search(W?.url||'',CN?.name||'',N?.name||'',''):null,found=null;webP?.catch(()=>{});
    if(P)li.person=await go(sP,()=>{need();return limit(getPerson(mcp,P.url,sig),75e3)});
    else if(N){
      if(K)li.company=await go(sK,()=>{need();return limit(getCompany(mcp,K.url,sig),75e3)});
      const want={host:W?hostOf(W.url):hostOf(li.company?.website),name:li.company?.name||CN?.name||''};
      if(want.host||want.name)found=await go(sP,()=>{need();return limit(findPerson(mcp,N.name,want,sig),12e4)});
      if(found?.person){li.person=found.person;posts=readPosts(found.person.url)}
      else{if(sP.state!=='bad'){sP.state='bad';sP.why=found?.maybe.length?'couldn’t confirm which one':'no profile found'}sQ.state='bad';sQ.why='needs their profile';stat()}}
    const now=li.person?.now||[],h=(li.person?.headline||'').toLowerCase(),main=found?.person?0:now.findIndex(x=>x.company&&h.includes(x.company.toLowerCase()));if(main>0)now.unshift(now.splice(main,1)[0]);
    const cu=K?.url||(found?.person?now[0]?.companyUrl:now.find(x=>x.companyUrl)?.companyUrl);
    if(!webP)webP=!K&&now[0]?.company?search(W?.url||'',now[0].company,li.person.name,now[0].title):null;webP?.catch(()=>{});
    if(li.company);else if(cu)li.company=await go(sK,()=>{need();return limit(getCompany(mcp,cu,sig),75e3)});else if(!P&&(W||CN))li.company=await go(sK,()=>{need();return limit(findCompany(mcp,{host:W?hostOf(W.url):'',name:CN?.name||''},sig),9e4)});else{sK.state='bad';sK.why=li.person?'no company on their profile':'needs their profile'}
    const cposts=li.company?.slug?go(sL,()=>limit(getCompanyPosts(mcp,li.company.slug,sig),75e3)):(sL.state='bad',sL.why='needs the company page',null);cposts?.catch(()=>{});
    const name=li.person?.name||N?.name||'',title=now[0]?.title||'',company=li.company?.name||now[0]?.company||CN?.name||'',site=W?.url||li.company?.website||'';
    if(!company&&!site)throw{code:'nothing_found'};
    const nw=company?go(sN,()=>{need();return limit(getNews(mcp,company,name,sig),6e4)}):(sN.state='bad',sN.why='needs the company’s name',null);nw?.catch(()=>{});
    let R=cleanResearch({});
    const web=await(webP||search(site,company,name,title));
    if(web)R=cleanResearch(web);const webAt=old?old.at:Date.now();
    li.posts=(await posts)||[];li.companyPosts=(await cposts)||[];const news=(await nw)||[];
    const hasLi=!!(li.person||li.company);
    if(!hasLi&&!web&&!news.length&&!T.src.paste.trim())throw{code:'nothing_found'};
    sD.state='run';stat();
    const D=cleanDraft(await Promise.race([sample.json(draftPrompt({research:R,name:name||N?.name,hint:title,paste:T.src.paste.trim(),hypo:T.ctx.hypo.trim(),li:hasLi?li:null,news,type:T.type,prev:T.prev}),{signal:sig,cache:false}),stopped]),T.type);
    if(!D.questions.length)throw{code:'invalid_json'};
    D.mentions=D.mentions.map(m=>{const p=(m.id[0]==='P'?li.posts:li.companyPosts)[m.id.slice(1)-1];return p&&{say:m.say,url:p.url,date:p.date}}).filter(Boolean);
    const jobs=rolesOf(li),src=f=>{const i=f.slice(1)-1,x={P:li.posts,C:li.companyPosts,N:news,F:R.facts,J:jobs,A:li.person?.articles}[f[0]]?.[i];if(f==='T')return{t:T.prev.length?'From your notes.':'From what you pasted.'};if(!x)return{t:'From their role.'};
      return{P:{t:`From their post${x.date?`, ${x.date}`:''}.`,url:x.url},C:{t:`From a company post${x.date?`, ${x.date}`:''}.`,url:x.url},N:{t:`From the news: ${x.source||host(x.url||'')}.`,url:x.url},F:{t:x.url?`From ${host(x.url)}.`:'From the web, no source.',url:x.url},J:{t:`From their job as ${x.title}.`,url:li.person?.url},A:{t:'From their article.',url:x.url}}[f[0]]};
    D.questions=D.questions.map(q=>({...q,src:src(q.from)}));
    D.news=D.news.map(x=>{const a=news[x.id.slice(1)-1];return a&&{...x,title:a.title,url:a.url,source:a.source,date:a.date}}).filter(Boolean);
    sD.state='ok';
    const same=(a,b)=>{a=a.toLowerCase();b=b.toLowerCase();return a&&b&&(a.includes(b)||b.includes(a))};
    let warn='';
    if(li.person&&K&&li.company&&!now.some(x=>same(x.company,li.company.name)))warn=`Their profile doesn’t show a current job at ${li.company.name}. ${now[0]?`It shows ${now[0].title} at ${now[0].company}.`:'It shows no current job.'}`;
    else if(li.person&&T.crm?.org&&now.length&&!now.some(x=>same(x.company,T.crm.org)))warn=`Pipedrive has them at ${T.crm.org}, but their LinkedIn shows ${now[0].title} at ${now[0].company}. They may have moved.`;
    else if(li.person&&!K&&now.length>1)warn=`Their profile lists ${now.length} current jobs. I used ${company}. For another one, paste that company’s link too.`;
    else if(found?.twins)warn=`LinkedIn shows more than one ${name} linked to ${company}. I used the ${now[0]?.title||'first one'}.`;
    else if(W&&li.company?.website&&hostOf(li.company.website)!==hostOf(W.url)&&!P)warn=`The LinkedIn page I used, ${li.company.name}, gives its website as ${hostOf(li.company.website)}, and you typed ${hostOf(W.url)}. Check it’s the same company.`;
    const x=T.ctx;T.known=null;T.brief={key,name,webAt,maybe:found?.person?[]:found?.maybe||[],src:{...T.src},at:Date.now(),research:R,draft:D,warn,li:hasLi?{person:li.person&&{name:li.person.name,headline:li.person.headline,url:li.person.url,articles:li.person.articles,now:li.person.now.map(({title,company,from,to})=>({title,company,from,to})),past:li.person.past.map(({title,company,from,to})=>({title,company,from,to}))},company:li.company&&{...li.company,about:cut(li.company.about,420)},posts:li.posts,companyPosts:li.companyPosts}:null,headlines:news.map(({title,url,source,date})=>({title,url,source,date}))};if(D.pitch)T.pitch='';T.opening='';
    Object.assign(x,{company:company||R.company.name||W?.id||x.company,contact:li.person?.first||name.split(/\s+/)[0]||x.contact,role:D.role||x.role,need:D.need!=='unsure'?D.need:x.need,region:D.region||x.region,industry:D.industry||x.industry,group:groupFor(li.company?.people||0,/bank/i.test(`${li.company?.name} ${li.company?.industry}`)?'bank':D.industry||x.industry,D.group)||x.group,bank:D.regulated||D.industry==='bank'||x.bank,init:D.init||x.init,trigger:D.trigger||x.trigger});
    for(const k in T.asked)if(/-[xh]\d/.test(k))delete T.asked[k];for(const k in T.heard)if(/-h\d/.test(k))delete T.heard[k];
    if(T.type==='discovery'){if(D.hypotheses.length)T.done.p1=true;if(R.facts.length>2)T.done.p2=true}
  }catch(e){stopCode=String(e?.code||'');if(sD.state==='run'){sD.state='bad';sD.why='stopped'}msg=e?.code==='nothing_found'?'I couldn’t read enough to work with. Check the name and website, or paste their LinkedIn link.':FAIL[e?.code]||'Something went wrong. Try again.'}
  clearInterval(clock);const kept=me.steps.filter(s=>s.state==='bad'&&s!==sD);
  T.err=msg;T.note=msg||!kept.length?'':`Done, but without: ${kept.filter((s,i)=>!/^needs/.test(s.why)&&kept.findIndex(z=>z.why===s.why)===i).map(s=>`${s.t.toLowerCase()} (${s.why})`).join(', ')}.`;T.lastSteps=msg?me.steps.filter(s=>s.state!=='wait'):null;job=null;
  // These won't clear by themselves, so don't burn through the rest of the line.
  if(/not_granted|sampling_disabled|session_expired|rate_limited/.test(stopCode))for(const c of queue.splice(0)){c.err=msg;save(c)}
  if(CALLS.includes(T)||T===S)save(T);
  if(T===S&&view==='prep'){const top=scrollY<300;at_('prep');prep();navs();if(!msg&&top)document.querySelector('.sheet')?.scrollIntoView({block:'start'})}
  else if(!sig.aborted)toast(msg?`${label(T)}: ${msg}`:`${label(T)} is ready`,msg?null:()=>openCall(T),'Open');
}
const has=(l,k)=>n(k)?`${l}: ${n(k)}`:null;
const MAIL={delivery:['Thank you all for your time today. Here’s what we worked through.',[['The first piece of work','scope'],['What it depends on','deps'],['The system today','tech'],['What stays with your team','owns'],['How we’ll know it’s done','accept'],['Risks to manage','risks'],['Still to check','unknown']]],
 followup:['Thank you for your time today. Here’s where I think we are.',[['What’s changed','changed'],['What you want to solve','problem'],['Date that matters','date'],['What we need to answer for you','concern'],['Steps to a decision','process']]],
 closing:['Thank you for your time today. Here’s what we discussed. Prices, people and start dates are final once we’ve both confirmed them in writing.',[['Terms we talked through','terms'],['Still open','concern'],['Steps before we start','plan'],['Date that matters','date']]]};
const email=()=>{const c=S.ctx,M=MAIL[S.type];if(M)return[`Subject: ${{delivery:'What we agreed on scope',followup:'Where we are and what’s next',closing:'What we agreed and what’s left'}[S.type]}${c.company?`: ${c.company}`:''}`,'',`Hi ${c.contact||'there'},`,'',M[0],'',...M[1].map(([l,k])=>has(l,k)),'',has('Next step','next')||'Next step: add who does what, and the date','','Please correct anything I’ve misunderstood.','','Best regards,'].filter(x=>x!==null).join('\n');
  return[`Subject: Recap of our call${c.company?`: ${c.company}`:''}`,'',`Hi ${c.contact||'there'},`,'','Thank you for your time today. Here’s what I understood.','',
  has('What you want to achieve','success'),has('Date that matters','date'),has('What’s in the way',n('problem')?'problem':'cause'),has('What it affects','impact'),has('What stays with your team','owns'),has('What we need to check','unknown'),'',
  has('Next step','next')||'Next step: add who does what, and the date','','Please correct anything I’ve misunderstood.','','Best regards,'].filter(x=>x!==null).join('\n')};
const pipe=()=>{const c=S.ctx,o=(l,k)=>`${l}: ${n(k)||'UNKNOWN'}`,t=CRIT.map((x,i)=>`${i+1}. ${x}: ${S.score[i]??'not scored'}`);
  if(S.type!=='discovery')return[`${kit().n.toUpperCase()} CALL`,`Account: ${c.company||'UNKNOWN'}`,`Contact: ${[c.contact,role()?.[0]].filter(Boolean).join(', ')||'UNKNOWN'}`,`Likely service: ${need().n}`,'',...[...new Set(kit().steps.flatMap(s=>s.notes))].filter(k=>k!=='next').map(k=>o(NOTES[k][0],k)),'',o('NEXT STEP','next'),'','SCORECARD (0 unknown, 1 stated, 2 verified)',...t].join('\n');
  return[`Account: ${c.company||'UNKNOWN'}`,`Contact: ${[c.contact,role()?.[0]].filter(Boolean).join(', ')||'UNKNOWN'}`,`ICP group: ${S.ctx.group?ICP[S.ctx.group].n:'UNKNOWN'}`,`Likely service: ${need().n}`,`Trigger: ${c.trigger||'UNKNOWN'}`,o('Attendees','attend'),o('Their goal for the call','goal'),o('Priority and sponsor','priority'),'',
  o('PROBLEM (their words)','problem'),o('ROOT CAUSE','cause'),`OUR HYPOTHESIS (unconfirmed): ${c.hypo||S.brief?.draft.hypotheses[0]?.text||'none written'}`,o('IMPACT','impact'),o('SUCCESS MEASURE','success'),o('CRITICAL EVENT','date'),'',o('OWNERSHIP','people'),o('CLIENT KEEPS','owns'),o('FUNDING, RANGE, MODEL','money'),o('SUPPLIER ROUTE','route'),o('DECISION PROCESS','process'),o('ALTERNATIVES','comp'),o('TECHNICAL NOTES','tech'),o('TO VALIDATE','unknown'),'',o('NEXT STEP','next'),'','ICP CHECK',...ICPFIT.map(([k,t])=>`${t}: ${S.done['i-'+k]?'yes, confirmed on the call':S.brief?.draft.icp?.[k]?'likely, '+S.brief.draft.icp[k]:'UNKNOWN'}`),'','SCORECARD (0 unknown, 1 stated, 2 verified)',...t].join('\n')};
const at=(ids,v)=>ids.filter(i=>(S.score[i-1]??0)<v);
const GATES=[['Create the deal',()=>at([1,2,3,7],1),'A dated funding decision can stand in for number 3.'],['Start scoping',()=>at([1,2,3,4],1),'Also needs a Delivery or Recruitment owner for number 10.'],['Send a proposal',()=>[...new Set([...at([1,2,3,5,6,10],2),...at([4,7,8,11],1)])].sort((a,b)=>a-b),'Delivery, Recruitment and Finance must all confirm first.'],['Commit it in the forecast',()=>[...new Set([...at([1,2,3,4,5,6,7,8,9,10,11],1),...at([3,5,6,8,10],2)])].sort((a,b)=>a-b),'Reviewed by your sales lead.']];
const gates=()=>GATES.map(([t,f,h])=>{const x=f();return`<div class="fld gate"><b>${t}<span class="${x.length?'':'ok'}">${x.length?'Not yet':'Ready'}</span></b>${x.length?`Raise ${x.length>1?'numbers':'number'} ${x.join(', ')}. `:''}${h}</div>`}).join('');
function wrap(){
  const later=S.type!=='discovery',keys=later?[...new Set([...kit().fields.flatMap(f=>f[1]),'next'])]:['problem','cause','impact','success','date','owns','unknown','next'];
  const empty=(later?[...MAIL[S.type][1].map(([l,k])=>[k,l.toLowerCase()]),['next','next step']]:[['success','outcome'],['date','date'],['problem','problem'],['impact','impact'],['owns','what stays with them'],['next','next step']]).filter(x=>!n(x[0])).map(x=>x[1]);
  const order=Object.keys(KIT),up=order[order.indexOf(S.type)+1];
  $('v-wrapup').innerHTML=`<h2>Finish it the same day</h2><p class="lead">Both texts are built from your call notes. Read them before you use them.</p>
  <details class="block"${keys.some(k=>!n(k))?' open':''}><summary>Add what you remember, while it’s fresh</summary><div class="two" style="margin:8px 0 0">${keys.map(k=>`<div>${inp(k,'w')}</div>`).join('')}</div></details>
  <div class="two"><div><h3>Recap email to the client</h3>${empty.length?`<p>Not filled in yet: ${empty.join(', ')}.</p>`:''}<pre id="mail">${esc(email())}</pre><button class="go" data-copy="mail">Copy email</button><p style="margin-top:14px">Budget, people and competitor notes are left out on purpose.</p></div>
  <div><h3>Note for Pipedrive</h3><pre id="pipe">${esc(pipe())}</pre><button class="go" data-copy="pipe">Copy note</button></div></div>
  ${S.brief&&!S.demo?`<div class="block"><h3>What comes next?</h3><p>Pick the next call. It starts from these notes and writes new questions, without paying for the web search again.</p><div class="end">${order.filter(t=>t!==S.type).map(t=>`<button${t===up?' class="go"':''} data-type="${t}">${inDeal(t)?'Open':'Plan'} the ${KIT[t].n.toLowerCase()} call</button>`).join('')}</div></div>`:''}
  ${later?'':`<div class="two"><div><h3>Are they our kind of client?</h3><p>Tick what they confirmed on the call.${S.ctx.group?` ICP group: ${ICP[S.ctx.group].n}.`:''}</p>${ICPFIT.map(([k,t])=>`<label class="ck"><input type="checkbox" id="i-${k}" data-done="i-${k}"${S.done['i-'+k]?' checked':''}><span>${t}</span></label>`).join('')}</div><div><h3>Signs they aren’t</h3><ul>${ANTI.map(x=>`<li>${x}</li>`).join('')}</ul></div></div>`}
  <div class="two"><div><h3>Score what you can prove</h3><p>0 is unknown. 1 is one person said so. 2 is documented, or confirmed by a second person.</p>
  ${CRIT.map((x,i)=>`<div class="sc"><span>${i+1}. ${x}</span><span class="seg" role="group" aria-label="${x}">${[0,1,2].map(v=>`<button data-sc="${i}" data-v="${v}" aria-pressed="${S.score[i]===v}">${v}</button>`).join('')}</span></div>`).join('')}</div>
  <div><h3>What you’re ready to do</h3><div id="gates">${gates()}</div><p style="margin-top:12px">A high score elsewhere never makes up for a 0 on the problem, funding, budget holder or feasibility. These gates are proposed in the playbook and still need sales leadership’s sign-off.</p>
  <h3 style="margin-top:26px">Before the end of the day</h3>${ck('a',kit().after)}</div></div>`;
}
function why(){
  $('v-why').innerHTML=`<h2>Why the script is built this way</h2><p class="lead">The method, lines and limits come from your discovery playbook. I checked its main numbers and added the newer research below.</p>
  <table class="stack block"><thead><tr><th style="width:36%">What the research found</th><th style="width:34%">What it changed here</th><th>Source and strength</th></tr></thead><tbody>${EVID.map(e=>`<tr><td>${e[0]}</td><td>${e[1]}</td><td><a href="${e[3]}">${e[2]}</a><br>${e[4]}</td></tr>`).join('')}</tbody></table>
  <div class="two"><div><h3>What’s official and what isn’t</h3><ul><li>The five blocks of the 30-minute call are official. I split two of them, so Context, Blocked and Impact share minutes 3 to 12, and Money and Decision share 20 to 26.</li><li>The 15, 45 and 60-minute versions, and the scorecard gates, are proposals in the playbook.</li><li>The delivery, follow-up and closing scripts are my drafts. They’re built from the playbook’s scoping questionnaire, proposal rules and closing chapter, which don’t include word-for-word scripts. Check them with your lead.</li><li>The follow-ups under “What did they say?” build on the playbook’s questions, and some are my own wording. The ones specific to a person are written by Claude.</li><li>Questions tagged “Added from research” aren’t in the playbook, along with one follow-up on AI tools.</li><li>The answers about The Codest come from your approved messaging guidelines. Only the sentence that links them to the person is written by Claude. “What we do” is a draft built from the same messaging. The official 60-second version is in the Handbook, which I couldn’t find.</li><li>The ICP groups come from your messaging guidelines, which call them a working hypothesis. The group is picked from LinkedIn headcount, so check it if the number looks wrong.</li><li>Tailored questions are written by Claude from LinkedIn and public web pages. Open the source links before you rely on a fact.</li></ul></div>
  <div><h3>Settle these with your lead</h3><ul><li>Client names: the playbook allows some for private sales use, but the messaging rules in the repository need a contract check and approval each time, and the sales rules there say never. No client is named here.</li><li>Rate card: Finance still has to confirm that it’s the client’s price, and not our cost.</li><li>Talk time: the playbook says the client should do most of the talking. Gong’s won deals averaged 57% seller talk, so aim for short turns instead of a ratio.</li></ul></div></div>`;
}
function objs(){
  const f=$('find').value.toLowerCase().split(/\s+/).filter(Boolean);
  const due=(S.brief?.draft.plan?.objections||[]).map(x=>OBJ[x.o-1]);
  const r=[...due,...OBJ.filter(o=>!due.includes(o))].filter(o=>f.every(w=>o.join(' ').toLowerCase().includes(w))).map(o=>o[5].startsWith('intro')?[o[0],o[1],o[2],esc(pitch()),o[4],o[5]]:o);
  $('objs').innerHTML=r.map((o,i)=>`<details${f.length&&i<2?' open':''}><summary>“${o[0]}”</summary>${o[2]?`<p class="lab">Ask</p><p class="big">“${o[2]}”</p>`:''}<p class="lab">Then say</p><p class="big">“${o[3]}”</p><p class="lab">Next step</p><p>${o[4]}</p></details>`).join('')||'<p style="margin-top:14px">Nothing matches. Ask: “Can you tell me more about what’s behind that?”</p>';
}
const DRAW={prep,call,wrapup:wrap,why};
let tabNow='they';
function drawer(o,tab){if(o){tabNow=tab||'they';$('draw').hidden=false;const p=tabNow==='pitch';$('t-they').setAttribute('aria-pressed',!p);$('t-pitch').setAttribute('aria-pressed',p);$('find').hidden=p;
    if(p){const w=S.brief?.draft.ways?.length?S.brief.draft.ways:WAYS.map(x=>x[1]);$('objs').innerHTML=`<p class="lab" style="margin-top:14px">In one line</p><p class="big">“${esc(about())}”</p><p class="lab" style="margin-top:18px">The longer answer</p><p class="big">“${esc(pitch())}”</p><p class="lab" style="margin-top:18px">They may also ask</p>${asksBox()}<p class="lab" style="margin-top:18px">If they want more</p>${WAYS.map((x,i)=>`<p><b>${x[0]}.</b> ${esc(w[i])}</p>`).join('')}<p style="margin-top:14px">Then go back to them: “${esc(!steps().indexOf(cur())?`What’s happening with ${C().init}?`:'So, back to your side.')}”</p>`;$('t-pitch').focus({preventScroll:true})}
    else{$('find').value='';objs();$('find').focus()}}
  else{$('draw').hidden=true;$(tabNow==='pitch'?'pitchb':'they').focus({preventScroll:true})}}
const at_=h=>{try{history.replaceState(null,'','#'+h)}catch{}};
function navs(){const home=view==='prep'&&!S.brief;document.querySelectorAll('nav a').forEach(a=>{const h=a.getAttribute('href').slice(1);h===(home?'people':view)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');if(h==='prep')a.hidden=!S.brief});
  $('now').textContent=S.brief?`${S.brief.li?.person?.name||S.brief.name||S.ctx.contact||S.ctx.company}`:'';$('steps').hidden=$('len').hidden=$('clock').hidden=$('run').hidden=home&&!S.timer.at}
function show(){const h=location.hash.slice(1);if(h==='people'&&(label(S)||S.demo||S.brief)){save();S=fresh();save();strip()}view=h==='people'?'prep':VIEWS.includes(h)?h:S.brief?'call':'prep';
  VIEWS.forEach(v=>$('v-'+v).hidden=v!==view);
  DRAW[view]();navs();$('foot').hidden=view!=='call'}
function goTo(i,focus){$('toast').hidden=true;S.step=Math.max(0,Math.min(steps().length-1,i));save();strip();
  if(view!=='call')location.hash='call';else call();
  scrollTo(0,0);if(focus)setTimeout(()=>$('n-'+focus)?.focus(),60)}
function toast(t,u,b){$('undo').textContent=b||'Undo';undo=u||null;$('tmsg').textContent=t;$('undo').hidden=!u;$('toast').hidden=false;clearTimeout(hideT);hideT=setTimeout(()=>$('toast').hidden=true,u?9000:2500)}
const openCall=c=>{S=c;try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}strip();at_('prep');show();scrollTo(0,0)};
function swap(next,msg){const old=S;S=next;save();strip();show();toast(msg,()=>{S=old;if(view==='prep')at_('prep');strip();show()})}

document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.step)goTo(+d.step);
  else if(d.gap)goTo(steps().findIndex(s=>s.id===d.to));
  else if(d.heard)hear(d.heard);
  else if(d.asked){S.asked[d.asked]=true;const c=$('q-'+d.asked);if(c)c.checked=true;save();askBox();side();$('ask').querySelector('.go')?.focus({preventScroll:true})}
  else if(d.sc){const i=+d.sc,v=+d.v;if(S.score[i]===v)delete S.score[i];else S.score[i]=v;save();
    b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',S.score[i]===+x.dataset.v));$('gates').innerHTML=gates();$('pipe').textContent=pipe()}
  else if(d.copy){try{await navigator.clipboard.writeText(d.copy==='plain'?plain():$(d.copy).textContent);toast('Copied')}catch{if(d.copy==='plain')return toast('Your browser blocked copying');getSelection().selectAllChildren($(d.copy));toast('Selected. Press Ctrl or Cmd and C to copy.')}}
  else if(b.id==='run'){const t=S.timer;if(t.at){t.acc+=Date.now()-t.at;t.at=0}else t.at=Date.now();save();tick()}
  else if(b.id==='tocall')location.hash='call';
  else if(b.id==='next')cur().last?location.hash='wrapup':goTo(S.step+1);
  else if(b.id==='back')goTo(S.step-1);
  else if(b.id==='they'||b.id==='t-they')drawer(true,'they');
  else if(b.id==='pitchb'||b.id==='t-pitch')drawer(true,'pitch');
  else if(b.id==='research')research();
  else if(b.id==='anew')research(true);
  else if('renew' in d){b.disabled=true;scrollTo(0,0);research()}
  else if(d.type)toType(d.type);
  else if(d.tab){sheetTab=d.tab;TABS.forEach(([k])=>{$('tab-'+k).setAttribute('aria-selected',k===sheetTab);$('pan-'+k).hidden=k!==sheetTab});grow()}
  else if(b.id==='stop'){const i=queue.indexOf(S);if(i>=0){queue.splice(i,1);stat()}else if(job?.T===S)job.ctl.abort()}
  else if(b.id==='crmgo')crmSearch();
  else if(d.pick)crmPick(crmR[+d.pick],b);
  else if(b.id==='listall'){listAll=true;callList()}
  else if(d.reset){S.opening='';save();prep()}
  else if(b.id==='unpitch'){S.pitch='';save();prep()}
  else if(d.rm){const q=S.brief.draft.questions,x=q.splice(+d.rm,1)[0],i=+d.rm;save();prep();toast('Question removed',()=>{q.splice(i,0,x);save();prep()})}
  else if(d.maybe){S.src.name=S.brief.maybe[+d.maybe].url;save();$('s-name').value=S.src.name;const why=begin(S);stat(why||undefined);scrollTo(0,0)}
  else if(d.open){const x=CALLS.find(c=>c.id===d.open);if(x)openCall(x)}
  else if(d.del){const L=CALLS.filter(c=>dealOf(c)===d.del);if(!L.length)return;for(const x of L){const i=queue.indexOf(x);if(i>=0)queue.splice(i,1);if(job?.T===x)job.ctl.abort();dropCall(x)}if(L.includes(S)){S=fresh();save()}b.blur();callList();crmShow();toast(L.length>1?`Removed with ${L.length} calls`:'Removed',()=>{L.forEach(x=>save(x));callList()})}
  else if(d.out)sendOut(d.out);
  else if(b.id==='shut')drawer(false);
  else if(b.id==='demo'){const x=load(DEMO);x.demo=true;swap(x,'Practice call loaded');location.hash='call'}
  else if(b.id==='example'){try{const r=await fetch('example.json');if(!r.ok)throw 0;const x=load(await r.json());x.id='example';swap(x,'Real example loaded');location.hash='prep';scrollTo(0,0)}catch{toast('The example isn’t available here')}}
  else if('new' in d){sheetTab='ask';at_('people');swap(fresh(),'Ready for a new person. The last one is saved.');scrollTo(0,0);$('s-name')?.focus({preventScroll:true})}
  else if(b.id==='undo'&&undo){const f=undo;undo=null;$('toast').hidden=true;f()}
});
document.addEventListener('input',e=>{
  const d=e.target.dataset;
  if(e.target.id==='find')return objs();
  if(e.target.id==='listq'){listQ=e.target.value;return callList()}
  if(e.target.id==='groupby'){groupBy=e.target.value;try{localStorage.setItem(KEY+'-group',groupBy)}catch{}e.target.blur();return callList()}
  if(d.status){for(const c of CALLS.filter(c=>dealOf(c)===d.status)){c.status=e.target.value;save(c)}e.target.blur();return callList()}
  if(e.target.id==='crmq'){crmQ=e.target.value;return}
  if(d.note){S.notes[d.note]=e.target.value;save();if(view==='wrapup'){$('mail').textContent=email();$('pipe').textContent=pipe()}else side()}
  else if(d.q){S.asked[d.q]=e.target.checked;save();askBox();side()}
  else if(d.done){S.done[d.done]=e.target.checked;save();if($('pipe'))$('pipe').textContent=pipe()}
  else if(d.ctx){S.ctx[d.ctx]=e.target.type==='checkbox'?e.target.checked:e.target.value;save();if(e.target.tagName==='SELECT'){$('card').innerHTML=roleCard();if($('icpbox'))$('icpbox').innerHTML=icpBox();if(!S.pitch&&!S.brief)$('pitch').value=pitch()}}
  else if(d.src){S.src[d.src]=e.target.value;save()}
  else if('opening' in d){S.opening=e.target.value;save()}
  else if('pitch' in d){S.pitch=e.target.value;save()}
  else if(d.bq){S.brief.draft.questions[+d.bq].q=e.target.value;save()}
  else if(e.target.id==='len'){const id=cur().id;S.len=+e.target.value;S.step=Math.max(0,steps().findIndex(s=>s.id===id));save();strip();show()}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('draw').hidden)return drawer(false);
  if(e.key==='Enter'&&e.target.id==='crmq')return crmSearch();
  if(e.key==='Enter'&&/^s-(url|name)$/.test(e.target.id))return research();
  if(e.target.getAttribute('role')==='tab'&&/^Arrow(Left|Right)$/.test(e.key)){const l=[...document.querySelectorAll('[role=tab]')],x=l[(l.indexOf(e.target)+(e.key==='ArrowRight'?1:-1)+l.length)%l.length];x.click();return x.focus()}
  if(e.target.closest('input,textarea,select')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(view==='call'&&e.key==='ArrowRight')goTo(S.step+1);
  else if(view==='call'&&e.key==='ArrowLeft')goTo(S.step-1);
  else if(e.key==='/'){e.preventDefault();drawer(true)}
});
addEventListener('hashchange',()=>{show();scrollTo(0,0)});
function boot(d){let l=null;try{l=JSON.parse(localStorage.getItem(KEY))}catch{}
  try{CALLS=(JSON.parse(localStorage.getItem(LIB))||[]).filter(x=>x&&x.ctx).map(load)}catch{CALLS=[]}
  S=load(d&&d.ctx?d:l);
  let here=true;try{here=!!sessionStorage.getItem(KEY);sessionStorage.setItem(KEY,'1')}catch{}
  const busyCall=/^#(call|wrapup)$/.test(location.hash)||(S.timer.at&&Date.now()-S.timer.at<3*36e5);
  if(!here&&!busyCall&&!(d&&d.ctx)){if(keep(S)&&!CALLS.some(c=>c.id===S.id))CALLS.push(S);S=fresh()}
  const same=CALLS.findIndex(c=>c.id===S.id);if(same>=0)CALLS[same]=S;else if(keep(S))CALLS.push(S);strip();show();
  document.addEventListener('visibilitychange',()=>document.hidden&&flush());addEventListener('pagehide',flush);
  Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]).then(async([db,user])=>{const id=db&&user&&await user.id();if(!id){synced='local';return syncNote()}
    col=db.collection('data/users/'+id);col.onSnapshot(merge,e=>{synced='local';col=null;syncNote()})}).catch(()=>{synced='local';syncNote()});
  window.claude?.use?.('sample').then(async s=>{if(!s)return;const m=await s.limits().catch(()=>null);sample=s;canSearch=!!m?.webSearch;if(view==='prep')stat()}).catch(()=>{});
  window.claude?.use?.('mcp').then(m=>{mcp=m}).catch(()=>{});setInterval(()=>S.timer.at&&tick(),1000)}
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??null);
}
