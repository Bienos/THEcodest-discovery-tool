// Reads LinkedIn through MONID. A profile found by name is used only after it's opened and shows a current job at the company that was typed.
const MONID='MONID', seen=new Map();
function classify(v){v=String(v||'').trim();if(!v)return null;
  const p=v.match(/linkedin\.com\/in\/([^/?#\s]+)/i),c=v.match(/linkedin\.com\/(?:company|school|showcase)\/([^/?#\s]+)/i);
  if(p)return{type:'person',url:`https://www.linkedin.com/in/${p[1]}`,id:decodeURIComponent(p[1]).toLowerCase()};
  if(c)return{type:'company',url:`https://www.linkedin.com/company/${c[1]}`,id:c[1].toLowerCase()};
  if(/linkedin\.com|lnkd\.in/i.test(v))return{type:'badlink'};
  if(!/\s/.test(v)&&/\.[a-z]{2,}/i.test(v)){const s=siteOf(v);return s?{type:'site',url:s.origin,id:s.hostname}:null}
  return{type:'name',name:v.slice(0,90),id:v.toLowerCase()}}
const unpack=r=>{let x=r?.payload;if(x&&typeof x==='object')return x;for(const t of [x,...(r?.content||[]).map(c=>c?.text)])if(typeof t==='string')try{return JSON.parse(t)}catch{}return null};
async function monid(mcp,provider,endpoint,input,maxCost,signal){
  const key=provider+endpoint+JSON.stringify(input);if(seen.has(key))return seen.get(key);
  let r=unpack(await mcp.callTool(MONID,'monid_run',{provider,endpoint,input,maxCost,wait:45},{signal}));
  for(let i=0;i<3&&r&&(r.status==='READY'||r.status==='RUNNING');i++)r=unpack(await mcp.callTool(MONID,'monid_get_run',{runId:r.runId,wait:45},{signal}));
  if(r?.status==='BLOCKED')throw{code:'no_credit'};
  if(!r||r.outcome!=='SUCCEEDED')throw{code:'lookup_failed'};
  let o=r.output;
  if(o?.truncated){let t=o.text,next=o.nextOutputOffset;for(let i=0;i<4&&next!=null;i++){const m=unpack(await mcp.callTool(MONID,'monid_get_run',{runId:r.runId,outputOffset:next},{signal}));t+=m?.output?.text||'';next=m?.output?.nextOutputOffset}try{o=JSON.parse(t)}catch{throw{code:'lookup_failed'}}}
  seen.set(key,o);return o}
const cut=(s,n)=>{s=tidy(s,5000);return s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s};
const when=ms=>ms?new Date(ms).toLocaleDateString('en-GB',{month:'long',year:'numeric'}):'';
const recent=(ms,days=400)=>ms>Date.now()-days*864e5;
async function getPerson(mcp,url,signal){const o=await monid(mcp,'anyapi','/linkedin.profile',{body:{url,max_cost_usd:.005}},.01,signal),d=o?.data;if(!d)throw{code:'not_found'};
  const role=x=>({title:tidy(x.position,120),company:tidy(x.companyName,90),companyUrl:okUrl(x.companyLinkedinUrl),from:tidy(x.startDate,20),to:tidy(x.endDate,20),about:cut(x.description||'',400)});
  const all=(d.experience||[]).map(role),now=(d.currentPosition||[]).map(x=>all.find(a=>a.company===x.companyName&&a.title===x.position)||role(x));
  return{first:tidy(d.firstName,40),name:tidy([d.firstName,d.lastName].filter(Boolean).join(' '),90),headline:tidy(d.headline,200),about:cut(d.about||'',1200),location:tidy(d.location,80),now,past:all.filter(a=>!now.includes(a)).slice(0,5),articles:(d.publications||[]).filter(x=>{const y=/\b(20\d\d)\b/.exec(x.publishedText||'');return y&&+y[1]>=new Date().getFullYear()-3}).slice(0,4).map(x=>({title:tidy(x.title,200),where:tidy(x.publishedText,80),url:okUrl(x.url)})),skills:(d.skills||[]).map(s=>tidy(s?.name||s,40)).filter(Boolean).slice(0,12),url}}
async function getPosts(mcp,url,signal){const o=await monid(mcp,'anyapi','/linkedin.profile_posts_thin',{body:{url,pages:1,max_cost_usd:.006}},.02,signal);
  // The feed also holds other people's posts the person shared or liked. Only their own words count.
  const me=classify(url)?.id,own=p=>{const h=p.author?.handle||classify(p.author?.profileUrl)?.id;return h&&h.toLowerCase()===me};
  return(o?.data?.items||[]).filter(own).map(p=>({text:cut([p.text,p.articleTitle&&`(shares: ${p.articleTitle})`,p.repostText&&`(reposting: ${cut(p.repostText,200)})`].filter(Boolean).join(' '),500),at:(p.createdUtc||0)*1000,url:okUrl(p.url)})).filter(p=>p.text&&recent(p.at,900)).sort((a,b)=>b.at-a.at).slice(0,8).map(p=>({...p,date:when(p.at)}))}
async function getCompany(mcp,url,signal){const o=await monid(mcp,'anyapi','/linkedin.company',{body:{url,max_cost_usd:.003}},.01,signal),d=o?.data;if(!d)throw{code:'not_found'};
  const hq=(d.locations||[]).find(l=>l.headquarter)||d.locations?.[0];
  return{name:tidy(d.name,90),tagline:tidy(d.tagline,200),about:cut(d.description||'',900),industry:tidy(d.industry,80),people:Number(d.employeeCount)||0,founded:Number(d.foundedOn?.year)||0,hq:tidy([hq?.city,hq?.country].filter(Boolean).join(', '),80),website:siteOf(d.website||'')?.origin||'',slug:tidy(d.universalName,100),url:okUrl(d.linkedinUrl)||url}}
async function getCompanyPosts(mcp,slug,signal){if(!/^[a-z0-9][a-z0-9-]{0,99}$/i.test(slug))throw{code:'not_found'};
  const o=await monid(mcp,'litescrape','/linkedin/company-posts',{queryParams:{company:slug,limit:8}},.01,signal);
  return(o?.posts||[]).filter(p=>!p.reposted).map(p=>({text:cut(p.text||'',450),at:Date.parse(p.published_at)||0,url:okUrl(p.url)})).filter(p=>p.text&&recent(p.at)).sort((a,b)=>b.at-a.at).slice(0,6).map(p=>({...p,date:when(p.at)}))}
async function getNews(mcp,company,person,signal){
  const ask=(query,timeframe)=>monid(mcp,'anyapi','/google.news',{body:{query,timeframe,limit:20,max_cost_usd:.002}},.005,signal).then(o=>o?.data?.items||[]),q=s=>s.replace(/"/g,' ').trim().slice(0,80),got=new Set();
  const [a,b]=await Promise.allSettled([person?ask(`"${q(person)}" ${q(company)}`,'3y'):[],ask(`"${q(company)}" (technology OR AI OR digital OR platform OR partnership OR launch OR hiring OR acquisition OR funding)`,'1y')]);
  if(b.status==='rejected'&&!a.value?.length)throw b.reason;
  const clean=l=>(l||[]).map(x=>({title:tidy(x.title,180),source:tidy(x.source,60),url:okUrl(x.url),at:(x.createdUtc||0)*1000,text:cut(x.snippet||'',260)})).filter(x=>x.title&&x.url&&isCompany(`${x.title} ${x.text} ${x.source}`,{name:company})&&!got.has(squash(x.title))&&got.add(squash(x.title))).sort((x,y)=>y.at-x.at);
  return[...clean(a.value).slice(0,4),...clean(b.value).slice(0,14)].map(x=>({...x,date:when(x.at)}))}
// Finding people and companies by name or website
const words=s=>String(s||'').toLowerCase().replace(/ł/g,'l').replace(/ø/g,'o').replace(/æ/g,'ae').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const squash=s=>words(s).join('');
const brandOf=h=>{const l=String(h||'').toLowerCase().replace(/^www\./,'').split('.');return l.length>2&&/^(co|com|org|net|ac|gov|edu)$/.test(l.at(-2))?l.at(-3):l.at(-2)||''};
const hostOf=u=>siteOf(String(u||''))?.hostname.replace(/^www\./,'')||'';
// Whole words only, so "ing" never matches "consulting".
const isCompany=(name,want)=>{const w=words(name),a=w.join('');if(!a)return false;return[[squash(brandOf(want.host))],want.name?words(want.name):[]].some(b=>{const j=b.join('');return j.length>1&&(a===j||b.every(x=>w.includes(x))||(Math.min(a.length,j.length)>4&&(a.startsWith(j)||j.startsWith(a))))})};
const isPerson=(full,typed)=>{const f=words(full),t=words(typed);return t.length>1&&t.filter(x=>x.length>1).every((x,i)=>f.includes(x)||(!i&&x.length>2&&f.some(y=>y.length>2&&(y.startsWith(x)||x.startsWith(y)))))};
async function google(mcp,kind,q,signal){const o=await monid(mcp,'anyapi','/google.search',{body:{query:`site:linkedin.com/${kind} ${q.replace(/[():]/g,' ').slice(0,150)}`,requireDirectLinks:true,max_cost_usd:.003}},.005,signal),ids=new Set();
  return(o?.data?.results||[]).map(r=>({at:classify(r.link),title:tidy(r.title,120),text:tidy(r.snippet,300)})).filter(r=>r.at?.type===(kind==='in'?'person':'company')&&!ids.has(r.at.id)&&ids.add(r.at.id))}
// want: {host, name} of the company. Returns the confirmed person, or the profiles it couldn't confirm.
async function findPerson(mcp,name,want,signal){
  const who=name.replace(/"/g,' ').trim(),firm=want.name||brandOf(want.host);let hits=(await google(mcp,'in',`"${who}" ${firm}`,signal)).filter(r=>isPerson(r.title,who));
  if(!hits.length)hits=(await google(mcp,'in',`${words(who).join(' ')} ${firm}`,signal)).filter(r=>isPerson(r.title,who));
  const near=r=>isCompany(r.title.split(/ [–\u2014|-] /).slice(1).join(' '),want)||isCompany(r.text,want),L=[...hits.filter(near),...hits.filter(r=>!near(r))],maybe=[];
  for(const r of L.slice(0,3)){
    const p=await getPerson(mcp,r.at.url,signal).catch(e=>{if(signal?.aborted||['no_credit','server_not_connected','needs_reauth'].includes(e?.code))throw e;return null});
    if(!p){maybe.push({url:r.at.url,title:r.title});continue}
    let i=isPerson(p.name,who)?p.now.findIndex(x=>isCompany(x.company,want)):-1;
    // Some companies trade under another name than their website, so compare the website on their page.
    if(i<0&&want.host&&isPerson(p.name,who))for(const[k,x]of p.now.slice(0,2).entries())if(x.companyUrl){const c=await getCompany(mcp,x.companyUrl,signal).catch(()=>null);if(c&&hostOf(c.website)===want.host.replace(/^www\./,'')){i=k;break}}
    if(i>=0){p.now.unshift(p.now.splice(i,1)[0]);return{person:p,twins:hits.filter(near).length>1,maybe:[]}}
    maybe.push({url:p.url,title:[p.name,p.now[0]?`${p.now[0].title}, ${p.now[0].company}`:p.headline].filter(Boolean).join(': ')+(p.past.some(x=>isCompany(x.company,want))?' (used to work there)':'')})}
  return{person:null,maybe}}
async function findCompany(mcp,want,signal){
  const brand=squash(want.name)||squash(brandOf(want.host)),tried=new Set();
  const test=async url=>{if(tried.has(url))return null;tried.add(url);const c=await getCompany(mcp,url,signal).catch(e=>{if(signal?.aborted||['no_credit','server_not_connected','needs_reauth'].includes(e?.code))throw e;return null});
    if(!c)return null;const h=hostOf(c.website);return(want.host?h&&brandOf(h)===brandOf(want.host):isCompany(c.name,want))?c:null};
  let c=/^[a-z0-9]{2,60}$/.test(brand)?await test(`https://www.linkedin.com/company/${brand}`):null;if(c)return c;
  for(const r of(await google(mcp,'company',want.host||want.name,signal)).sort((a,b)=>isCompany(b.title,want)-isCompany(a.title,want)).slice(0,3))if(c=await test(r.at.url))return c;
  throw{code:'not_found'}}
const WHYNOT={no_credit:'MONID is out of credit',not_found:'not found, or private',server_not_connected:'the MONID connector isn’t connected',needs_reauth:'reconnect MONID in your Claude settings',not_in_manifest:'MONID wasn’t allowed',approval_required:'MONID wasn’t allowed',blocked_by_policy:'MONID isn’t available here',server_unavailable:'MONID didn’t answer',rate_limited:'too many lookups, wait a little',not_granted:'Claude wasn’t allowed',web_search_unavailable:'web search isn’t available'};
