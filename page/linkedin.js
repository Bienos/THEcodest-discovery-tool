// Reads LinkedIn through the viewer's MONID connector. Only the links the person pasted are looked up; profiles are never guessed from a name.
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
const WHYNOT={no_credit:'MONID is out of credit',not_found:'not found, or private',server_not_connected:'the MONID connector isn’t connected',needs_reauth:'reconnect MONID in your Claude settings',not_in_manifest:'MONID wasn’t allowed',approval_required:'MONID wasn’t allowed',blocked_by_policy:'MONID isn’t available here',server_unavailable:'MONID didn’t answer',rate_limited:'too many lookups, wait a little',not_granted:'Claude wasn’t allowed',web_search_unavailable:'web search isn’t available'};
