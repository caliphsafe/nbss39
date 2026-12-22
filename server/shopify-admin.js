let token, expiresAt=0, refresh;
export const version = '2026-10';
export function domain() {
  const host = (process.env.SHOPIFY_STORE_DOMAIN||'').trim().toLowerCase();
  if (host !== 'new-bedford.myshopify.com') throw new Error('Set SHOPIFY_STORE_DOMAIN to new-bedford.myshopify.com.');
  return host;
}
const clientId = () => (process.env.SHOPIFY_CLIENT_ID||'').trim();
const clientSecret = () => (process.env.SHOPIFY_CLIENT_SECRET||'').trim();
export const adminConfigured = () => Boolean(clientId() && clientSecret());

// Map Shopify's actual rejection to a safe diagnostic. Never echo the response
// body or any credentials, even when an upstream error contains submitted data.
export function tokenError(status, raw, requestId='') {
  const source=String(raw||'').slice(0,8000);
  const body=source.toLowerCase();
  const known = [
    [/shop_not_permitted|not owned by the same|same organization|client credentials grant.*not (?:supported|allowed)/,'shop_not_permitted','The app and NBSS store must belong to the same Shopify organization to use client credentials. Create the app from the NBSS merchant organization, or use Shopify OAuth authorization.'],
    [/app_not_installed|not installed on (?:this|the) shop|application is not installed/,'app_not_installed','Install the released NBSS Staff Admin app on new-bedford.myshopify.com and approve its access scopes.'],
    [/invalid_client_secret|invalid_client|client_secret.*(?:invalid|incorrect)|invalid.*client.secret|client.id.*(?:invalid|incorrect)|invalid.*client.id|client_(?:id|secret).*not valid|client.id.*not valid|client.secret.*not valid|client not found|could not find.*api key|unrecognized client|invalid api key|incorrect api key|invalid api.*secret/,'invalid_client','Shopify rejected the app credentials. Copy the Client ID and Client secret from the same installed NBSS Staff Admin app into Vercel Production; do not use the Headless Storefront token.'],
    [/unsupported_grant_type|invalid_grant/,'unsupported_grant','Shopify rejected the client credentials grant. Confirm the app is installed in the NBSS merchant organization and uses the supported client credentials flow.'],
    [/invalid_request|missing.*client|missing.*grant/,'invalid_request','Shopify rejected the token request. Verify the released app is installed and the two Dev Dashboard credential values are complete.']
  ];
  const match=known.find(([pattern])=>pattern.test(body));
  const reason=match?match[1]:'unclassified';
  const detail=match?match[2]:'Verify app installation, ownership and both Dev Dashboard credentials.';
  // Retain only a bounded, redacted upstream explanation for otherwise
  // ambiguous errors; omit arbitrary response headers, HTML and token payloads.
  let explanation='';
  if(reason==='invalid_request'||reason==='unclassified'){
    let parsed=null;try{parsed=JSON.parse(source)}catch{}
    const explain = obj => {
      if(typeof obj==='string')return obj;
      if(Array.isArray(obj))return obj.map(explain).filter(Boolean).join('; ');
      if(obj&&typeof obj==='object')return ['error_description','description','message','errors','error'].map(k=>explain(obj[k])).filter(Boolean).join('; ');
      return '';
    };
    let value=parsed?explain(parsed):source.trim();
    value=value.replace(/^oauth error\s+\w+\s*:\s*/i,'');
    if(value==='invalid_request')value='';
    if(value&&!/[<>]/.test(value)){
      for(const secret of [clientId(),clientSecret(),process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN,process.env.ADMIN_PASSWORD,process.env.ADMIN_SESSION_SECRET]){
        if(secret)value=value.split(secret).join('[redacted]');
      }
      value=value.replace(/https?:\/\/\S+/gi,'[URL]').replace(/(?:shp[a-z]+_)?[\w.-]{16,}/gi,'[redacted]').replace(/[\r\n\t]+/g,' ').slice(0,240).trim();
      if(value)explanation=' Shopify response: '+value;
    }
  }
  const reference=/^[a-zA-Z0-9_-]{8,100}$/.test(requestId)?' Request ID: '+requestId+'.':'';
  return new Error('Shopify authentication failed (HTTP '+status+', '+reason+'). '+detail+explanation+reference);
}
async function getToken() {
  if (token && Date.now()<expiresAt-60000) return token;
  if (!adminConfigured()) throw new Error('Shopify Admin credentials are not configured in Vercel.');
  refresh ??= (async()=>{
    const response=await fetch(`https://${domain()}/admin/oauth/access_token`,{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},redirect:'error',
      body:new URLSearchParams({grant_type:'client_credentials',client_id:clientId(),client_secret:clientSecret()}).toString(),
      signal:AbortSignal.timeout(12000)
    });
    const raw=await response.text();
    let data=null;try{data=JSON.parse(raw)}catch{}
    if (!response.ok || !data?.access_token) throw tokenError(response.status,raw,response.headers.get('x-request-id')||'');
    token=data.access_token;expiresAt=Date.now()+Number(data.expires_in||86400)*1000;return token;
  })().finally(()=>{refresh=undefined});
  return refresh;
}
export function errors(list) {
  if (list?.length) throw new Error(list.map(e=>e.message).join('; '));
}
export async function gql(query,variables={},timeout=20000) {
  const response=await fetch(`https://${domain()}/admin/api/${version}/graphql.json`,{
    method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','X-Shopify-Access-Token':await getToken()},
    body:JSON.stringify({query,variables}),redirect:'error',signal:AbortSignal.timeout(timeout)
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
