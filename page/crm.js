// Read-only search of the viewer's Pipedrive, to pick a prospect without copying links by hand.
const CRM='Pipedrive', LIKEY='de06e8d4d856a411f545e9fba3173e58b860519a';
const crmCall=async(mcp,tool,input)=>{const r=unpack(await mcp.callTool(CRM,tool,input));if(!r||r.success===false)throw{code:'lookup_failed'};return r.data};
const liOf=v=>{const c=classify(v);return c?.type==='person'?c.url:''};
async function crmFind(mcp,q){
  const [a,b]=await Promise.allSettled([crmCall(mcp,'searchPersons',{term:q,fields:['name'],limit:20}),crmCall(mcp,'searchOrganization',{term:q,fields:['name'],limit:3})]);
  if(a.status==='rejected'&&b.status==='rejected')throw a.reason;
  const out=new Map(),add=p=>{const o=out.get(p.id);if(!o||(!o.li&&p.li))out.set(p.id,p)};
  for(const {item:p} of a.value?.items||[]){const f=(p.custom_fields||[]).map(String);add({id:p.id,name:tidy(p.name,90),org:tidy(p.organization?.name,90),orgId:p.organization?.id||0,li:f.map(liOf).find(Boolean)||'',title:tidy(f.find(x=>!/https?:|www\.|linkedin|@/i.test(x))||'',90)})}
  const orgs=(b.value?.items||[]).map(x=>x.item),L=await Promise.allSettled(orgs.map(o=>crmCall(mcp,'getPersons',{org_id:o.id,limit:50,custom_fields:[LIKEY]})));
  L.forEach((r,i)=>{for(const p of r.value||[])if(!p.is_deleted)add({id:p.id,name:tidy(p.name,90),org:tidy(orgs[i].name,90),orgId:orgs[i].id,li:liOf(p.custom_fields?.[LIKEY]),title:tidy(p.job_title,90)})});
  return[...out.values()].sort((x,y)=>!!y.li-!!x.li||x.name.localeCompare(y.name)).slice(0,60)}
async function crmCompany(mcp,id){const o=await crmCall(mcp,'getOrganization',{id,custom_fields:[]});return[o?.linkedin,o?.website].find(v=>['company','site'].includes(classify(v)?.type))||''}
