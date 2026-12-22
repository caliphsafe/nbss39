let token, expiresAt=0, refresh;
export const version = '2026-10';
export function domain() {
  const host = (process.env.SHOPIFY_STORE_DOMAIN||'').trim().toLowerCase();
  if (host !== 'new-bedford.myshopify.com') throw new Error('Set SHOPIFY_STORE_DOMAIN to new-bedford.myshopify.com.');
  return host;
}
export const adminConfigured = () => Boolean(process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET);
async function getToken() {
  if (token && Date.now()<expiresAt-60000) return token;
  if (!adminConfigured()) throw new Error('Shopify Admin credentials are not configured in Vercel.');
  refresh ??= (async()=>{
    const response=await fetch(`https://${domain()}/admin/oauth/access_token`,{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},redirect:'error',
      body:new URLSearchParams({grant_type:'client_credentials',client_id:process.env.SHOPIFY_CLIENT_ID,client_secret:process.env.SHOPIFY_CLIENT_SECRET}),
      signal:AbortSignal.timeout(12000)
    });
    const data=await response.json().catch(()=>null);
    if (!response.ok || !data?.access_token) throw new Error(`Shopify authentication failed (HTTP ${response.status}). Check app installation and credentials.`);
    token=data.access_token;expiresAt=Date.now()+Number(data.expires_in||86400)*1000;return token;
  })().finally(()=>{refresh=undefined});
  return refresh;
}
export function errors(list) {
  if (list?.length) throw new Error(list.map(e=>e.message).join('; '));
}
export async function gql(query,variables={}) {
  const response=await fetch(`https://${domain()}/admin/api/${version}/graphql.json`,{
    method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':await getToken()},
    body:JSON.stringify({query,variables}),redirect:'error',signal:AbortSignal.timeout(20000)
  });
  if(response.status===401) expiresAt=0;
  if(!response.ok) throw new Error(`Shopify request failed (HTTP ${response.status}).`);
  const result=await response.json();
  errors(result.errors);
  if(!result.data) throw new Error('Shopify returned no data.');
  return result.data;
}
export async function mutation(query,variables,key) {
  const data=(await gql(query,variables))[key];
  if(!data) throw new Error('Shopify returned no mutation result.');
  errors(data.userErrors || data.mediaUserErrors);
  return data;
}
export async function publications() {
  const out=[];let after=null;
  do {
    const {publications:p}=await gql(`query Publications($after:String){publications(first:50,after:$after){nodes{id name catalog{title ... on AppCatalog{apps(first:5){nodes{title}}}}} pageInfo{hasNextPage endCursor}}}`,{after});
    out.push(...p.nodes.map(x=>({id:x.id,name:x.catalog?.title||x.name,headless:[x.name,x.catalog?.title,...(x.catalog?.apps?.nodes||[]).map(a=>a.title)].some(s=>/headless/i.test(s||''))})));
    after=p.pageInfo.hasNextPage?p.pageInfo.endCursor:null;
  } while(after);
  return out;
}
export async function publicationId(selected) {
  const all=await publications();
  const configured=process.env.SHOPIFY_HEADLESS_PUBLICATION_ID||selected;
  if(configured) {
    if(!all.some(p=>p.id===configured)) throw new Error('The selected publication is not available.');
    return configured;
  }
  const headless=all.filter(p=>p.headless);
  if(headless.length!==1) throw new Error('Choose the NBSS Headless publication in Settings before publishing.');
  return headless[0].id;
}
